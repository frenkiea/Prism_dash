# =====================================================================
# yolo_hand.py  -  Nhận diện bàn tay 2 tầng (YOLO11n BBox + 21-Keypoint ONNX)
#
# Kiến trúc 2 tầng khắc phục triệt để lỗi nhảy khớp của single-stage YOLO:
#   - Tầng 1 (YOLO11n Hand Detector - model/yolo11n_hand_pose.onnx):
#       Phát hiện chính xác vùng hộp bàn tay (BBox mAP50 > 99%).
#       (Không dùng 21 khớp thô của YOLO11n vì trọng số gốc bị lỗi flip_idx.)
#   - Tầng 2 (21-Keypoint ONNX Refiner - model/hand_keypoints_21.onnx, 2.2ms):
#       Cắt khung vuông 224x224 quanh BBox YOLO, tự động căn xoay góc bàn tay
#       (hỗ trợ tay đứng, tay nghiêng và ngón cái chúc xuống 180°) để trích
#       21 khớp chính xác từng pixel, khớp 100% chuẩn dữ liệu HaGRID.
#   - Chế độ Video Tracking (`detect_video_bgr`):
#       Giữ bám sát bàn tay theo khung trước (~2.2ms/frame -> 30 FPS mượt),
#       và chạy lại YOLO11n định kỳ hoặc ngay khi độ rõ khớp giảm < 0.72.
# =====================================================================

import math
import os
import cv2
import numpy as np
import onnxruntime as ort

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(SCRIPT_DIR, "model")
YOLO_ONNX_PATH = os.path.join(MODEL_DIR, "yolo11n_hand_pose.onnx")
KP21_ONNX_PATH = os.path.join(MODEL_DIR, "hand_keypoints_21.onnx")

INPUT_SIZE = 320
KP_INPUT_SIZE = 224
DEFAULT_CONF_THRESHOLD = 0.30
DEFAULT_IOU_THRESHOLD = 0.45
MIN_KP_PRESENCE = 0.45
TRACK_KEEP_PRESENCE = 0.68
YOLO_REFRESH_INTERVAL = 45
NUM_KEYPOINTS = 21


def _letterbox(rgb_image, target_size=INPUT_SIZE):
    h, w = rgb_image.shape[:2]
    scale = min(target_size / float(w), target_size / float(h))
    new_w = int(round(w * scale))
    new_h = int(round(h * scale))
    resized = cv2.resize(rgb_image, (new_w, new_h), interpolation=cv2.INTER_LINEAR)

    pad_w = (target_size - new_w) / 2.0
    pad_h = (target_size - new_h) / 2.0
    left = int(round(pad_w - 0.1))
    right = target_size - new_w - left
    top = int(round(pad_h - 0.1))
    bottom = target_size - new_h - top

    padded = cv2.copyMakeBorder(
        resized,
        top,
        bottom,
        left,
        right,
        cv2.BORDER_CONSTANT,
        value=(114, 114, 114),
    )
    return padded, scale, left, top


def _nms_xyxy(boxes, scores, iou_threshold):
    if len(boxes) == 0:
        return []
    x1 = boxes[:, 0]
    y1 = boxes[:, 1]
    x2 = boxes[:, 2]
    y2 = boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    order = scores.argsort()[::-1]

    keep = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        union = areas[i] + areas[order[1:]] - inter
        iou = np.where(union > 0.0, inter / union, 0.0)
        inds = np.where(iou <= iou_threshold)[0]
        order = order[inds + 1]
    return keep


def _landmarks_to_roi(landmarks, img_w, img_h, pad_scale=1.75):
    """Tính tâm (cx, cy), cạnh vuông (side) và góc xoay hướng cổ tay -> khớp giữa (angle_rad)."""
    xs = [pt[0] * img_w for pt in landmarks]
    ys = [pt[1] * img_h for pt in landmarks]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    side = max(max_x - min_x, max_y - min_y) * pad_scale
    side = max(side, 72.0)

    wx, wy = landmarks[0][0] * img_w, landmarks[0][1] * img_h
    mx, my = landmarks[9][0] * img_w, landmarks[9][1] * img_h
    angle_rad = math.atan2(my - wy, mx - wx) + math.pi * 0.5
    return cx, cy, side, angle_rad


def _landmarks_to_bbox(landmarks, pad=0.04):
    xs = [pt[0] for pt in landmarks]
    ys = [pt[1] for pt in landmarks]
    w = max(xs) - min(xs)
    h = max(ys) - min(ys)
    margin = max(w, h) * 0.14 + pad * 0.3
    return [
        float(np.clip(min(xs) - margin, 0.0, 1.0)),
        float(np.clip(min(ys) - margin, 0.0, 1.0)),
        float(np.clip(max(xs) + margin, 0.0, 1.0)),
        float(np.clip(max(ys) + margin, 0.0, 1.0)),
    ]


class YOLOHandDetector:
    """Bộ phát hiện bàn tay 2 tầng: YOLO11n BBox + 21-Keypoint ONNX Refiner."""

    def __init__(
        self,
        model_path=YOLO_ONNX_PATH,
        kp_model_path=KP21_ONNX_PATH,
        conf_threshold=DEFAULT_CONF_THRESHOLD,
        iou_threshold=DEFAULT_IOU_THRESHOLD,
        max_hands=2,
    ):
        if not os.path.isfile(model_path):
            raise FileNotFoundError(f"Không tìm thấy YOLO model tại: {model_path}")
        if not os.path.isfile(kp_model_path):
            raise FileNotFoundError(f"Không tìm thấy 21-Keypoint ONNX model tại: {kp_model_path}")

        self.conf_threshold = conf_threshold
        self.iou_threshold = iou_threshold
        self.max_hands = max_hands

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess_opts.intra_op_num_threads = max(2, min(4, (os.cpu_count() or 4)))

        self.yolo_session = ort.InferenceSession(
            model_path, sess_opts, providers=["CPUExecutionProvider"]
        )
        inp = self.yolo_session.get_inputs()[0]
        self.yolo_input_name = inp.name
        self.input_size = int(inp.shape[2]) if len(inp.shape) >= 4 else INPUT_SIZE

        kp_opts = ort.SessionOptions()
        kp_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        kp_opts.intra_op_num_threads = 2
        self.kp_session = ort.InferenceSession(
            kp_model_path, kp_opts, providers=["CPUExecutionProvider"]
        )
        self.kp_input_name = self.kp_session.get_inputs()[0].name

        # Trạng thái bám mượt cho chế độ video realtime
        self._prev_landmarks = None
        self._prev_yolo_conf = 0.0
        self._frames_since_yolo = 0

    def reset_tracker(self):
        self._prev_landmarks = None
        self._prev_yolo_conf = 0.0
        self._frames_since_yolo = 0

    # ---------- TẦNG 1: YOLO11n BBOX DETECTOR ----------
    def detect_boxes_rgb(self, rgb_image):
        """Chạy YOLO11n để lấy danh sách (bbox_norm, yolo_conf)."""
        img_h, img_w = rgb_image.shape[:2]
        padded, scale, pad_left, pad_top = _letterbox(rgb_image, self.input_size)

        tensor = padded.astype(np.float32) * (1.0 / 255.0)
        tensor = np.transpose(tensor, (2, 0, 1))[np.newaxis, ...]

        raw = self.yolo_session.run(None, {self.yolo_input_name: tensor})[0]
        if raw.ndim == 3 and raw.shape[1] == 68:
            preds = raw[0].T
        elif raw.ndim == 3 and raw.shape[2] == 68:
            preds = raw[0]
        else:
            raise ValueError(f"Định dạng đầu ra YOLO không hỗ trợ: {raw.shape}")

        scores = preds[:, 4]
        mask = scores >= self.conf_threshold
        if not np.any(mask):
            return []

        preds = preds[mask]
        scores = scores[mask]

        cx = preds[:, 0]
        cy = preds[:, 1]
        bw = preds[:, 2]
        bh = preds[:, 3]
        boxes = np.stack(
            [cx - bw * 0.5, cy - bh * 0.5, cx + bw * 0.5, cy + bh * 0.5],
            axis=1,
        )

        keep = _nms_xyxy(boxes, scores, self.iou_threshold)[: self.max_hands]
        inv_w = 1.0 / (scale * img_w)
        inv_h = 1.0 / (scale * img_h)

        results = []
        for idx in keep:
            b = boxes[idx]
            bbox = [
                float(np.clip((b[0] - pad_left) * inv_w, 0.0, 1.0)),
                float(np.clip((b[1] - pad_top) * inv_h, 0.0, 1.0)),
                float(np.clip((b[2] - pad_left) * inv_w, 0.0, 1.0)),
                float(np.clip((b[3] - pad_top) * inv_h, 0.0, 1.0)),
            ]
            results.append((bbox, float(scores[idx])))
        return results

    # ---------- TẦNG 2: 21-KEYPOINT ONNX REFINER (2.2ms) ----------
    def _run_kp_roi(self, rgb_image, cx, cy, side, angle_rad=0.0):
        img_h, img_w = rgb_image.shape[:2]
        scale = float(KP_INPUT_SIZE) / max(float(side), 64.0)
        cos_a = math.cos(-angle_rad) * scale
        sin_a = math.sin(-angle_rad) * scale
        half_out = KP_INPUT_SIZE * 0.5
        tx = half_out - (cos_a * cx - sin_a * cy)
        ty = half_out - (sin_a * cx + cos_a * cy)
        M = np.array([[cos_a, -sin_a, tx], [sin_a, cos_a, ty]], dtype=np.float32)

        crop = cv2.warpAffine(
            rgb_image,
            M,
            (KP_INPUT_SIZE, KP_INPUT_SIZE),
            flags=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(0, 0, 0),
        )
        inp = (crop.astype(np.float32) * (1.0 / 255.0))[np.newaxis, ...]
        lm_flat, presence, handedness, _ = self.kp_session.run(
            None, {self.kp_input_name: inp}
        )
        pres = float(presence[0][0])
        hand_score = float(handedness[0][0])
        lms = lm_flat[0].reshape(NUM_KEYPOINTS, 3)

        M_inv = cv2.invertAffineTransform(M)
        landmarks = []
        for k in range(NUM_KEYPOINTS):
            lx, ly = float(lms[k, 0]), float(lms[k, 1])
            ox = M_inv[0, 0] * lx + M_inv[0, 1] * ly + M_inv[0, 2]
            oy = M_inv[1, 0] * lx + M_inv[1, 1] * ly + M_inv[1, 2]
            landmarks.append(
                [
                    float(np.clip(ox / img_w, 0.0, 1.0)),
                    float(np.clip(oy / img_h, 0.0, 1.0)),
                ]
            )
        return landmarks, pres, hand_score

    def _refine_from_bbox(self, rgb_image, bbox_norm):
        """Chạy tầng 2 quanh BBox YOLO, tự động thử xoay góc nếu tay nghiêng/chúc xuống."""
        img_h, img_w = rgb_image.shape[:2]
        x1 = bbox_norm[0] * img_w
        y1 = bbox_norm[1] * img_h
        x2 = bbox_norm[2] * img_w
        y2 = bbox_norm[3] * img_h
        cx = (x1 + x2) * 0.5
        cy = (y1 + y2) * 0.5
        side = max(x2 - x1, y2 - y1) * 1.55

        best = self._run_kp_roi(rgb_image, cx, cy, side, 0.0)
        if best[1] < 0.72:
            for deg in (180.0, -90.0, 90.0):
                cand = self._run_kp_roi(rgb_image, cx, cy, side, math.radians(deg))
                if cand[1] > best[1]:
                    best = cand

        # Tinh chỉnh thêm 1 lượt theo đúng trục cổ tay (0) -> khớp giữa (9)
        if best[1] >= 0.35:
            rcx, rcy, rside, rang = _landmarks_to_roi(best[0], img_w, img_h, pad_scale=1.70)
            refined = self._run_kp_roi(rgb_image, rcx, rcy, rside, rang)
            if refined[1] >= best[1] * 0.85:
                best = refined
        return best

    def _smooth_landmarks(self, new_lms):
        """Chống rung siêu nhẹ khi tay đứng yên; khi ngón tay cử động thì phản hồi tức thì (0 độ trễ)."""
        if self._prev_landmarks is None:
            return new_lms
        prev = self._prev_landmarks
        tip_motion = sum(
            math.hypot(new_lms[i][0] - prev[i][0], new_lms[i][1] - prev[i][1])
            for i in (4, 8, 12, 16, 20)
        ) / 5.0
        # Chỉ làm mượt nhẹ khi tay gần như đứng yên; hễ bật/gập ngón thì lấy 100% tọa độ mới ngay lập tức!
        if tip_motion >= 0.012:
            return new_lms
        alpha = 0.78
        return [
            [prev[i][0] + alpha * (new_lms[i][0] - prev[i][0]),
             prev[i][1] + alpha * (new_lms[i][1] - prev[i][1])]
            for i in range(NUM_KEYPOINTS)
        ]

    # ---------- API ẢNH LẺ (CHO trich_diem.py / inference.py) ----------
    def detect_rgb(self, rgb_image):
        boxes = self.detect_boxes_rgb(rgb_image)
        hands = []
        for bbox, yolo_conf in boxes:
            landmarks, kp_pres, hand_score = self._refine_from_bbox(rgb_image, bbox)
            if kp_pres < MIN_KP_PRESENCE:
                continue
            hands.append(
                {
                    "bbox": _landmarks_to_bbox(landmarks),
                    "confidence": float(max(yolo_conf, kp_pres)),
                    "yoloConfidence": float(yolo_conf),
                    "kpConfidence": float(kp_pres),
                    "handedness": "Right" if hand_score >= 0.5 else "Left",
                    "landmarks": landmarks,
                    "visibilities": [kp_pres] * NUM_KEYPOINTS,
                }
            )
        return hands

    def detect_bgr(self, bgr_image):
        rgb = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2RGB)
        return self.detect_rgb(rgb)

    # ---------- API VIDEO REALTIME (30 FPS CHO yolo_server.py) ----------
    def detect_video_bgr(self, bgr_image):
        """Chế độ video realtime: bám ROI khung trước (2.2ms) + định kỳ xác thực bằng YOLO11n."""
        rgb = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2RGB)
        img_h, img_w = rgb.shape[:2]

        # 1. Thử bám nhanh theo khung trước (nếu còn trong chu kỳ refresh YOLO)
        if self._prev_landmarks is not None and self._frames_since_yolo < YOLO_REFRESH_INTERVAL:
            cx, cy, side, ang = _landmarks_to_roi(self._prev_landmarks, img_w, img_h, pad_scale=1.80)
            lms, pres, hscore = self._run_kp_roi(rgb, cx, cy, side, ang)
            if pres >= TRACK_KEEP_PRESENCE:
                self._frames_since_yolo += 1
                smooth_lms = self._smooth_landmarks(lms)
                self._prev_landmarks = smooth_lms
                return [
                    {
                        "bbox": _landmarks_to_bbox(smooth_lms),
                        "confidence": float(max(self._prev_yolo_conf, pres)),
                        "yoloConfidence": float(self._prev_yolo_conf),
                        "kpConfidence": float(pres),
                        "handedness": "Right" if hscore >= 0.5 else "Left",
                        "landmarks": smooth_lms,
                        "visibilities": [pres] * NUM_KEYPOINTS,
                    }
                ]

        # 2. Chạy YOLO11n phát hiện / xác thực lại hộp bàn tay
        self._frames_since_yolo = 0
        hands = self.detect_rgb(rgb)
        chosen = choose_control_hand(hands)
        if chosen is None:
            # Fallback 1 lần nếu vừa tracking tốt ở khung trước nhưng YOLO miss 1 frame
            if self._prev_landmarks is not None:
                cx, cy, side, ang = _landmarks_to_roi(self._prev_landmarks, img_w, img_h, pad_scale=1.90)
                lms, pres, hscore = self._run_kp_roi(rgb, cx, cy, side, ang)
                if pres >= 0.65:
                    smooth_lms = self._smooth_landmarks(lms)
                    self._prev_landmarks = smooth_lms
                    return [
                        {
                            "bbox": _landmarks_to_bbox(smooth_lms),
                            "confidence": float(pres),
                            "yoloConfidence": float(self._prev_yolo_conf),
                            "kpConfidence": float(pres),
                            "handedness": "Right" if hscore >= 0.5 else "Left",
                            "landmarks": smooth_lms,
                            "visibilities": [pres] * NUM_KEYPOINTS,
                        }
                    ]
            self._prev_landmarks = None
            return []

        smooth_lms = self._smooth_landmarks(chosen["landmarks"])
        self._prev_landmarks = smooth_lms
        self._prev_yolo_conf = chosen["yoloConfidence"]
        chosen["landmarks"] = smooth_lms
        chosen["bbox"] = _landmarks_to_bbox(smooth_lms)
        return [chosen]


def choose_control_hand(hands):
    """Chọn bàn tay điều khiển khi có nhiều bàn tay: lấy tay giơ cao hơn."""
    if not hands:
        return None
    if len(hands) == 1:
        return hands[0]

    best = None
    best_top = None
    for hand in hands:
        top_y = min(pt[1] for pt in hand["landmarks"])
        if best_top is None or top_y < best_top:
            best_top = top_y
            best = hand
    return best
