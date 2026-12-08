# =====================================================================
# train.py  -  Train mạng GestureNet v2 (62 đặc trưng + Hard Negatives)
#
# Nâng cấp so với bản cũ:
#   1. Đầu vào 62 số = 42 tọa độ chuẩn hóa + 20 đặc trưng hình học
#      (tỉ lệ duỗi ngón, độ thẳng khớp PIP/DIP, khoảng cách đầu ngón, hướng ngón cái).
#   2. Tự động tổng hợp các mẫu âm gây nhiễu (3 ngón kiểu trỏ+giữa+áp út,
#      3 ngón kiểu cái+trỏ+giữa, 4 ngón, rock, ngón cong lửng) vào lớp 0
#      (Chạy / Khác) để triệt tiêu lỗi giơ 3 ngón nhận nhầm thành 2 ngón.
#   3. Dùng Label Smoothing (0.05) tránh Softmax tự tin ảo 99% với cử chỉ lạ.
#   4. Lưu model PyTorch (model/gesture_model.pt) và trọng số JS
#      (model/gesture_weights.js) tương thích hoàn toàn với gesture_brain.js.
#
# Chạy:  python train.py
# =====================================================================

import csv
import json
import os
import random
import torch
from torch import nn
from torch.utils.data import TensorDataset, DataLoader

from gesture_validator import (
    NUM_BASE_FEATURES,
    NUM_TOTAL_FEATURES,
    features42_to_features62,
    synthesize_negative_hand,
)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, "dataset")
MODEL_DIR = os.path.join(SCRIPT_DIR, "model")
MODEL_PATH = os.path.join(MODEL_DIR, "gesture_model.pt")
WEIGHTS_PATH = os.path.join(MODEL_DIR, "gesture_weights.json")
WEIGHTS_JS_PATH = os.path.join(MODEL_DIR, "gesture_weights.js")

GESTURE_NAMES = ["chay", "nhay_1", "nhay_2", "lep_xuong", "tam_dung", "tiep_tuc"]
NUM_FEATURES = NUM_TOTAL_FEATURES  # 62
NUM_CLASSES = 6

OWN_REPEAT = 5
OWN_PREFIX = "tu_thu"

VAL_RATIO = 0.15
BATCH_SIZE = 256
NUM_EPOCHS = 45
LEARNING_RATE = 0.0012
LABEL_SMOOTHING = 0.05

# Số mẫu âm tổng hợp cho mỗi kiểu gây nhiễu (3 ngón, 4 ngón, rock...) -> gán lớp 0
SYNTHETIC_NEGATIVES_PER_PATTERN = 1200

FLIP_PROBABILITY = 0.5
MIN_STRETCH = 0.65
MAX_STRETCH = 1.55

torch.manual_seed(42)
random.seed(42)


# ---------------------- MẠNG GESTURENET V2 ----------------------
class GestureNet(nn.Module):
    def __init__(self, input_dim=NUM_FEATURES):
        super().__init__()
        self.layer1 = nn.Linear(input_dim, 160)
        self.layer2 = nn.Linear(160, 80)
        self.output = nn.Linear(80, NUM_CLASSES)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.2)

    def forward(self, x):
        x = self.layer1(x)
        x = self.relu(x)
        x = self.dropout(x)
        x = self.layer2(x)
        x = self.relu(x)
        x = self.dropout(x)
        x = self.output(x)
        return x


# ---------------------- 1. ĐỌC DATA ----------------------
def read_features(path):
    rows = []
    with open(path, "r", newline="") as csv_file:
        reader = csv.reader(csv_file)
        next(reader)
        for row in reader:
            if len(row) < NUM_BASE_FEATURES + 1:
                continue
            label = int(row[0])
            features42 = [float(value) for value in row[1 : NUM_BASE_FEATURES + 1]]
            rows.append((label, features42))
    return rows


def split_rows(rows):
    random.shuffle(rows)
    val_count = int(len(rows) * VAL_RATIO)
    return rows[val_count:], rows[:val_count]


def build_synthetic_negatives(palm_rows, fist_rows):
    """Tạo các mẫu bàn tay 3 ngón, 4 ngón, rock... gán vào lớp 0 (Chạy/Khác)
    để mạng học rõ ranh giới giữa 2 ngón thật và 3/4 ngón."""
    if not palm_rows or not fist_rows:
        return [], []

    patterns = [
        ("index", "middle", "ring"),           # 3 ngón chuẩn (hay nhầm thành 2 ngón nhất!)
        ("thumb", "index", "middle"),          # 3 ngón kiểu cái + trỏ + giữa
        ("middle", "ring", "pinky"),           # 3 ngón kiểu OK / giữa+áp út+út
        ("index", "middle", "pinky"),          # 3 ngón kiểu Spiderman
        ("index", "pinky"),                    # 2 ngón kiểu rock (không phải chữ V!)
        ("ring", "pinky"),                     # 2 ngón sai vị trí
        ("middle",),                           # 1 ngón giữa (không phải ngón trỏ!)
        ("pinky",),                            # 1 ngón út
    ]

    train_neg = []
    val_neg = []
    for fingers in patterns:
        n_total = SYNTHETIC_NEGATIVES_PER_PATTERN
        n_val = int(n_total * VAL_RATIO)
        for k in range(n_total):
            p_row = palm_rows[random.randrange(len(palm_rows))]
            f_row = fist_rows[random.randrange(len(fist_rows))]
            syn42 = synthesize_negative_hand(p_row, f_row, fingers)
            if k < n_val:
                val_neg.append(syn42)
            else:
                train_neg.append(syn42)
    return train_neg, val_neg


def load_data():
    train_x42 = []
    train_y = []
    val_x42 = []
    val_y = []
    counts = [{"hagrid": 0, "tu_thu": 0} for _ in range(NUM_CLASSES)]

    palm_pool = []
    fist_pool = []

    if not os.path.isdir(DATASET_DIR):
        print("  Khong tim thay thu muc dataset")
        return train_x42, train_y, val_x42, val_y

    for file_name in sorted(os.listdir(DATASET_DIR)):
        if not file_name.endswith(".csv"):
            continue
        rows = read_features(os.path.join(DATASET_DIR, file_name))
        is_own = file_name.startswith(OWN_PREFIX)
        repeat = OWN_REPEAT if is_own else 1
        source = "tu_thu" if is_own else "hagrid"

        train_rows, val_rows = split_rows(rows)
        for label, f42 in train_rows:
            if label < 0 or label >= NUM_CLASSES:
                continue
            if file_name == "hagrid_palm.csv":
                palm_pool.append(f42)
            elif file_name == "hagrid_fist.csv":
                fist_pool.append(f42)
            for _ in range(repeat):
                train_x42.append(f42)
                train_y.append(label)
            counts[label][source] += 1

        for label, f42 in val_rows:
            if label < 0 or label >= NUM_CLASSES:
                continue
            val_x42.append(f42)
            val_y.append(label)

        suffix = f" (tu thu, lap x{OWN_REPEAT})" if is_own else ""
        print(f"  {file_name}: {len(rows)} mau{suffix}")

    # Bổ sung mẫu âm gây nhiễu (3 ngón, rock, ngón sai...) vào lớp 0
    syn_train, syn_val = build_synthetic_negatives(palm_pool, fist_pool)
    for f42 in syn_train:
        train_x42.append(f42)
        train_y.append(0)
    for f42 in syn_val:
        val_x42.append(f42)
        val_y.append(0)
    print(f"  [Hard Negatives 3-ngon/nhieu -> lop 0]: {len(syn_train)} train / {len(syn_val)} val")

    print("\nSo mau train moi lop (HaGRID / tu thu, chua tinh lap lai & hard negatives):")
    for i in range(NUM_CLASSES):
        print(f"  {GESTURE_NAMES[i]:>10}: {counts[i]['hagrid']:>6} / {counts[i]['tu_thu']:>5}")

    return train_x42, train_y, val_x42, val_y


# ---------------------- 2. AUGMENTATION & 62 FEATURES ----------------------
def augment_and_expand(batch_x42):
    """Biến đổi ngẫu nhiên (lật ngang + kéo giãn X + nhiễu khớp nhẹ giống YOLO)
    rồi tính 20 đặc trưng hình học -> trả về tensor (B, 62)."""
    batch_x42 = batch_x42.clone()
    batch_size = batch_x42.shape[0]

    stretch = MIN_STRETCH + torch.rand(batch_size) * (MAX_STRETCH - MIN_STRETCH)
    flip = torch.rand(batch_size) < FLIP_PROBABILITY
    sign = torch.ones(batch_size)
    sign[flip] = -1.0

    factor = (stretch * sign).unsqueeze(1)
    batch_x42[:, 0::2] = batch_x42[:, 0::2] * factor

    # Nhiễu tọa độ nhẹ (sigma=0.015) giúp mô hình bền vững với sai số khớp của YOLO
    noise = torch.randn_like(batch_x42) * 0.015
    noise[:, 0:2] = 0.0  # giữ cố định gốc cổ tay (0, 0)
    batch_x42 = batch_x42 + noise

    max_abs = batch_x42.abs().max(dim=1).values.clamp(min=1e-6)
    batch_x42 = batch_x42 / max_abs.unsqueeze(1)

    return expand_batch_to_62(batch_x42)


def expand_batch_to_62(batch_x42):
    """Vector hóa tính 20 đặc trưng hình học trên PyTorch để train siêu nhanh."""
    pts = batch_x42.view(-1, 21, 2)  # (B, 21, 2)
    wrist = pts[:, 0:1, :]           # (B, 1, 2)

    def dist(a, b):
        return torch.linalg.norm(a - b, dim=-1)

    def straightness(a, b, c):
        v1 = a - b
        v2 = c - b
        n1 = torch.linalg.norm(v1, dim=-1).clamp(min=1e-6)
        n2 = torch.linalg.norm(v2, dim=-1).clamp(min=1e-6)
        cos_val = ((v1 * v2).sum(dim=-1) / (n1 * n2)).clamp(-1.0, 1.0)
        return -cos_val

    palm = (
        dist(pts[:, 0], pts[:, 5])
        + dist(pts[:, 0], pts[:, 9])
        + dist(pts[:, 0], pts[:, 13])
        + dist(pts[:, 0], pts[:, 17])
    ) / 4.0
    palm = palm.clamp(min=1e-4)

    finger_tuples = [(1, 2, 3, 4), (5, 6, 7, 8), (9, 10, 11, 12), (13, 14, 15, 16), (17, 18, 19, 20)]
    ratios = []
    pip_s = []
    dip_s = []
    for mcp, pip, dip, tip in finger_tuples:
        d_tip = dist(pts[:, 0], pts[:, tip])
        d_pip = dist(pts[:, 0], pts[:, pip]).clamp(min=1e-4)
        ratios.append((d_tip / d_pip).clamp(max=3.0) / 2.0)
        pip_s.append(straightness(pts[:, mcp], pts[:, pip], pts[:, dip]))
        dip_s.append(straightness(pts[:, pip], pts[:, dip], pts[:, tip]))

    tip_pairs = [(4, 8), (8, 12), (12, 16), (16, 20)]
    tip_dists = [(dist(pts[:, a], pts[:, b]) / palm).clamp(max=3.0) / 2.0 for a, b in tip_pairs]
    thumb_dy = ((pts[:, 4, 1] - pts[:, 2, 1]) / palm).clamp(-2.0, 2.0) / 2.0

    extra = torch.stack(ratios + pip_s + dip_s + tip_dists + [thumb_dy], dim=1)
    return torch.cat([batch_x42, extra], dim=1)


# ---------------------- 3. ĐO ĐỘ CHÍNH XÁC ----------------------
def evaluate(model, features62_tensor, labels_tensor):
    model.eval()
    with torch.no_grad():
        logits = model(features62_tensor)
        predictions = torch.argmax(logits, dim=1)
        correct = (predictions == labels_tensor).sum().item()
    model.train()
    return correct / len(labels_tensor), predictions


def print_confusion_matrix(predictions, labels_tensor):
    matrix = [[0 for _ in range(NUM_CLASSES)] for _ in range(NUM_CLASSES)]
    for k in range(len(labels_tensor)):
        matrix[labels_tensor[k].item()][predictions[k].item()] += 1

    print("\nBang nham lan tren tap val (hang = that, cot = doan):")
    header = "            " + "".join(f"{name:>10}" for name in GESTURE_NAMES)
    print(header)
    for i in range(NUM_CLASSES):
        line = f"{GESTURE_NAMES[i]:>10}  " + "".join(f"{matrix[i][j]:>10}" for j in range(NUM_CLASSES))
        print(line)


# ---------------------- 4. LƯU TRỌNG SỐ CHO WEB & PYTHON ----------------------
def export_weights(model):
    os.makedirs(MODEL_DIR, exist_ok=True)
    weights = model.state_dict()
    output = {
        "version": 2,
        "input_dim": NUM_FEATURES,
        "num_classes": NUM_CLASSES,
    }
    for name in weights:
        output[name] = weights[name].tolist()

    with open(WEIGHTS_PATH, "w") as json_file:
        json.dump(output, json_file)
    print("Da luu trong so vao", WEIGHTS_PATH)

    with open(WEIGHTS_JS_PATH, "w") as js_file:
        js_file.write("window.GESTURE_WEIGHTS = ")
        json.dump(output, js_file)
        js_file.write(";\n")
    print("Da luu trong so cho game vao", WEIGHTS_JS_PATH)


# ---------------------- 5. CHƯƠNG TRÌNH CHÍNH ----------------------
def main():
    print("Doc data:")
    train_x42_list, train_labels, val_x42_list, val_labels = load_data()
    if len(train_labels) == 0:
        print("Chua co data. Chay trich_diem.py de tao file CSV trong thu muc dataset.")
        return

    train_x42 = torch.tensor(train_x42_list, dtype=torch.float32)
    train_y = torch.tensor(train_labels, dtype=torch.long)
    val_x42 = torch.tensor(val_x42_list, dtype=torch.float32)
    val_y = torch.tensor(val_labels, dtype=torch.long)
    val_x62 = expand_batch_to_62(val_x42)

    train_loader = DataLoader(TensorDataset(train_x42, train_y), batch_size=BATCH_SIZE, shuffle=True)

    model = GestureNet(input_dim=NUM_FEATURES)
    loss_function = nn.CrossEntropyLoss(label_smoothing=LABEL_SMOOTHING)
    optimizer = torch.optim.AdamW(model.parameters(), lr=LEARNING_RATE, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=NUM_EPOCHS)

    print(f"\nTrain GestureNet v2 ({NUM_FEATURES} features, {NUM_EPOCHS} epoch):")
    model.train()
    for epoch in range(1, NUM_EPOCHS + 1):
        total_loss = 0.0
        for batch_x42, batch_y in train_loader:
            batch_x62 = augment_and_expand(batch_x42)
            logits = model(batch_x62)
            loss = loss_function(logits, batch_y)
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
        scheduler.step()

        if epoch % 5 == 0 or epoch == 1:
            average_loss = total_loss / len(train_loader)
            val_accuracy, _ = evaluate(model, val_x62, val_y)
            print(f"Epoch {epoch:3d} | loss {average_loss:.4f} | val {val_accuracy * 100:.2f}%")

    val_accuracy, val_predictions = evaluate(model, val_x62, val_y)
    print(f"\nDo chinh xac cuoi cung tren tap val (gom ca 3-ngon/hard negatives): {val_accuracy * 100:.2f}%")
    print_confusion_matrix(val_predictions, val_y)

    os.makedirs(MODEL_DIR, exist_ok=True)
    torch.save(
        {
            "version": 2,
            "input_dim": NUM_FEATURES,
            "state_dict": model.state_dict(),
        },
        MODEL_PATH,
    )
    print("\nDa luu model vao", MODEL_PATH)
    export_weights(model)


if __name__ == "__main__":
    main()
