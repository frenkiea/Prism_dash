# =====================================================================
# train.py  -  Train mạng GestureNet nhận diện 6 cử chỉ điều khiển game
#
# Đọc MỌI file .csv trong thư mục dataset/ (do trich_diem.py tạo ra).
# Mỗi dòng: label (0-5), rồi 42 con số của một bàn tay.
#   File tên bắt đầu bằng "tu_thu" (dữ liệu nhóm tự chụp) được lặp lại OWN_REPEAT lần khi train,
#   vì dữ liệu tự thu ít hơn HaGRID rất nhiều.
#
# 6 lớp:
#   0 chạy bình thường  (nắm tay, tay thả lỏng, cử chỉ khác)
#   1 nhảy 1 lần        (giơ 1 ngón trỏ)
#   2 nhảy 2 lần        (giơ 2 ngón)
#   3 lép xuống         (xòe cả bàn tay)
#   4 tạm dừng          (ngón cái chỉ xuống)
#   5 chơi / tiếp tục   (ngón cái chỉ lên)
#
# Kết quả lưu vào thư mục model/:
#   gesture_model.pt       model PyTorch
#   gesture_weights.json   trọng số dạng JSON
#   gesture_weights.js     cùng trọng số đó, cho game nạp (bấm đúp mở game là chơi được)
#
# Chạy:  python train.py
# =====================================================================

import csv          # đọc file CSV
import json         # ghi trọng số ra JSON
import os           # ghép đường dẫn, liệt kê file
import random       # xáo trộn khi chia train / val
import torch        # PyTorch
from torch import nn                        # các lớp và hàm loss dựng sẵn
from torch.utils.data import TensorDataset  # gói đầu vào + đáp án thành bộ dữ liệu
from torch.utils.data import DataLoader     # chia thành từng lô nhỏ (batch)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, "dataset")
MODEL_DIR = os.path.join(SCRIPT_DIR, "model")
MODEL_PATH = os.path.join(MODEL_DIR, "gesture_model.pt")
WEIGHTS_PATH = os.path.join(MODEL_DIR, "gesture_weights.json")
WEIGHTS_JS_PATH = os.path.join(MODEL_DIR, "gesture_weights.js")

GESTURE_NAMES = ["chay", "nhay_1", "nhay_2", "lep_xuong", "tam_dung", "tiep_tuc"]
NUM_FEATURES = 42
NUM_CLASSES = 6

# Dữ liệu tự thu ít hơn HaGRID rất nhiều, nên khi train lặp lại mỗi mẫu tự thu 5 lần
# để model chú ý tới tay và webcam của chính nhóm.
OWN_REPEAT = 5
OWN_PREFIX = "tu_thu"     # file dataset tên bắt đầu bằng chữ này là dữ liệu tự thu

VAL_RATIO = 0.15        # 15% mỗi lớp để kiểm tra, mạng không được học phần này
BATCH_SIZE = 256
NUM_EPOCHS = 40         # 1 epoch = xem hết data train 1 lượt
LEARNING_RATE = 0.001

# Data augmentation (làm đa dạng dữ liệu lúc train)
FLIP_PROBABILITY = 0.5  # 50% mẫu bị lật ngang -> học được cả tay trái lẫn tay phải
MIN_STRETCH = 0.6       # kéo giãn chiều ngang ngẫu nhiên 0.6 - 1.6 lần
MAX_STRETCH = 1.6       # -> không phụ thuộc tỉ lệ khung hình của ảnh / webcam

torch.manual_seed(42)
random.seed(42)


# ---------------------- MẠNG ----------------------
class GestureNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.layer1 = nn.Linear(NUM_FEATURES, 128)  # 42 số -> 128 số
        self.layer2 = nn.Linear(128, 64)            # 128 số -> 64 số
        self.output = nn.Linear(64, NUM_CLASSES)    # 64 số -> 6 điểm số
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.2)              # lúc train tắt ngẫu nhiên 20% -> không học thuộc lòng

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
    # Đọc 1 file CSV, trả về danh sách (nhãn trong file, 42 số)
    rows = []
    with open(path, "r", newline="") as csv_file:
        reader = csv.reader(csv_file)
        next(reader)                        # bỏ dòng tiêu đề
        for row in reader:
            if len(row) < NUM_FEATURES + 1:
                continue                    # dòng lỗi -> bỏ qua
            label = int(row[0])
            features = []
            for value in row[1:NUM_FEATURES + 1]:
                features.append(float(value))
            rows.append((label, features))
    return rows


def split_rows(rows):
    # Xáo trộn rồi chia 85% train, 15% val
    random.shuffle(rows)
    val_count = int(len(rows) * VAL_RATIO)
    val_rows = rows[:val_count]
    train_rows = rows[val_count:]
    return train_rows, val_rows


def load_data():
    train_x = []
    train_y = []
    val_x = []
    val_y = []
    counts = []                             # đếm số mẫu train của từng lớp để in ra
    for i in range(NUM_CLASSES):
        counts.append({"hagrid": 0, "tu_thu": 0})

    if not os.path.isdir(DATASET_DIR):
        print("  Khong tim thay thu muc dataset")
        return train_x, train_y, val_x, val_y

    for file_name in sorted(os.listdir(DATASET_DIR)):
        if not file_name.endswith(".csv"):
            continue
        rows = read_features(os.path.join(DATASET_DIR, file_name))
        is_own = file_name.startswith(OWN_PREFIX)
        repeat = 1
        source = "hagrid"
        if is_own:
            repeat = OWN_REPEAT             # lặp lại để dữ liệu tự thu có trọng lượng hơn
            source = "tu_thu"

        train_rows, val_rows = split_rows(rows)     # mỗi file giữ 15% làm tập val
        for row in train_rows:
            label = row[0]
            if label < 0 or label >= NUM_CLASSES:
                continue                    # nhãn sai -> bỏ qua
            for k in range(repeat):
                train_x.append(row[1])
                train_y.append(label)
            counts[label][source] = counts[label][source] + 1
        for row in val_rows:
            label = row[0]
            if label < 0 or label >= NUM_CLASSES:
                continue
            val_x.append(row[1])
            val_y.append(label)
        if is_own:
            print(f"  {file_name}: {len(rows)} mau (tu thu, lap x{OWN_REPEAT})")
        else:
            print(f"  {file_name}: {len(rows)} mau")

    print("\nSo mau train moi lop (HaGRID / tu thu, chua tinh lap lai):")
    for i in range(NUM_CLASSES):
        print(f"  {GESTURE_NAMES[i]:>10}: {counts[i]['hagrid']:>6} / {counts[i]['tu_thu']:>5}")
    return train_x, train_y, val_x, val_y


# ---------------------- 2. DATA AUGMENTATION ----------------------
def augment(batch_x):
    batch_x = batch_x.clone()       # sao chép để không sửa vào data gốc
    batch_size = batch_x.shape[0]

    stretch = MIN_STRETCH + torch.rand(batch_size) * (MAX_STRETCH - MIN_STRETCH)

    flip = torch.rand(batch_size) < FLIP_PROBABILITY    # lật ngang = đổi dấu toạ độ x
    sign = torch.ones(batch_size)
    sign[flip] = -1

    factor = stretch * sign
    factor = factor.unsqueeze(1)                        # (số mẫu,) -> (số mẫu, 1)
    batch_x[:, 0::2] = batch_x[:, 0::2] * factor        # cột chẵn là toạ độ x

    max_abs = batch_x.abs().max(dim=1).values           # chuẩn hoá lại về -1..1
    max_abs = max_abs.clamp(min=1e-6)
    batch_x = batch_x / max_abs.unsqueeze(1)
    return batch_x


# ---------------------- 3. ĐO ĐỘ CHÍNH XÁC ----------------------
def evaluate(model, features_tensor, labels_tensor):
    model.eval()                    # tắt dropout khi đánh giá
    with torch.no_grad():
        logits = model(features_tensor)
        predictions = torch.argmax(logits, dim=1)
        correct = (predictions == labels_tensor).sum().item()
    model.train()
    return correct / len(labels_tensor), predictions


def print_confusion_matrix(predictions, labels_tensor):
    # Hàng = đáp án thật, cột = mạng đoán. Đường chéo là đoán đúng.
    matrix = []
    for i in range(NUM_CLASSES):
        row = []
        for j in range(NUM_CLASSES):
            row.append(0)
        matrix.append(row)

    for k in range(len(labels_tensor)):
        true_label = labels_tensor[k].item()
        predicted_label = predictions[k].item()
        matrix[true_label][predicted_label] = matrix[true_label][predicted_label] + 1

    print("\nBang nham lan tren tap val (hang = that, cot = doan):")
    header = "            "
    for name in GESTURE_NAMES:
        header = header + f"{name:>10}"
    print(header)
    for i in range(NUM_CLASSES):
        line = f"{GESTURE_NAMES[i]:>10}  "
        for j in range(NUM_CLASSES):
            line = line + f"{matrix[i][j]:>10}"
        print(line)


# ---------------------- 4. LƯU TRỌNG SỐ CHO WEB ----------------------
def export_weights(model):
    os.makedirs(MODEL_DIR, exist_ok=True)
    weights = model.state_dict()        # dict: tên lớp -> bảng số
    output = {}
    for name in weights:
        output[name] = weights[name].tolist()   # tensor -> danh sách (JSON chỉ hiểu danh sách)
    with open(WEIGHTS_PATH, "w") as json_file:
        json.dump(output, json_file)
    print("Da luu trong so vao", WEIGHTS_PATH)

    # File .js: một dòng gán toàn bộ trọng số vào biến window.GESTURE_WEIGHTS.
    # Trình duyệt cho nạp file .js qua <script src> kể cả khi mở trang bằng bấm đúp.
    with open(WEIGHTS_JS_PATH, "w") as js_file:
        js_file.write("window.GESTURE_WEIGHTS = ")
        json.dump(output, js_file)
        js_file.write(";\n")
    print("Da luu trong so cho game vao", WEIGHTS_JS_PATH)


# ---------------------- 5. CHƯƠNG TRÌNH CHÍNH ----------------------
def main():
    print("Doc data:")
    train_features, train_labels, val_features, val_labels = load_data()
    if len(train_labels) == 0:
        print("Chua co data. Chay trich_diem.py de tao file CSV trong thu muc dataset.")
        return

    train_x = torch.tensor(train_features, dtype=torch.float32)
    train_y = torch.tensor(train_labels, dtype=torch.long)
    val_x = torch.tensor(val_features, dtype=torch.float32)
    val_y = torch.tensor(val_labels, dtype=torch.long)

    train_loader = DataLoader(TensorDataset(train_x, train_y), batch_size=BATCH_SIZE, shuffle=True)

    model = GestureNet()
    loss_function = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=LEARNING_RATE)

    print(f"\nTrain {NUM_EPOCHS} epoch:")
    model.train()
    for epoch in range(1, NUM_EPOCHS + 1):
        total_loss = 0
        for batch_x, batch_y in train_loader:
            batch_x = augment(batch_x)              # 0. biến đổi ngẫu nhiên lô data (CHỈ lúc train)
            logits = model(batch_x)                 # 1. mạng dự đoán
            loss = loss_function(logits, batch_y)   # 2. tính độ sai
            optimizer.zero_grad()                   # 3. xoá đạo hàm cũ
            loss.backward()                         # 4. tính đạo hàm
            optimizer.step()                        # 5. sửa trọng số
            total_loss = total_loss + loss.item()

        if epoch % 5 == 0:
            average_loss = total_loss / len(train_loader)
            val_accuracy, _ = evaluate(model, val_x, val_y)
            print(f"Epoch {epoch:3d} | loss {average_loss:.4f} | val {val_accuracy * 100:.1f}%")

    val_accuracy, val_predictions = evaluate(model, val_x, val_y)
    print(f"\nDo chinh xac cuoi cung tren tap val: {val_accuracy * 100:.2f}%")
    print_confusion_matrix(val_predictions, val_y)

    os.makedirs(MODEL_DIR, exist_ok=True)
    torch.save(model.state_dict(), MODEL_PATH)
    print("\nDa luu model vao", MODEL_PATH)
    export_weights(model)


if __name__ == "__main__":
    main()
