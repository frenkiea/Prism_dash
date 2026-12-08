# Prism Dash: điều khiển game bằng cử chỉ tay

Đồ án 2, môn Giới thiệu ngành Trí tuệ nhân tạo (CSC00006).

Prism Dash là game chạy trên trình duyệt kiểu Geometry Dash: khối vuông tự chạy, người chơi né chướng ngại bằng cử chỉ **tay phải** trước webcam. AI nhìn 21 điểm trên bàn tay rồi đoán người chơi đang làm cử chỉ nào.

## Cử chỉ điều khiển

| Lớp | Cử chỉ | Hành động trong game |
|---|---|---|
| 0 | Nắm tay, tay thả lỏng, hoặc cử chỉ khác | Chạy bình thường |
| 1 | Giơ 1 ngón trỏ | Nhảy 1 lần |
| 2 | Giơ 2 ngón (chữ V) | Nhảy 2 lần |
| 3 | Xòe cả bàn tay | Lép xuống, chui qua thanh chắn thấp |
| 4 | Ngón cái chỉ xuống, giữ khoảng 1 giây | Tạm dừng |
| 5 | Ngón cái chỉ lên | Chơi tiếp khi đang dừng hoặc đã thua |

Không có webcam vẫn chơi được bằng bàn phím: `Space` nhảy, `↑` nhảy đôi, `↓` lép xuống, `P` tạm dừng, `Enter` chơi tiếp.

## Quy trình

```
Ảnh / Webcam ──> YOLO11n Hand-Pose (ONNX) ──> 21 khớp tay ──> GestureNet v2 (62 đặc trưng) + Kiểm tra giải phẫu 5 ngón ──> Prism Dash
```

1. **YOLO11n Hand-Pose (`model/yolo11n_hand_pose.onnx`)** phát hiện hộp bàn tay và 21 điểm khớp tay ở ~30 FPS trên CPU qua ONNX Runtime (thay thế hoàn toàn MediaPipe).
2. **GestureNet v2 (`train.py`)** nhận **62 đặc trưng** (42 tọa độ chuẩn hóa + 20 đặc trưng hình học tỉ lệ duỗi & độ thẳng khớp ngón), được huấn luyện với **Label Smoothing** và các mẫu âm gây nhiễu (3 ngón, 4 ngón, rock → lớp 0).
3. **Bộ kiểm tra giải phẫu 5 ngón tay (`gesture_validator.py` & `gesture_brain.js`)** kết hợp lọc margin xác suất và debounce 2 khung hình, chặn triệt để các lỗi như giơ 3 ngón nhận nhầm thành 2 ngón.

## Chạy nhanh

```bash
python yolo_server.py
```

Mở trình duyệt tại `http://localhost:8000/`. `yolo_server.py` đọc webcam trực tiếp qua OpenCV DirectShow (tránh lỗi `NotReadableError` trên Windows Edge), chạy YOLO11n Hand-Pose và stream thời gian thực sang giao diện game **Dark Prism Aurora**. Khi triển khai dạng web tĩnh (như GitHub Pages), `gesture_brain.js` tự động fallback sang chạy **YOLO11n ONNX** trên trình duyệt bằng `onnxruntime-web`.

Hình webcam chỉ được xử lý trên máy người chơi, không gửi đi đâu.

## Cấu trúc repo

```
trich_diem.py          (1) MediaPipe: ảnh vào, file CSV ra
model/                 (2) model đã train
    gesture_weights.js       trọng số cho trang web
    gesture_model.pt         cùng model ở dạng PyTorch
dataset/               (3) dữ liệu train dạng CSV
    hagrid_*.csv             điểm bàn tay trích từ ảnh HaGRID
train.py               (4) train mạng GestureNet
inference.py           2 hàm: ảnh -> tọa độ khớp tay, tọa độ -> cử chỉ
vi_du.html             (5) ví dụ nhỏ nhất để làm giao diện mới
index.html             (6) game Prism Dash
gesture_brain.js       bộ não dùng chung cho (5) và (6)
HUONG_DAN_BO_NAO.txt   mô tả chi tiết các hàm của gesture_brain.js
requirements.txt       thư viện Python cần cài
```

### (1) `trich_diem.py`: biến ảnh thành CSV

Với mỗi ảnh, script chạy MediaPipe tìm bàn tay, đổi 21 điểm thành 42 con số và ghi thành một dòng CSV:

```
label,f0,f1,...,f41
3,0.0,0.0,0.3599,-0.0869,...
```

`label` là số thứ tự lớp (0–5), `f0` đến `f41` là 42 con số. Nếu ảnh có 2 bàn tay, script lấy tay giơ cao hơn. Ảnh chụp dọc bằng điện thoại được tự xoay về đúng chiều. Ảnh không tìm thấy tay bị bỏ qua và được in tên ra.

Có 2 cách dùng:

**Cách 1: cả thư mục là một lớp.** Dùng cho ảnh HaGRID.
```bash
python trich_diem.py hagrid_images/one dataset/hagrid_one.csv --lop 1
```
- `hagrid_images/one`: thư mục chứa ảnh.
- `dataset/hagrid_one.csv`: file CSV sẽ tạo ra.
- `--lop 1`: mọi ảnh trong thư mục là lớp 1.
- Thêm `--toi-da 7000` nếu chỉ muốn lấy tối đa 7.000 bàn tay. Ảnh sẽ được xáo trộn trước khi lấy.

**Cách 2: thư mục có 6 thư mục con, tên bắt đầu bằng số lớp.** Dùng cho ảnh nhóm tự chụp.
```
anh_tu_thu/Phuc/
    0_chay/   1_nhay_1_ngon/   2_nhay_2_ngon/   3_lep_xuong/   4_tam_dung/   5_tiep_tuc/
```
```bash
python trich_diem.py anh_tu_thu/Phuc dataset/tu_thu_Phuc.csv
```
Lớp của mỗi ảnh lấy theo chữ số đầu tên thư mục con, ví dụ `3_lep_xuong` là lớp 3. Hãy đặt tên file kết quả **bắt đầu bằng `tu_thu`**, để `train.py` biết đây là dữ liệu tự thu.

Lần chạy đầu tiên, script tự tải mô hình bàn tay của MediaPipe (`hand_landmarker.task`, khoảng 7,5 MB).

### (2) `model/`: model đã train

- `gesture_weights.js`: trọng số viết dưới dạng JavaScript, để mở trang bằng cách bấm đúp vẫn nạp được. Game và trang ví dụ đọc file này.
- `gesture_model.pt`: cùng model ở dạng PyTorch, để dùng lại trong Python.

`train.py` tạo lại cả 2 file mỗi lần train.

### (3) `dataset/`: dữ liệu train

Các file `hagrid_*.csv` là điểm bàn tay trích từ ảnh HaGRID bằng `trich_diem.py`:

| File | Lớp | Số mẫu |
|---|---|---|
| `hagrid_no_gesture.csv`, `hagrid_fist.csv` | 0 chạy bình thường | 7.000 + 6.319 |
| `hagrid_one.csv` | 1 nhảy 1 lần | 6.694 |
| `hagrid_peace.csv` | 2 nhảy 2 lần | 6.327 |
| `hagrid_palm.csv` | 3 lép xuống | 6.877 |
| `hagrid_dislike.csv` | 4 tạm dừng | 6.444 |
| `hagrid_like.csv` | 5 chơi tiếp | 6.380 |

`no_gesture` chỉ lấy 7.000 mẫu, để lớp 0 không lấn át các lớp khác. Dữ liệu nhóm tự chụp được thêm vào thư mục này dưới tên `tu_thu_<tên>.csv`.

### (4) `train.py`: train model

```bash
python train.py
```

Script làm lần lượt:
1. Đọc mọi file `.csv` trong `dataset/`.
2. Mỗi file giữ lại 15% làm tập kiểm tra (val). Mạng không được học phần này.
3. File tự thu (tên bắt đầu bằng `tu_thu`) có ít mẫu hơn HaGRID rất nhiều, nên mỗi mẫu được lặp lại 5 lần khi train. Nhờ vậy model chú ý tới tay và webcam thật của người chơi.
4. Train 40 vòng (epoch) bằng hàm mất mát Cross-Entropy và thuật toán tối ưu Adam. Lúc train, mỗi mẫu được lật ngang ngẫu nhiên và kéo giãn chiều ngang 0,6 đến 1,6 lần, để model không phụ thuộc tay trái hay tay phải và tỉ lệ khung hình của camera.
5. In độ chính xác trên tập val và **bảng nhầm lẫn 6×6**. Hàng là lớp thật, cột là lớp AI đoán, nhìn vào biết cử chỉ nào hay bị nhầm với cử chỉ nào.
6. Lưu model mới vào `model/`.

Máy không có GPU cũng chạy được, khoảng 1 phút. Với dữ liệu HaGRID có sẵn, độ chính xác trên tập val khoảng 98,9%. Train xong, mở lại `index.html` là game dùng model mới.

Các thông số có thể chỉnh nằm ở đầu `train.py`: `NUM_EPOCHS`, `LEARNING_RATE`, `BATCH_SIZE`, `VAL_RATIO`, `OWN_REPEAT`.

### `inference.py`: dùng model đã train trong Python

File gồm 2 hàm, tách riêng bước MediaPipe và bước model, để có thể dùng riêng từng bước:

| Hàm | Đầu vào | Đầu ra |
|---|---|---|
| `get_landmarks(duong_dan_anh)` | Đường dẫn một ảnh (`.jpg`, `.png`, `.webp`…) | Danh sách 21 cặp `[x, y]` là tọa độ các khớp bàn tay, hoặc `None` nếu không thấy tay |
| `predict(toa_do)` | Danh sách 21 cặp `[x, y]` | Một dict gồm `lop`, `cu_chi`, `do_tin_cay`, `xac_suat` |

**`get_landmarks`** chạy MediaPipe Hand Landmarker trên ảnh. Tọa độ tính theo tỉ lệ từ 0 đến 1, gốc ở góc trên bên trái ảnh. Khớp số 0 là cổ tay, các khớp 4, 8, 12, 16, 20 là đầu ngón cái, trỏ, giữa, áp út, út. Ảnh có 2 bàn tay thì lấy tay giơ cao hơn. Ảnh chụp dọc bằng điện thoại được tự xoay về đúng chiều.

**`predict`** đổi 21 khớp thành 42 con số theo đúng cách đã dùng khi train (lấy cổ tay làm gốc, rồi chia cho giá trị lớn nhất), nạp model `model/gesture_model.pt`, rồi trả về:
- `lop`: số thứ tự lớp AI chọn, từ 0 đến 5.
- `cu_chi`: tên cử chỉ.
- `do_tin_cay`: xác suất của lớp được chọn, từ 0 đến 1.
- `xac_suat`: xác suất của cả 6 lớp.

Ví dụ:

```python
from inference import get_landmarks, predict

landmarks = get_landmarks("like.jpg")       # ảnh -> 21 khớp tay
if landmarks is None:
    print("Không thấy bàn tay")
else:
    result = predict(landmarks)             # 21 khớp tay -> cử chỉ
    print(result)
```

Kết quả với một ảnh giơ ngón cái lên:

```
{'lop': 5, 'cu_chi': 'Tiếp tục (ngón cái lên)', 'do_tin_cay': 0.9987,
 'xac_suat': [0.001, 0.0001, 0.0001, 0.0, 0.0001, 0.9987]}
```

Chạy thử nhanh trên một ảnh, in ra tọa độ 21 khớp và cử chỉ AI đoán:

```bash
python inference.py like.jpg
```

Lưu ý:
- Cần có `model/gesture_model.pt`. Train lại bằng `train.py` thì `predict` tự dùng model mới.
- Lần chạy đầu, script tự tải mô hình bàn tay của MediaPipe (`hand_landmarker.task`, khoảng 7,5 MB).
- Bộ tìm bàn tay và model chỉ nạp ở lần gọi đầu, các lần gọi sau dùng lại nên nhanh hơn.
- Đường dẫn ảnh dạng tương đối (như `like.jpg`) được tính từ thư mục mà terminal đang đứng.

### (5) `vi_du.html`: làm giao diện mới

Trang nhỏ nhất cho thấy cách dùng bộ não. Bấm đúp để chạy thử. Muốn làm giao diện khác, chỉ cần nạp 2 file theo đúng thứ tự:

```html
<script src="model/gesture_weights.js"></script>
<script src="gesture_brain.js"></script>
<script>
    GestureBrain.start({ onUpdate: function (state) {
        console.log(state.actionName, state.confidence);
    } });
</script>
```

- Nạp trọng số **trước**, bộ não sau.
- `GestureBrain.start()` phải được gọi khi người dùng bấm nút, vì trình duyệt yêu cầu vậy mới cho mở camera.
- `state.action` là mã hành động đã lọc nhiễu, từ 0 đến 5.

Chi tiết các hàm xem trong `HUONG_DAN_BO_NAO.txt`.

### (6) `index.html`: game

Bấm đúp `index.html`, bấm **Bật webcam và chơi** rồi cho phép dùng camera. Máy cần có Internet để tải MediaPipe lần đầu.

**Đưa lên web bằng GitHub Pages:**
1. Vào repo trên GitHub, chọn **Settings > Pages**.
2. Ở **Source**, chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, rồi bấm **Save**.
3. Sau khoảng 1 phút, game có ở `https://<tên-tài-khoản>.github.io/<tên-repo>/`. Trang dùng https nên điện thoại cũng bật được camera.

## Cài đặt

```bash
python -m venv .venv
```
Tạo môi trường ảo tên `.venv`, để thư viện cài cho đồ án không lẫn với máy.

```bash
.venv\Scripts\activate
```
Bật môi trường ảo trên Windows. Trên macOS hoặc Linux thì dùng `source .venv/bin/activate`.

```bash
pip install -r requirements.txt
```
Cài các thư viện cần dùng: `mediapipe`, `pillow` và `numpy` cho `trich_diem.py`, `torch` cho `train.py`.

Chỉ chơi game hoặc làm giao diện thì không cần cài gì, chỉ cần trình duyệt.

## Nguồn dữ liệu và thư viện

- **HaGRID** (HAnd Gesture Recognition Image Dataset): A. Kapitanov, K. Kvanchiani và cộng sự, https://github.com/hukenovs/hagrid. Thư mục `dataset/` chỉ chứa tọa độ bàn tay do MediaPipe trích từ ảnh HaGRID, không chứa ảnh gốc. Dữ liệu dùng cho mục đích học tập, theo giấy phép của HaGRID.
- **MediaPipe Hand Landmarker** của Google: https://developers.google.com/mediapipe
- **PyTorch**: https://pytorch.org

## Thành viên nhóm

- Nguyễn Duy Phúc (nhóm trưởng)
- ...
