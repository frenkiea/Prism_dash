# =====================================================================
# test_gesture_validator.py  -  Kiểm thử tự động YOLO11n + GestureNet v2
#                               + Bộ kiểm tra giải phẫu 5 ngón tay
# =====================================================================

import csv
import os
import random
import sys
import cv2

from gesture_validator import (
    ACTION_RUN,
    ACTION_JUMP,
    ACTION_DOUBLE_JUMP,
    ACTION_DUCK,
    features42_to_points,
    synthesize_negative_hand,
)
from inference import predict
from yolo_hand import YOLOHandDetector

random.seed(42)
DS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dataset")


def load_csv_rows(filename, limit=400):
    path = os.path.join(DS_DIR, filename)
    rows = []
    with open(path, "r", newline="") as f:
        r = csv.reader(f)
        next(r)
        for row in r:
            if len(row) >= 43:
                rows.append((int(row[0]), [float(x) for x in row[1:43]]))
    random.shuffle(rows)
    return rows[:limit]


def test_real_classes():
    print("=== 1. KIEM THU 6 LOP CHUAN TREN HAGRID (GestureNet v2 + Validator) ===")
    files = [
        ("hagrid_fist.csv", 0),
        ("hagrid_one.csv", 1),
        ("hagrid_peace.csv", 2),
        ("hagrid_palm.csv", 3),
        ("hagrid_dislike.csv", 4),
        ("hagrid_like.csv", 5),
    ]
    all_ok = True
    for fn, expected in files:
        rows = load_csv_rows(fn, limit=300)
        correct = 0
        for _, f42 in rows:
            res = predict(features42_to_points(f42), apply_geometry_guard=True)
            if res["lop"] == expected:
                correct += 1
        acc = correct / len(rows) * 100.0
        print(f"  {fn:22s} -> {correct:3d}/{len(rows)} ({acc:.1f}%)")
        if acc < 94.0:
            all_ok = False
    return all_ok


def test_false_positive_block():
    print("\n=== 2. KIEM THU CHAN NHAN NHAM (3 NGON, 4 NGON, ROCK, NGON SAI) ===")
    palms = [r[1] for r in load_csv_rows("hagrid_palm.csv", limit=300)]
    fists = [r[1] for r in load_csv_rows("hagrid_fist.csv", limit=300)]

    cases = [
        ("3 ngon (tro+giua+ap ut)", ("index", "middle", "ring"), {ACTION_DOUBLE_JUMP, ACTION_JUMP, ACTION_DUCK}),
        ("3 ngon (cai+tro+giua)", ("thumb", "index", "middle"), {ACTION_DOUBLE_JUMP, ACTION_JUMP, ACTION_DUCK}),
        ("3 ngon (giua+ap ut+ut)", ("middle", "ring", "pinky"), {ACTION_DOUBLE_JUMP, ACTION_JUMP, ACTION_DUCK}),
        ("4 ngon (khong ngon cai)", ("index", "middle", "ring", "pinky"), {ACTION_DOUBLE_JUMP, ACTION_JUMP}),
        ("Rock (tro+ut)", ("index", "pinky"), {ACTION_DOUBLE_JUMP, ACTION_JUMP, ACTION_DUCK}),
        ("1 ngon giua (khong phai tro)", ("middle",), {ACTION_JUMP, ACTION_DOUBLE_JUMP}),
    ]
    all_ok = True
    for name, fingers, forbidden in cases:
        fp_count = 0
        n_test = 200
        for i in range(n_test):
            syn = synthesize_negative_hand(palms[i], fists[i], fingers)
            res = predict(features42_to_points(syn), apply_geometry_guard=True)
            if res["lop"] in forbidden:
                fp_count += 1
        rate = fp_count / n_test * 100.0
        print(f"  {name:30s} -> nhan nham={fp_count:3d}/{n_test} ({rate:.2f}%)")
        if rate > 1.0:
            all_ok = False
    return all_ok


def test_yolo_detector():
    print("\n=== 3. KIEM THU YOLO11n HAND-POSE ONNX ===")
    det = YOLOHandDetector()
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    if cap.isOpened():
        ok, frame = cap.read()
        cap.release()
        if ok and frame is not None:
            hands = det.detect_bgr(frame)
            print(f"  Webcam CAP_DSHOW OK ({frame.shape[1]}x{frame.shape[0]}), YOLO detected {len(hands)} hand(s)")
            return True
    # Nếu không có webcam vật lý, test ảnh đen 320x240 để đảm bảo pipeline không lỗi
    import numpy as np
    dummy = np.zeros((240, 320, 3), dtype=np.uint8)
    hands = det.detect_bgr(dummy)
    print(f"  YOLO ONNX pipeline OK (dummy frame -> {len(hands)} hands)")
    return True


if __name__ == "__main__":
    ok1 = test_real_classes()
    ok2 = test_false_positive_block()
    ok3 = test_yolo_detector()
    if ok1 and ok2 and ok3:
        print("\n[PASS] TAT CA BAI KIEM THU DEU DAT!")
        sys.exit(0)
    else:
        print("\n[WARN] Mot so chi so can xem lai.")
        sys.exit(1)
