# =====================================================================
# inference.py  -  Nhận diện cử chỉ bằng YOLO11n Hand-Pose + GestureNet v2
#                  + Bộ kiểm tra giải phẫu 5 ngón tay
#
#   get_landmarks(image_path)  ảnh -> tọa độ 21 khớp bàn tay (YOLO)
#   predict(landmarks)         tọa độ 21 khớp -> cử chỉ AI đoán (đã lọc lỗi 3 ngón)
#
# Chạy thử trên một ảnh:
#     python inference.py anh_thu.jpg
# =====================================================================

import os
import sys
import torch

from trich_diem import create_detector, load_image, choose_gesture_hand
from train import GestureNet, MODEL_PATH, NUM_CLASSES, NUM_FEATURES
from gesture_validator import (
    landmarks_to_features62,
    normalize_landmarks,
    points_to_features42,
    validate_gesture_with_geometry,
)

GESTURE_LABELS = [
    "Chạy (nắm tay / thả lỏng / khác)",
    "Nhảy 1 lần (1 ngón)",
    "Nhảy 2 lần (2 ngón)",
    "Lép xuống (xòe tay)",
    "Tạm dừng (ngón cái xuống)",
    "Tiếp tục (ngón cái lên)",
]

detector = None
model = None
model_input_dim = NUM_FEATURES


def _load_model():
    global model, model_input_dim
    if model is not None:
        return model
    ckpt = torch.load(MODEL_PATH, map_location="cpu", weights_only=True)
    if isinstance(ckpt, dict) and "state_dict" in ckpt:
        model_input_dim = int(ckpt.get("input_dim", NUM_FEATURES))
        state_dict = ckpt["state_dict"]
    else:
        # Tương thích ngược với model cũ 42 features
        model_input_dim = int(ckpt["layer1.weight"].shape[1])
        state_dict = ckpt

    model = GestureNet(input_dim=model_input_dim)
    model.load_state_dict(state_dict)
    model.eval()
    return model


def get_landmarks(image_path):
    """Ảnh -> 21 cặp [x, y] (0..1) bằng YOLO11n Hand-Pose, hoặc None nếu không thấy tay."""
    global detector
    if detector is None:
        detector = create_detector()

    rgb_image = load_image(image_path)
    hands = detector.detect_rgb(rgb_image)
    if not hands:
        return None
    return choose_gesture_hand(hands)


def predict(landmarks, apply_geometry_guard=True):
    """Nhận 21 cặp [x, y] -> dict kết quả dự đoán (kèm kiểm tra hình học 5 ngón tay)."""
    net = _load_model()
    if model_input_dim == 62:
        features = landmarks_to_features62(landmarks)
    else:
        features = points_to_features42(normalize_landmarks(landmarks))

    with torch.no_grad():
        inputs = torch.tensor([features], dtype=torch.float32)
        scores = net(inputs)
        probabilities = torch.softmax(scores, dim=1)[0]

    probability_list = [round(float(probabilities[i]), 4) for i in range(NUM_CLASSES)]
    raw_class = int(torch.argmax(probabilities))

    if apply_geometry_guard:
        final_class, reject_reason, finger_info = validate_gesture_with_geometry(
            raw_class, probability_list, landmarks
        )
    else:
        final_class, reject_reason, finger_info = raw_class, "", {"states": []}

    return {
        "lop": final_class,
        "lop_tho": raw_class,
        "cu_chi": GESTURE_LABELS[final_class],
        "do_tin_cay": probability_list[raw_class],
        "xac_suat": probability_list,
        "ly_do_tu_choi": reject_reason,
        "trang_thai_ngon": finger_info["states"],
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Cach dung: python inference.py <duong_dan_anh>")
    elif not os.path.isfile(sys.argv[1]):
        print("Khong tim thay anh", sys.argv[1])
    else:
        landmarks = get_landmarks(sys.argv[1])
        if landmarks is None:
            print("Khong thay ban tay trong anh")
        else:
            print("Toa do 21 khop YOLO (x, y):")
            for i, pt in enumerate(landmarks):
                print(f"  {i:>2}: {pt[0]:.4f}, {pt[1]:.4f}")
            result = predict(landmarks)
            print(f"\nAI doan: {result['cu_chi']} ({result['do_tin_cay'] * 100:.1f}%)")
            if result["ly_do_tu_choi"]:
                print("Bo loc hinh hoc:", result["ly_do_tu_choi"])
            print("Trang thai 5 ngon [cai, tro, giua, ap ut, ut]:", result["trang_thai_ngon"])
            print("Xac suat 6 lop:", result["xac_suat"])
