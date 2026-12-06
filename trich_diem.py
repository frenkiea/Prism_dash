# =====================================================================
# trich_diem.py  -  Biến ẢNH bàn tay thành DỮ LIỆU (file CSV) để train
#
# Với mỗi ảnh: MediaPipe Hand Landmarker tìm 21 điểm trên bàn tay, rồi đổi
# 21 điểm đó thành 42 con số (GIỐNG HỆT cách gesture_brain.js làm trong game).
# Mỗi ảnh tìm được bàn tay thành một dòng CSV:  label, f0, f1, ..., f41
#
# Cách 1 - cả thư mục là MỘT lớp (dùng cho ảnh HaGRID):
#     python trich_diem.py hagrid_images/one dataset/hagrid_one.csv --lop 1
#     python trich_diem.py hagrid_images/no_gesture dataset/hagrid_no_gesture.csv --lop 0 --toi-da 7000
#
# Cách 2 - thư mục chứa 6 thư mục con, tên bắt đầu bằng số lớp (dùng cho ảnh nhóm tự chụp):
#     anh_tu_thu/Phuc/0_chay/  1_nhay_1_ngon/  2_nhay_2_ngon/  3_lep_xuong/  4_tam_dung/  5_tiep_tuc/
#     python trich_diem.py anh_tu_thu/Phuc dataset/tu_thu_Phuc.csv
#
# 6 lớp: 0 chạy (nắm tay, thả lỏng, cử chỉ khác) | 1 một ngón | 2 hai ngón
#        3 xòe tay (lép xuống) | 4 ngón cái xuống (tạm dừng) | 5 ngón cái lên (tiếp tục)
#
# Lần chạy đầu tiên script tự tải mô hình bàn tay của MediaPipe (khoảng 7.5 MB).
# =====================================================================

import argparse  # đọc tham số từ dòng lệnh
import csv  # ghi file CSV
import os  # liệt kê thư mục, ghép đường dẫn
import random  # xáo trộn ảnh khi chỉ lấy một phần (--toi-da)
import urllib.request  # tải mô hình bàn tay lần đầu

import numpy as np  # đổi ảnh thành mảng số cho MediaPipe
from PIL import Image, ImageOps  # đọc ảnh, xoay ảnh điện thoại cho đúng chiều
import mediapipe as mp  # nhận diện bàn tay
from mediapipe.tasks import python as mp_python  # cấu hình chung của MediaPipe Tasks
from mediapipe.tasks.python import vision  # trong đó có HandLandmarker

# ---------------------- CẤU HÌNH ----------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
HAND_MODEL_PATH = os.path.join(SCRIPT_DIR, "hand_landmarker.task")
HAND_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task"

NUM_CLASSES = 6
NUM_FEATURES = 42
WRIST = 0  # điểm số 0 = cổ tay
MAX_SIDE = (
    1280  # ảnh lớn (điện thoại, HaGRID Full HD): thu nhỏ cạnh dài về 1280 cho nhanh
)
PRINT_EVERY = 500  # cứ 500 ảnh in tiến độ một lần
MAX_FAILED_SHOWN = 20  # chỉ in tên tối đa 20 ảnh không tìm thấy tay
random.seed(42)  # cố định cách xáo trộn: chạy lại vẫn ra cùng kết quả


# ---------------------- MÔ HÌNH BÀN TAY ----------------------
def ensure_hand_model():
    # Lần đầu chưa có file mô hình thì tải về. Có rồi thì bỏ qua.
    if not os.path.exists(HAND_MODEL_PATH):
        print("Dang tai mo hinh ban tay lan dau...")
        urllib.request.urlretrieve(HAND_MODEL_URL, HAND_MODEL_PATH)
        print("Tai xong.")


def create_detector():
    ensure_hand_model()
    base_options = mp_python.BaseOptions(model_asset_path=HAND_MODEL_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.IMAGE,  # chế độ ẢNH LẺ: mỗi ảnh xử lý độc lập
        num_hands=2,  # tìm tối đa 2 tay trong ảnh
    )
    return vision.HandLandmarker.create_from_options(options)


# ---------------------- ĐỌC ẢNH ----------------------
def is_image(file_name):
    lower_name = file_name.lower()
    if lower_name.endswith(".jpg"):
        return True
    if lower_name.endswith(".jpeg"):
        return True
    if lower_name.endswith(".png"):
        return True
    return False


def load_image(image_path):
    picture = Image.open(image_path)  # Pillow đọc được cả đường dẫn có dấu tiếng Việt
    # Ảnh chụp dọc bằng điện thoại thường được lưu nằm ngang kèm ghi chú "hãy xoay".
    # exif_transpose xoay ảnh theo ghi chú đó, để bàn tay đứng đúng chiều như khi chụp.
    picture = ImageOps.exif_transpose(picture)
    picture = picture.convert("RGB")  # bỏ kênh trong suốt (ảnh PNG), chỉ giữ 3 màu

    width, height = picture.size
    longest_side = max(width, height)
    if longest_side > MAX_SIDE:  # thu nhỏ ảnh quá lớn, giữ nguyên tỉ lệ
        scale = MAX_SIDE / longest_side
        new_size = (int(width * scale), int(height * scale))
        picture = picture.resize(new_size)

    pixels = np.asarray(picture)  # ảnh -> mảng số (cao x rộng x 3)
    return mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels)


# ---------------------- BIẾN 21 ĐIỂM THÀNH 42 CON SỐ ----------------------
def landmarks_to_features(landmarks):
    # GIỐNG HỆT landmarksToFeatures trong gesture_brain.js
    # Bước 1: lấy cổ tay làm gốc toạ độ -> bỏ ảnh hưởng của VỊ TRÍ bàn tay
    wrist_x = landmarks[WRIST].x
    wrist_y = landmarks[WRIST].y

    relative_values = []
    for point in landmarks:
        relative_values.append(point.x - wrist_x)
        relative_values.append(point.y - wrist_y)

    # Bước 2: chia cho giá trị tuyệt đối lớn nhất -> bỏ ảnh hưởng của KÍCH THƯỚC
    max_value = 0
    for value in relative_values:
        if abs(value) > max_value:
            max_value = abs(value)
    if max_value == 0:
        max_value = 1  # tránh chia cho 0

    features = []
    for value in relative_values:
        features.append(value / max_value)
    return features


def choose_gesture_hand(all_hands):
    # Ảnh có 2 tay thì lấy tay GIƠ CAO hơn: tay làm cử chỉ thường giơ lên,
    # tay kia buông xuống hoặc đang cầm điện thoại.
    best_hand = None
    best_top = None
    for landmarks in all_hands:
        hand_top = landmarks[0].y
        for point in landmarks:
            if point.y < hand_top:
                hand_top = (
                    point.y
                )  # điểm cao nhất của bàn tay này (y tính từ trên xuống)
        if best_top is None or hand_top < best_top:
            best_top = hand_top
            best_hand = landmarks
    return best_hand


# ---------------------- GOM DANH SÁCH ẢNH ----------------------
def list_images(folder, label):
    # Trả về danh sách (đường dẫn ảnh, nhãn) của mọi ảnh nằm thẳng trong folder
    items = []
    for file_name in sorted(os.listdir(folder)):
        if is_image(file_name):
            items.append((os.path.join(folder, file_name), label))
    return items


def collect_from_class_folders(root):
    # Cách 2: mỗi thư mục con có tên bắt đầu bằng số lớp, ví dụ "3_lep_xuong" -> lớp 3
    items = []
    for folder_name in sorted(os.listdir(root)):
        folder = os.path.join(root, folder_name)
        if not os.path.isdir(folder):
            continue
        first_char = folder_name[0]
        if not first_char.isdigit() or int(first_char) >= NUM_CLASSES:
            print(
                f"  Bo qua thu muc {folder_name}: ten phai bat dau bang so lop 0-{NUM_CLASSES - 1}"
            )
            continue
        label = int(first_char)
        folder_items = list_images(folder, label)
        print(f"  {folder_name}: {len(folder_items)} anh -> lop {label}")
        for item in folder_items:
            items.append(item)
    return items


# ---------------------- CHƯƠNG TRÌNH CHÍNH ----------------------
def main():
    parser = argparse.ArgumentParser(
        description="Bien anh ban tay thanh file CSV de train"
    )
    parser.add_argument("thu_muc_anh", help="Thu muc chua anh")
    parser.add_argument(
        "file_csv", help="File CSV ket qua, vd: dataset/tu_thu_Phuc.csv"
    )
    parser.add_argument(
        "--lop",
        type=int,
        help="Ca thu muc la mot lop (0-5). Bo trong neu thu muc co 6 thu muc con 0_..5_",
    )
    parser.add_argument(
        "--toi-da",
        type=int,
        help="Chi lay toi da bao nhieu ban tay (anh duoc xao tron truoc)",
    )
    args = parser.parse_args()

    if not os.path.isdir(args.thu_muc_anh):
        print("Khong tim thay thu muc", args.thu_muc_anh)
        return

    # 1. Gom danh sách ảnh kèm nhãn
    print("Doc thu muc", args.thu_muc_anh)
    if args.lop is not None:
        if args.lop < 0 or args.lop >= NUM_CLASSES:
            print(f"--lop phai tu 0 den {NUM_CLASSES - 1}")
            return
        items = list_images(args.thu_muc_anh, args.lop)
        print(f"  {len(items)} anh -> lop {args.lop}")
    else:
        items = collect_from_class_folders(args.thu_muc_anh)

    if len(items) == 0:
        print("Khong co anh nao (.jpg, .jpeg, .png).")
        return

    if args.toi_da is not None:
        random.shuffle(items)  # xáo trộn để phần được lấy là ngẫu nhiên

    # 2. Chạy MediaPipe trên từng ảnh và ghi CSV
    output_folder = os.path.dirname(args.file_csv)
    if output_folder != "":
        os.makedirs(output_folder, exist_ok=True)
    detector = create_detector()

    found = 0
    checked = 0
    failed = []
    counts = []
    for i in range(NUM_CLASSES):
        counts.append(0)

    with open(args.file_csv, "w", newline="") as csv_file:
        writer = csv.writer(csv_file)
        header = ["label"]
        for i in range(NUM_FEATURES):
            header.append(f"f{i}")
        writer.writerow(header)

        for image_path, label in items:
            if args.toi_da is not None and found >= args.toi_da:
                break  # đủ số bàn tay cần lấy thì dừng
            checked = checked + 1
            try:
                image = load_image(image_path)
                result = detector.detect(image)  # tìm bàn tay
            except Exception as error:
                failed.append(f"{image_path} (loi doc anh: {error})")
                continue

            if len(result.hand_landmarks) == 0:
                failed.append(f"{image_path} (khong thay ban tay)")
                continue

            landmarks = choose_gesture_hand(result.hand_landmarks)
            features = landmarks_to_features(landmarks)
            row = [label]
            for value in features:
                row.append(round(value, 5))
            writer.writerow(row)
            found = found + 1
            counts[label] = counts[label] + 1

            if checked % PRINT_EVERY == 0:
                print(f"  da xem {checked} anh, lay duoc {found} ban tay")

    # 3. Tổng kết
    print(f"\nXong: {found} ban tay tu {checked} anh -> {args.file_csv}")
    for i in range(NUM_CLASSES):
        if counts[i] > 0:
            print(f"  lop {i}: {counts[i]} mau")
    if len(failed) > 0:
        print(f"{len(failed)} anh khong dung duoc (nen chup lai):")
        shown = 0
        for text in failed:
            if shown >= MAX_FAILED_SHOWN:
                print("  ...")
                break
            print("  " + text)
            shown = shown + 1


if __name__ == "__main__":
    main()
