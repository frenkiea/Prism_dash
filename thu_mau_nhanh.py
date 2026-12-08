# =====================================================================
# thu_mau_nhanh.py  -  Thu nhanh mẫu cử chỉ trực tiếp từ webcam bằng YOLO11n
#
# Hữu ích khi muốn bổ sung thêm dữ liệu tự thu (hoặc mẫu âm như 3 ngón, 4 ngón)
# vào dataset/tu_thu_webcam.csv rồi chạy lại `python train.py`.
#
# Phím bấm trong cửa sổ webcam:
#   0 : Lưu mẫu lớp 0 (Chạy / Nắm tay / 3 ngón / 4 ngón / cử chỉ khác)
#   1 : Lưu mẫu lớp 1 (1 ngón trỏ)
#   2 : Lưu mẫu lớp 2 (2 ngón chữ V)
#   3 : Lưu mẫu lớp 3 (Xòe cả bàn tay)
#   4 : Lưu mẫu lớp 4 (Ngón cái xuống)
#   5 : Lưu mẫu lớp 5 (Ngón cái lên)
#   Q / ESC : Thoát và lưu file CSV
# =====================================================================

import csv
import os
import sys
import cv2

from yolo_hand import YOLOHandDetector, choose_control_hand
from gesture_validator import normalize_landmarks, points_to_features42, analyze_fingers

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_CSV = os.path.join(SCRIPT_DIR, "dataset", "tu_thu_webcam.csv")
LABELS = ["0:Chay/Khac(3-4 ngon)", "1:1 ngon", "2:2 ngon", "3:Xoe tay", "4:Cai xuong", "5:Cai len"]


def main():
    out_csv = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CSV
    detector = YOLOHandDetector()
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    if not cap.isOpened():
        cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Khong mo duoc webcam!")
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

    os.makedirs(os.path.dirname(out_csv), exist_ok=True)
    file_exists = os.path.isfile(out_csv)
    counts = [0] * 6

    with open(out_csv, "a", newline="") as f:
        writer = csv.writer(f)
        if not file_exists:
            writer.writerow(["label"] + [f"f{i}" for i in range(42)])

        print("Bam phim 0-5 de luu mau (giu phim de luu lien tuc). Bam Q/ESC de thoat.")
        while True:
            ok, frame = cap.read()
            if not ok:
                continue
            frame = cv2.flip(frame, 1)
            h, w = frame.shape[:2]
            hands = detector.detect_bgr(frame)
            hand = choose_control_hand(hands)

            if hand is not None:
                x1, y1, x2, y2 = hand["bbox"]
                cv2.rectangle(frame, (int(x1 * w), int(y1 * h)), (int(x2 * w), int(y2 * h)), (244, 63, 94), 2)
                for px, py in hand["landmarks"]:
                    cv2.circle(frame, (int(px * w), int(py * h)), 4, (6, 182, 212), -1)
                finfo = analyze_fingers(hand["landmarks"])
                cv2.putText(
                    frame,
                    f"Fingers: {finfo['states']} (main_ext={finfo['main_extended_count']})",
                    (12, 30),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.65,
                    (251, 191, 36),
                    2,
                )

            cv2.putText(
                frame,
                "Saved: " + " | ".join(f"{i}:{counts[i]}" for i in range(6)),
                (12, h - 18),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (226, 232, 240),
                1,
            )
            cv2.imshow("Prism Dash - Thu mau nhanh (YOLO11n)", frame)
            key = cv2.waitKey(1) & 0xFF
            if key in (27, ord("q"), ord("Q")):
                break
            if ord("0") <= key <= ord("5") and hand is not None:
                cls = key - ord("0")
                feats = points_to_features42(normalize_landmarks(hand["landmarks"]))
                writer.writerow([cls] + [round(v, 5) for v in feats])
                f.flush()
                counts[cls] += 1

    cap.release()
    cv2.destroyAllWindows()
    print(f"Da luu {sum(counts)} mau vao {out_csv}: {counts}")


if __name__ == "__main__":
    main()
