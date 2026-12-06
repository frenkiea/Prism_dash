# =====================================================================
# inference.py  -  Hai hàm dùng model đã train
#
#   get_landmarks(image_path)  ảnh -> tọa độ 21 khớp bàn tay
#   predict(landmarks)         tọa độ 21 khớp -> cử chỉ AI đoán
#
# Dùng trong code Python khác:
#     from inference import get_landmarks, predict
#     landmarks = get_landmarks("anh_thu.jpg")
#     if landmarks is not None:
#         result = predict(landmarks)
#         print(result["cu_chi"], result["do_tin_cay"])
#
# Hoặc chạy thử trên một ảnh:
#     python inference.py anh_thu.jpg
#
# Cần: model/gesture_model.pt (train.py tạo ra) và các thư viện trong requirements.txt.
# =====================================================================

import os  # kiểm tra file tồn tại
import sys  # đọc tham số dòng lệnh

import torch  # chạy model GestureNet

from trich_diem import create_detector, load_image, choose_gesture_hand
from train import GestureNet, MODEL_PATH, NUM_CLASSES

# Tên cử chỉ theo số thứ tự lớp
GESTURE_LABELS = [
    "Chạy (nắm tay / thả lỏng / khác)",
    "Nhảy 1 lần (1 ngón)",
    "Nhảy 2 lần (2 ngón)",
    "Lép xuống (xòe tay)",
    "Tạm dừng (ngón cái xuống)",
    "Tiếp tục (ngón cái lên)",
]
WRIST = 0  # khớp số 0 = cổ tay

# Bộ tìm bàn tay và model chỉ nạp MỘT lần, lần gọi sau dùng lại cho nhanh
detector = None
model = None


# ---------------------- HÀM 1: ẢNH -> TỌA ĐỘ ----------------------
def get_landmarks(image_path):
    # Trả về danh sách 21 cặp [x, y] (từ 0 đến 1, tính từ góc trên bên trái ảnh),
    # hoặc None nếu không thấy bàn tay.
    global detector
    if detector is None:
        detector = create_detector()

    image = load_image(image_path)  # đọc ảnh, xoay đúng chiều nếu là ảnh điện thoại
    result = detector.detect(image)  # MediaPipe tìm bàn tay
    if len(result.hand_landmarks) == 0:
        return None

    hand = choose_gesture_hand(
        result.hand_landmarks
    )  # có 2 tay thì lấy tay giơ cao hơn
    landmarks = []
    for point in hand:
        landmarks.append([point.x, point.y])
    return landmarks


# ---------------------- HÀM 2: TỌA ĐỘ -> CỬ CHỈ ----------------------
def landmarks_to_features(landmarks):
    # 21 cặp [x, y] -> 42 con số, GIỐNG HỆT lúc tạo dataset và trong gesture_brain.js
    # Bước 1: lấy cổ tay làm gốc tọa độ
    wrist_x = landmarks[WRIST][0]
    wrist_y = landmarks[WRIST][1]
    values = []
    for x, y in landmarks:
        values.append(x - wrist_x)
        values.append(y - wrist_y)

    # Bước 2: chia cho giá trị tuyệt đối lớn nhất
    biggest = 0
    for value in values:
        if abs(value) > biggest:
            biggest = abs(value)
    if biggest == 0:
        biggest = 1  # tránh chia cho 0

    features = []
    for value in values:
        features.append(value / biggest)
    return features


def predict(landmarks):
    # Nhận 21 cặp [x, y], trả về dict:
    #   lop         số thứ tự lớp AI chọn (0-5)
    #   cu_chi      tên cử chỉ
    #   do_tin_cay  xác suất của lớp đó (0-1)
    #   xac_suat    danh sách xác suất của cả 6 lớp
    global model
    if model is None:
        model = GestureNet()  # mạng rỗng
        weights = torch.load(MODEL_PATH, map_location="cpu")  # trọng số đã train
        model.load_state_dict(weights)
        model.eval()  # chế độ dùng: tắt dropout

    features = landmarks_to_features(landmarks)
    with torch.no_grad():  # chỉ dự đoán, không train
        inputs = torch.tensor([features], dtype=torch.float32)  # 1 mẫu x 42 số
        scores = model(inputs)  # 6 điểm số
        probabilities = torch.softmax(scores, dim=1)[0]  # đổi thành 6 xác suất

    probability_list = []
    for i in range(NUM_CLASSES):
        probability_list.append(round(float(probabilities[i]), 4))

    best_class = int(torch.argmax(probabilities))  # lớp có xác suất cao nhất
    return {
        "lop": best_class,
        "cu_chi": GESTURE_LABELS[best_class],
        "do_tin_cay": probability_list[best_class],
        "xac_suat": probability_list,
    }


# ---------------------- CHẠY THỬ TRÊN MỘT ẢNH ----------------------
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
            print("Toa do 21 khop (x, y):")
            for i in range(len(landmarks)):
                print(f"  {i:>2}: {landmarks[i][0]:.4f}, {landmarks[i][1]:.4f}")
            result = predict(landmarks)
            print(f"\nAI doan: {result['cu_chi']} ({result['do_tin_cay'] * 100:.1f}%)")
            print("Xac suat 6 lop:", result["xac_suat"])
