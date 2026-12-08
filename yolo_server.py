# =====================================================================
# yolo_server.py  -  Local YOLO11n + 21-Keypoint ONNX Server (Zero-Lag 30 FPS)
#
# Tối ưu độ trễ thấp & mượt tối đa:
#   - Thread đọc webcam riêng (Zero-Buffer Grabber) -> luôn xử lý khung hình
#     MỚI NHẤT từ DirectShow (MJPG 30 FPS), không bị trễ 2-4 frame bộ đệm.
#   - Bám mượt 2 tầng: YOLO11n BBox + hand_keypoints_21.onnx (2.2ms/frame).
#   - Phản hồi TỨC THÌ (1 frame, 0ms trễ) khi cả GestureNet v2 (>=78%,
#     margin >=18%) VÀ bộ kiểm tra giải phẫu 5 ngón tay cùng xác nhận
#     (3-4 ngón vẫn bị chặn tuyệt đối 0.00%).
#   - Đẩy WebSocket tức thì (Event-driven, không sleep polling 12ms).
# =====================================================================

import asyncio
import base64
import json
import os
import threading
import time
from typing import Optional

import cv2
import numpy as np
import torch
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import uvicorn

from yolo_hand import YOLOHandDetector, choose_control_hand
from gesture_validator import (
    ACTION_RUN,
    landmarks_to_features62,
    normalize_landmarks,
    points_to_features42,
    validate_gesture_with_geometry,
)
from train import GestureNet, MODEL_PATH, NUM_FEATURES

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))

CAMERA_WIDTH = 640
CAMERA_HEIGHT = 480
PREVIEW_WIDTH = 240
PREVIEW_HEIGHT = 180
JPEG_QUALITY = 58

ACTION_NAMES = ["run", "jump", "double_jump", "duck", "pause", "resume"]
CLASS_NAMES = ["Chạy", "1 ngón", "2 ngón", "Xòe tay", "Ngón cái xuống", "Ngón cái lên"]

# Hiệu chỉnh đúng theo Label Smoothing (0.05) của GestureNet v2 + bộ lọc giải phẫu 5 ngón:
# Khi đã qua bộ kiểm tra giải phẫu 5 ngón và tự tin >= 78%, kích hoạt NGAY khung hình đầu tiên!
CONFIDENCE_THRESHOLD = 0.72
MARGIN_THRESHOLD = 0.18
STABLE_FRAMES = 2
INSTANT_CONFIDENCE = 0.78
# Chạy (0), Nhảy đơn (1), Nhảy đôi (2), Lép xuống (3) phản hồi tức thì khi đã qua kiểm tra 5 ngón!
# Tạm dừng (4) và Tiếp tục (5) vẫn yêu cầu ổn định 2 frame + giữ thanh tiến trình.
INSTANT_ALLOWED = [True, True, True, True, False, False]


class TemporalFilter:
    def __init__(self):
        self.candidate_action = None
        self.candidate_count = 0
        self.stable_action = ACTION_RUN

    def reset(self):
        self.candidate_action = None
        self.candidate_count = 0
        self.stable_action = ACTION_RUN

    def update(self, detected_action, instant_ok):
        if detected_action == self.candidate_action:
            self.candidate_count += 1
        else:
            self.candidate_action = detected_action
            self.candidate_count = 1

        if instant_ok and INSTANT_ALLOWED[detected_action]:
            self.stable_action = detected_action
        elif self.candidate_count >= STABLE_FRAMES:
            self.stable_action = self.candidate_action

        return self.stable_action


class CameraGrabber:
    """Thread chuyên đọc webcam liên tục để xả sạch buffer DirectShow (0 frame trễ)."""

    def __init__(self, cap):
        self.cap = cap
        self._lock = threading.Lock()
        self._frame = None
        self._seq = 0
        self._event = threading.Event()
        self._running = True
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def _run(self):
        while self._running:
            ok, frame = self.cap.read()
            if not ok or frame is None:
                time.sleep(0.005)
                continue
            with self._lock:
                self._frame = frame
                self._seq += 1
                self._event.set()

    def get_latest(self, last_seq, timeout=0.15):
        if not self._event.wait(timeout=timeout):
            return last_seq, None
        with self._lock:
            self._event.clear()
            if self._seq == last_seq:
                return last_seq, None
            return self._seq, self._frame

    def stop(self):
        self._running = False
        self._event.set()
        self._thread.join(timeout=1.0)
        self.cap.release()


class GestureEngine:
    """Chạy YOLO11n + 21-Keypoint ONNX + GestureNet v2 và đẩy sự kiện tức thì sang WebSocket."""

    def __init__(self):
        self.detector: Optional[YOLOHandDetector] = None
        self.net: Optional[GestureNet] = None
        self.input_dim: int = NUM_FEATURES

        self._lock = threading.Lock()
        self._subscribers = set()  # set of (loop, asyncio.Event)
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._latest_json: Optional[str] = None
        self._latest_seq: int = 0
        self._error: Optional[str] = None
        self._fps: float = 0.0
        self._filter = TemporalFilter()

    def ensure_models(self):
        if self.detector is None:
            self.detector = YOLOHandDetector()
        if self.net is None:
            ckpt = torch.load(MODEL_PATH, map_location="cpu", weights_only=True)
            if isinstance(ckpt, dict) and "state_dict" in ckpt:
                self.input_dim = int(ckpt.get("input_dim", NUM_FEATURES))
                state_dict = ckpt["state_dict"]
            else:
                self.input_dim = int(ckpt["layer1.weight"].shape[1])
                state_dict = ckpt
            net = GestureNet(input_dim=self.input_dim)
            net.load_state_dict(state_dict)
            net.eval()
            self.net = net

    def _open_camera(self):
        attempts = [
            (0, cv2.CAP_DSHOW, True),
            (0, cv2.CAP_DSHOW, False),
            (1, cv2.CAP_DSHOW, True),
            (0, cv2.CAP_ANY, False),
        ]
        for idx, backend, use_mjpg in attempts:
            cap = cv2.VideoCapture(idx, backend)
            if not cap.isOpened():
                cap.release()
                continue
            if use_mjpg:
                cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, CAMERA_WIDTH)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, CAMERA_HEIGHT)
            cap.set(cv2.CAP_PROP_FPS, 30)
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            ok, frame = cap.read()
            if ok and frame is not None and frame.size > 0:
                return cap
            cap.release()
        return None

    def _crop_mirror_4_3(self, frame):
        h, w = frame.shape[:2]
        target_ratio = CAMERA_WIDTH / float(CAMERA_HEIGHT)
        if w / float(h) > target_ratio + 0.01:
            src_w = int(round(h * target_ratio))
            x0 = (w - src_w) // 2
            frame = frame[:, x0 : x0 + src_w]
        elif w / float(h) < target_ratio - 0.01:
            src_h = int(round(w / target_ratio))
            y0 = (h - src_h) // 2
            frame = frame[y0 : y0 + src_h, :]
        frame = cv2.flip(frame, 1)
        if frame.shape[1] != CAMERA_WIDTH or frame.shape[0] != CAMERA_HEIGHT:
            frame = cv2.resize(frame, (CAMERA_WIDTH, CAMERA_HEIGHT), interpolation=cv2.INTER_LINEAR)
        return frame

    def _predict_probs(self, landmarks):
        if self.input_dim == 62:
            feats = landmarks_to_features62(landmarks)
        else:
            feats = points_to_features42(normalize_landmarks(landmarks))
        with torch.no_grad():
            x = torch.tensor([feats], dtype=torch.float32)
            probs = torch.softmax(self.net(x), dim=1)[0].tolist()
        return probs

    def _notify_all(self):
        with self._lock:
            subs = list(self._subscribers)
        for loop, ev in subs:
            try:
                loop.call_soon_threadsafe(ev.set)
            except Exception:
                pass

    def _worker_loop(self):
        try:
            self.ensure_models()
        except Exception as exc:
            with self._lock:
                self._error = f"Lỗi nạp model YOLO/GestureNet: {exc}"
                self._running = False
            self._notify_all()
            return

        cap = self._open_camera()
        if cap is None:
            with self._lock:
                self._error = "Không mở được webcam qua OpenCV DirectShow. Hãy kiểm tra phím tắt camera (Fn+F10) hoặc đóng ứng dụng đang chiếm camera."
                self._running = False
            self._notify_all()
            return

        grabber = CameraGrabber(cap)
        self._filter.reset()
        self.detector.reset_tracker()
        with self._lock:
            self._error = None

        last_time = time.perf_counter()
        fps_smooth = 0.0
        last_cam_seq = -1

        try:
            while True:
                with self._lock:
                    if not self._running or len(self._subscribers) == 0:
                        break

                cam_seq, raw_frame = grabber.get_latest(last_cam_seq, timeout=0.12)
                if raw_frame is None:
                    continue
                last_cam_seq = cam_seq

                frame = self._crop_mirror_4_3(raw_frame)
                hands = self.detector.detect_video_bgr(frame)
                hand = choose_control_hand(hands)

                now = time.perf_counter()
                dt = max(now - last_time, 1e-4)
                last_time = now
                inst_fps = 1.0 / dt
                fps_smooth = inst_fps if fps_smooth == 0.0 else (0.85 * fps_smooth + 0.15 * inst_fps)

                if hand is None:
                    stable_action = self._filter.update(ACTION_RUN, True)
                    state_data = {
                        "ready": True,
                        "engine": "YOLO11n Hand-Pose",
                        "fps": round(fps_smooth, 1),
                        "handFound": False,
                        "bbox": None,
                        "handConfidence": 0.0,
                        "className": "",
                        "classIndex": -1,
                        "confidence": 0.0,
                        "probabilities": [],
                        "action": stable_action,
                        "actionName": ACTION_NAMES[stable_action],
                        "rejectReason": "",
                        "fingerStates": [],
                        "landmarks": None,
                    }
                else:
                    landmarks = hand["landmarks"]
                    probs = self._predict_probs(landmarks)
                    best_idx = int(np.argmax(probs))
                    conf = float(probs[best_idx])

                    validated_action, reject_reason, finger_info = validate_gesture_with_geometry(
                        best_idx,
                        probs,
                        landmarks,
                        confidence_threshold=CONFIDENCE_THRESHOLD,
                        margin_threshold=MARGIN_THRESHOLD,
                    )
                    instant_ok = (validated_action == best_idx) and (conf >= INSTANT_CONFIDENCE)
                    if validated_action == ACTION_RUN and best_idx == ACTION_RUN:
                        instant_ok = True
                    stable_action = self._filter.update(validated_action, instant_ok)

                    state_data = {
                        "ready": True,
                        "engine": "YOLO11n Hand-Pose",
                        "fps": round(fps_smooth, 1),
                        "handFound": True,
                        "bbox": [round(v, 4) for v in hand["bbox"]],
                        "handConfidence": round(hand["confidence"], 3),
                        "className": CLASS_NAMES[best_idx],
                        "classIndex": best_idx,
                        "confidence": round(conf, 4),
                        "probabilities": [round(p, 4) for p in probs],
                        "action": stable_action,
                        "actionName": ACTION_NAMES[stable_action],
                        "rejectReason": reject_reason,
                        "fingerStates": finger_info["states"],
                        "landmarks": [{"x": round(p[0], 4), "y": round(p[1], 4)} for p in landmarks],
                    }

                preview = cv2.resize(frame, (PREVIEW_WIDTH, PREVIEW_HEIGHT), interpolation=cv2.INTER_AREA)
                ok_jpg, buf = cv2.imencode(".jpg", preview, [int(cv2.IMWRITE_JPEG_QUALITY), JPEG_QUALITY])
                if ok_jpg:
                    state_data["frame"] = base64.b64encode(buf.tobytes()).decode("ascii")

                payload_str = json.dumps(state_data, separators=(",", ":"))
                with self._lock:
                    self._fps = fps_smooth
                    self._latest_json = payload_str
                    self._latest_seq += 1
                self._notify_all()
        finally:
            grabber.stop()
            with self._lock:
                self._running = False

    def subscribe(self, loop, event):
        with self._lock:
            self._subscribers.add((loop, event))
            if not self._running:
                self._running = True
                self._error = None
                self._latest_json = None
                self._thread = threading.Thread(target=self._worker_loop, daemon=True)
                self._thread.start()

    def unsubscribe(self, loop, event):
        with self._lock:
            self._subscribers.discard((loop, event))
            if len(self._subscribers) == 0:
                self._running = False

    def get_snapshot(self):
        with self._lock:
            return self._latest_seq, self._latest_json, self._error

    def status(self):
        with self._lock:
            return {
                "ok": True,
                "engine": "YOLO11n Hand-Pose (ONNX)",
                "activeClients": len(self._subscribers),
                "running": self._running,
                "fps": round(self._fps, 1),
                "error": self._error,
            }


engine = GestureEngine()
app = FastAPI(title="Prism Dash YOLO Hand-Pose Server")


@app.middleware("http")
async def disable_static_cache(request, call_next):
    response = await call_next(request)
    path = request.url.path.lower()
    if path == "/" or path.endswith((".html", ".css", ".js")):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"] = "no-cache"
    return response


@app.get("/api/health")
async def api_health():
    return JSONResponse(engine.status())


@app.websocket("/ws/gesture")
async def ws_gesture(websocket: WebSocket):
    await websocket.accept()
    loop = asyncio.get_running_loop()
    ev = asyncio.Event()
    engine.subscribe(loop, ev)
    last_seq = -1
    try:
        while True:
            try:
                await asyncio.wait_for(ev.wait(), timeout=0.25)
            except asyncio.TimeoutError:
                pass
            ev.clear()

            seq, payload_str, err = engine.get_snapshot()
            if err is not None:
                await websocket.send_text(json.dumps({"error": err}))
                break
            if payload_str is not None and seq != last_seq:
                last_seq = seq
                await websocket.send_text(payload_str)
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        engine.unsubscribe(loop, ev)


@app.get("/")
async def serve_index():
    return FileResponse(
        os.path.join(SCRIPT_DIR, "index.html"),
        headers={"Cache-Control": "no-store"},
    )


app.mount("/", StaticFiles(directory=SCRIPT_DIR, html=True), name="static")


if __name__ == "__main__":
    print("Dang khoi dong Prism Dash YOLO Server (Zero-Lag 30 FPS) tai http://localhost:8000 ...")
    engine.ensure_models()
    print("Da nap xong YOLO11n + 21-Keypoint ONNX + GestureNet v2!")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
