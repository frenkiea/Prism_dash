# =====================================================================
# trich_diem.py  -  Biến ẢNH bàn tay thành DỮ LIỆU (file CSV) bằng YOLO11n Hand-Pose
#
# Thay thế MediaPipe bằng YOLOHandDetector (yolo11n_hand_pose.onnx):
#   Mỗi ảnh -> tìm 21 khớp bàn tay -> đổi thành 42 tọa độ chuẩn hóa
#   (train.py sẽ tự mở rộng thêm 20 đặc trưng hình học = 62 đặc trưng).
#
# Cách 1 - cả thư mục là MỘT lớp (dùng cho ảnh HaGRID):
#     python trich_diem.py hagrid_images/one dataset/hagrid_one.csv --lop 1
#     python trich_diem.py hagrid_images/three dataset/hagrid_three.csv --lop 0
#
# Cách 2 - thư mục chứa 6 thư mục con 0_..5_ (dùng cho ảnh nhóm tự chụp):
#     python trich_diem.py anh_tu_thu/Phuc dataset/tu_thu_Phuc.csv
# =====================================================================

import argparse
import csv
import os
import random

import numpy as np
from PIL import Image, ImageOps

from yolo_hand import YOLOHandDetector, choose_control_hand
from gesture_validator import normalize_landmarks, points_to_features42

NUM_CLASSES = 6
NUM_FEATURES = 42
MAX_SIDE = 1280
PRINT_EVERY = 500
MAX_FAILED_SHOWN = 20
random.seed(42)


def create_detector():
    """Khởi tạo bộ tìm 21 khớp bàn tay bằng YOLO11n Hand-Pose."""
    return YOLOHandDetector()


def is_image(file_name):
    lower_name = file_name.lower()
    return lower_name.endswith((".jpg", ".jpeg", ".png", ".webp"))


def load_image(image_path):
    """Đọc ảnh RGB dạng numpy array (H, W, 3) uint8, tự xoay ảnh EXIF điện thoại."""
    picture = Image.open(image_path)
    picture = ImageOps.exif_transpose(picture)
    picture = picture.convert("RGB")

    width, height = picture.size
    longest_side = max(width, height)
    if longest_side > MAX_SIDE:
        scale = MAX_SIDE / longest_side
        picture = picture.resize((int(width * scale), int(height * scale)))

    return np.asarray(picture, dtype=np.uint8)


def landmarks_to_features(landmarks):
    """21 điểm [(x, y), ...] -> 42 tọa độ chuẩn hóa."""
    norm_pts = normalize_landmarks(landmarks)
    return points_to_features42(norm_pts)


def choose_gesture_hand(all_hands):
    """Chọn bàn tay giơ cao nhất từ danh sách đầu ra của YOLOHandDetector."""
    chosen = choose_control_hand(all_hands)
    return chosen["landmarks"] if chosen is not None else None


def list_images(folder, label):
    items = []
    for file_name in sorted(os.listdir(folder)):
        if is_image(file_name):
            items.append((os.path.join(folder, file_name), label))
    return items


def collect_from_class_folders(root):
    items = []
    for folder_name in sorted(os.listdir(root)):
        folder = os.path.join(root, folder_name)
        if not os.path.isdir(folder):
            continue
        first_char = folder_name[0]
        if not first_char.isdigit() or int(first_char) >= NUM_CLASSES:
            print(f"  Bo qua thu muc {folder_name}: ten phai bat dau bang so lop 0-{NUM_CLASSES - 1}")
            continue
        label = int(first_char)
        folder_items = list_images(folder, label)
        print(f"  {folder_name}: {len(folder_items)} anh -> lop {label}")
        items.extend(folder_items)
    return items


def main():
    parser = argparse.ArgumentParser(
        description="Bien anh ban tay thanh file CSV de train (YOLO11n Hand-Pose)"
    )
    parser.add_argument("thu_muc_anh", help="Thu muc chua anh")
    parser.add_argument("file_csv", help="File CSV ket qua, vd: dataset/tu_thu_Phuc.csv")
    parser.add_argument("--lop", type=int, help="Ca thu muc la mot lop (0-5).")
    parser.add_argument("--toi-da", type=int, help="Chi lay toi da bao nhieu ban tay.")
    args = parser.parse_args()

    if not os.path.isdir(args.thu_muc_anh):
        print("Khong tim thay thu muc", args.thu_muc_anh)
        return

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
        print("Khong co anh nao (.jpg, .jpeg, .png, .webp).")
        return

    if args.toi_da is not None:
        random.shuffle(items)

    output_folder = os.path.dirname(args.file_csv)
    if output_folder != "":
        os.makedirs(output_folder, exist_ok=True)
    detector = create_detector()

    found = 0
    checked = 0
    failed = []
    counts = [0 for _ in range(NUM_CLASSES)]

    with open(args.file_csv, "w", newline="") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["label"] + [f"f{i}" for i in range(NUM_FEATURES)])

        for image_path, label in items:
            if args.toi_da is not None and found >= args.toi_da:
                break
            checked += 1
            try:
                rgb_image = load_image(image_path)
                hands = detector.detect_rgb(rgb_image)
            except Exception as error:
                failed.append(f"{image_path} (loi doc anh: {error})")
                continue

            if len(hands) == 0:
                failed.append(f"{image_path} (khong thay ban tay)")
                continue

            landmarks = choose_gesture_hand(hands)
            features = landmarks_to_features(landmarks)
            writer.writerow([label] + [round(v, 5) for v in features])
            found += 1
            counts[label] += 1

            if checked % PRINT_EVERY == 0:
                print(f"  da xem {checked} anh, lay duoc {found} ban tay")

    print(f"\nXong: {found} ban tay tu {checked} anh -> {args.file_csv}")
    for i in range(NUM_CLASSES):
        if counts[i] > 0:
            print(f"  lop {i}: {counts[i]} mau")
    if len(failed) > 0:
        print(f"{len(failed)} anh khong dung duoc:")
        for text in failed[:MAX_FAILED_SHOWN]:
            print("  " + text)
        if len(failed) > MAX_FAILED_SHOWN:
            print("  ...")


if __name__ == "__main__":
    main()
