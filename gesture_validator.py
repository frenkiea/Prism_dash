# =====================================================================
# gesture_validator.py  -  Trích xuất đặc trưng nâng cao (62 số) &
#                          Bộ kiểm tra giải phẫu 5 ngón tay
#
# Mục tiêu:
#   1. Tạo vector 62 đặc trưng (42 tọa độ chuẩn hóa + 20 đặc trưng hình học
#      tỉ lệ duỗi & độ thẳng khớp ngón) giúp GestureNet phân biệt rõ
#      1 ngón / 2 ngón / 3 ngón / 4 ngón / 5 ngón / ngón cái lên-xuống.
#   2. Kiểm chứng giải phẫu 5 ngón tay trực tiếp từ 21 điểm khớp:
#      - Chặn tuyệt đối lỗi giơ 3 ngón hoặc 4 ngón nhận nhầm thành 2 ngón.
#      - Chặn lỗi giơ 2-3 ngón nhận nhầm thành 1 ngón.
#      - Chặn lỗi giơ 3 ngón nhận nhầm thành xòe tay (5 ngón).
#      - Chặn nhầm hướng ngón cái lên / xuống.
#   3. Sinh dữ liệu âm (Hard Negatives: 3 ngón, 4 ngón, ngón cong lửng)
#      cho lớp 0 (Chạy / Khác) khi train để loại bỏ Softmax tự tin ảo.
# =====================================================================

import math

WRIST = 0
NUM_BASE_FEATURES = 42
NUM_EXTRA_FEATURES = 20
NUM_TOTAL_FEATURES = NUM_BASE_FEATURES + NUM_EXTRA_FEATURES  # 62

# Các bộ khớp (MCP, PIP, DIP, TIP) của 5 ngón tay theo chuẩn 21 keypoints
FINGER_JOINTS = {
    "thumb": (1, 2, 3, 4),
    "index": (5, 6, 7, 8),
    "middle": (9, 10, 11, 12),
    "ring": (13, 14, 15, 16),
    "pinky": (17, 18, 19, 20),
}
FINGER_ORDER = ("thumb", "index", "middle", "ring", "pinky")
MAIN_FINGERS = ("index", "middle", "ring", "pinky")

ACTION_RUN = 0
ACTION_JUMP = 1
ACTION_DOUBLE_JUMP = 2
ACTION_DUCK = 3
ACTION_PAUSE = 4
ACTION_RESUME = 5


def _dist(a, b):
    dx = a[0] - b[0]
    dy = a[1] - b[1]
    return math.hypot(dx, dy)


def _straightness(a, b, c):
    """Độ thẳng tại khớp b giữa đoạn (a->b) và (b->c).
    Trả về trong [-1, 1]: +1.0 = thẳng hoàn toàn (180 độ), 0.0 = vuông góc, -1.0 = gập sát."""
    v1x = a[0] - b[0]
    v1y = a[1] - b[1]
    v2x = c[0] - b[0]
    v2y = c[1] - b[1]
    n1 = math.hypot(v1x, v1y)
    n2 = math.hypot(v2x, v2y)
    if n1 < 1e-6 or n2 < 1e-6:
        return 0.0
    cos_val = (v1x * v2x + v1y * v2y) / (n1 * n2)
    cos_val = max(-1.0, min(1.0, cos_val))
    return -cos_val


def normalize_landmarks(landmarks):
    """Đổi 21 điểm [(x, y), ...] thành 21 điểm đã chuẩn hóa gốc cổ tay & tỉ lệ [-1, 1]."""
    wrist_x = landmarks[WRIST][0]
    wrist_y = landmarks[WRIST][1]
    rel = []
    max_val = 0.0
    for pt in landmarks:
        rx = float(pt[0]) - float(wrist_x)
        ry = float(pt[1]) - float(wrist_y)
        rel.append((rx, ry))
        if abs(rx) > max_val:
            max_val = abs(rx)
        if abs(ry) > max_val:
            max_val = abs(ry)
    if max_val < 1e-6:
        max_val = 1.0
    return [(rx / max_val, ry / max_val) for rx, ry in rel]


def features42_to_points(features42):
    """Đổi danh sách 42 số (f0..f41) thành danh sách 21 cặp (x, y)."""
    return [(float(features42[2 * i]), float(features42[2 * i + 1])) for i in range(21)]


def points_to_features42(points):
    """Đổi danh sách 21 cặp (x, y) đã chuẩn hóa thành 42 số."""
    out = []
    for x, y in points:
        out.append(x)
        out.append(y)
    return out


def compute_extra_features(points):
    """Tính 20 đặc trưng hình học bất biến từ 21 điểm (x, y):
      [0..4]  : tỉ lệ dist(wrist, tip) / dist(wrist, pip) của 5 ngón (clip về [0, 3] / 2)
      [5..9]  : độ thẳng khớp PIP (hoặc MCP/IP với ngón cái) của 5 ngón [-1, 1]
      [10..14]: độ thẳng khớp DIP (hoặc IP với ngón cái) của 5 ngón [-1, 1]
      [15..18]: khoảng cách chuẩn hóa giữa các đầu ngón liền kề (4-8, 8-12, 12-16, 16-20)
      [19]    : độ lệch trục Y chuẩn hóa của đầu ngón cái so với gốc ngón cái (âm=lên, dương=xuống)
    """
    wrist = points[WRIST]
    palm = (
        _dist(wrist, points[5])
        + _dist(wrist, points[9])
        + _dist(wrist, points[13])
        + _dist(wrist, points[17])
    ) / 4.0
    palm = max(palm, 1e-4)

    ratios = []
    pip_straight = []
    dip_straight = []
    for name in FINGER_ORDER:
        mcp, pip, dip, tip = FINGER_JOINTS[name]
        d_tip = _dist(wrist, points[tip])
        d_pip = max(_dist(wrist, points[pip]), 1e-4)
        ratio = min(3.0, d_tip / d_pip) / 2.0  # chuẩn hóa về ~[0.25, 1.5]
        ratios.append(ratio)
        pip_straight.append(_straightness(points[mcp], points[pip], points[dip]))
        dip_straight.append(_straightness(points[pip], points[dip], points[tip]))

    tip_pairs = ((4, 8), (8, 12), (12, 16), (16, 20))
    tip_dists = [min(3.0, _dist(points[a], points[b]) / palm) / 2.0 for a, b in tip_pairs]

    thumb_dy = max(-2.0, min(2.0, (points[4][1] - points[2][1]) / palm)) / 2.0
    return ratios + pip_straight + dip_straight + tip_dists + [thumb_dy]


def landmarks_to_features62(landmarks):
    """21 điểm [(x, y), ...] -> 62 đặc trưng (42 tọa độ chuẩn hóa + 20 đặc trưng hình học)."""
    norm_pts = normalize_landmarks(landmarks)
    return points_to_features42(norm_pts) + compute_extra_features(norm_pts)


def features42_to_features62(features42):
    """42 tọa độ chuẩn hóa từ CSV -> 62 đặc trưng."""
    pts = features42_to_points(features42)
    return list(features42) + compute_extra_features(pts)


def analyze_fingers(landmarks):
    """Phân tích giải phẫu 5 ngón tay từ 21 điểm (tọa độ gốc hoặc đã chuẩn hóa).

    Trả về dict:
      extended: dict 5 ngón -> bool (duỗi rõ)
      curled:   dict 5 ngón -> bool (gập rõ)
      states:   list 5 trạng thái [thumb, index, middle, ring, pinky]: 1=duỗi, 0=gập, -1=lửng
      main_extended_count: số ngón chính (trỏ, giữa, áp út, út) đang duỗi rõ
      main_curled_count:   số ngón chính đang gập rõ
      thumb_dy:            (thumb_tip.y - thumb_mcp.y) / palm (âm=lên, dương=xuống)
    """
    pts = normalize_landmarks(landmarks)
    wrist = pts[WRIST]
    palm = (
        _dist(wrist, pts[5])
        + _dist(wrist, pts[9])
        + _dist(wrist, pts[13])
        + _dist(wrist, pts[17])
    ) / 4.0
    palm = max(palm, 1e-4)

    extended = {}
    curled = {}
    metrics = {}

    # 4 ngón chính: trỏ, giữa, áp út, út
    for name in MAIN_FINGERS:
        mcp, pip, dip, tip = FINGER_JOINTS[name]
        d_wrist_tip = _dist(wrist, pts[tip])
        d_wrist_pip = max(_dist(wrist, pts[pip]), 1e-4)
        d_wrist_mcp = max(_dist(wrist, pts[mcp]), 1e-4)
        tip_pip_ratio = d_wrist_tip / d_wrist_pip
        tip_mcp_ratio = d_wrist_tip / d_wrist_mcp
        s_pip = _straightness(pts[mcp], pts[pip], pts[dip])
        s_dip = _straightness(pts[pip], pts[dip], pts[tip])

        is_ext = (
            (tip_pip_ratio > 1.10 and s_pip > 0.35 and s_dip > 0.15)
            or (tip_pip_ratio > 1.22 and s_pip > 0.10)
            or (tip_mcp_ratio > 1.55 and s_pip > 0.40)
        )
        is_curl = (
            (tip_pip_ratio < 1.02)
            or (tip_mcp_ratio < 1.25 and s_pip < 0.25)
            or (s_pip < 0.05 and tip_pip_ratio < 1.14)
        )
        # Nếu cùng thỏa cả 2 biên (hiếm), ưu tiên tỷ lệ tip/pip
        if is_ext and is_curl:
            is_ext = tip_pip_ratio >= 1.08
            is_curl = not is_ext

        extended[name] = is_ext
        curled[name] = is_curl
        metrics[name] = (tip_pip_ratio, s_pip, s_dip)

    # Ngón cái (1-2-3-4)
    s_thumb_ip = _straightness(pts[2], pts[3], pts[4])
    s_thumb_mcp = _straightness(pts[1], pts[2], pts[3])
    thumb_pinky_ratio = _dist(pts[4], pts[17]) / max(_dist(pts[2], pts[17]), 1e-4)
    thumb_index_dist = _dist(pts[4], pts[5]) / palm
    thumb_dy = (pts[4][1] - pts[2][1]) / palm

    thumb_ext = (
        (thumb_pinky_ratio > 1.12 and s_thumb_ip > 0.25)
        or (thumb_index_dist > 0.62 and s_thumb_ip > 0.20)
        or (abs(thumb_dy) > 0.55 and s_thumb_ip > 0.25 and s_thumb_mcp > 0.20)
    )
    thumb_curl = not thumb_ext and thumb_pinky_ratio < 1.05 and thumb_index_dist < 0.55
    extended["thumb"] = thumb_ext
    curled["thumb"] = thumb_curl

    states = []
    for name in FINGER_ORDER:
        if extended[name]:
            states.append(1)
        elif curled[name]:
            states.append(0)
        else:
            states.append(-1)

    main_ext_count = sum(1 for n in MAIN_FINGERS if extended[n])
    main_curl_count = sum(1 for n in MAIN_FINGERS if curled[n])
    return {
        "extended": extended,
        "curled": curled,
        "states": states,
        "main_extended_count": main_ext_count,
        "main_curled_count": main_curl_count,
        "thumb_dy": thumb_dy,
        "metrics": metrics,
    }


def validate_gesture_with_geometry(
    predicted_class,
    probabilities,
    landmarks,
    confidence_threshold=0.80,
    margin_threshold=0.20,
):
    """Kiểm chứng dự đoán của mạng bằng giải phẫu 5 ngón tay + biên độ xác suất.

    Trả về tuple: (accepted_action, reject_reason, finger_info)
      - accepted_action: mã hành động 0..5 sau khi kiểm chứng
      - reject_reason:   "" nếu hợp lệ hoặc lớp 0; chuỗi lý do tiếng Việt nếu bị chặn về 0
      - finger_info:     kết quả analyze_fingers(landmarks)
    """
    finger_info = analyze_fingers(landmarks)
    ext = finger_info["extended"]
    curl = finger_info["curled"]
    main_ext = finger_info["main_extended_count"]
    main_curl = finger_info["main_curled_count"]
    thumb_dy = finger_info["thumb_dy"]

    if predicted_class == ACTION_RUN:
        return ACTION_RUN, "", finger_info

    # 1. Kiểm tra độ tự tin và biên độ top1 - top2
    sorted_probs = sorted(probabilities, reverse=True)
    top1 = sorted_probs[0] if len(sorted_probs) > 0 else 0.0
    top2 = sorted_probs[1] if len(sorted_probs) > 1 else 0.0
    if top1 < confidence_threshold:
        return ACTION_RUN, f"Chưa đủ tự tin ({int(top1 * 100)}%)", finger_info
    if (top1 - top2) < margin_threshold:
        return ACTION_RUN, "Cử chỉ chưa rõ ràng", finger_info

    # 2. Kiểm chứng giải phẫu theo từng hành động
    if predicted_class == ACTION_JUMP:
        # 1 ngón: ngón trỏ PHẢI duỗi, giữa/áp út/út KHÔNG được duỗi
        if not ext["index"]:
            return ACTION_RUN, "Chưa duỗi rõ ngón trỏ", finger_info
        if ext["middle"] or ext["ring"] or ext["pinky"]:
            return ACTION_RUN, f"Đang giơ {main_ext} ngón (không phải 1 ngón)", finger_info
        if not (curl["middle"] and curl["ring"] and curl["pinky"]):
            # Cho phép tối đa 1 ngón ở trạng thái lửng nếu model rất tự tin (>=0.92)
            non_curled = sum(1 for n in ("middle", "ring", "pinky") if not curl[n])
            if non_curled > 1 or top1 < 0.92:
                return ACTION_RUN, "Các ngón khác chưa gập hẳn", finger_info

    elif predicted_class == ACTION_DOUBLE_JUMP:
        # 2 ngón: TRỎ + GIỮA phải duỗi; ÁP ÚT + ÚT tuyệt đối KHÔNG được duỗi
        # Đây là lớp chặn dứt điểm lỗi giơ 3 ngón / 4 ngón nhận nhầm thành 2 ngón!
        if not (ext["index"] and ext["middle"]):
            return ACTION_RUN, "Cần duỗi rõ ngón trỏ và giữa", finger_info
        if ext["ring"] or ext["pinky"]:
            return ACTION_RUN, f"Bỏ qua: đang giơ {main_ext} ngón (không phải 2 ngón)", finger_info
        if not curl["ring"] and not curl["pinky"]:
            return ACTION_RUN, "Bỏ qua: ngón áp út & út chưa gập (giống 3-4 ngón)", finger_info
        if not curl["ring"] and top1 < 0.94:
            return ACTION_RUN, "Bỏ qua: ngón áp út đang nâng (giống 3 ngón)", finger_info

    elif predicted_class == ACTION_DUCK:
        # Xòe tay: phải duỗi cả 4 ngón chính (tránh 3 ngón nhận nhầm thành xòe tay)
        if main_ext < 4:
            return ACTION_RUN, f"Bỏ qua: chỉ có {main_ext}/4 ngón chính duỗi", finger_info

    elif predicted_class == ACTION_PAUSE:
        # Ngón cái xuống: 4 ngón chính không được duỗi, đầu ngón cái thấp hơn khớp gốc (dy > 0)
        if main_ext >= 2:
            return ACTION_RUN, "Hãy nắm 4 ngón và chỉ ngón cái xuống", finger_info
        if thumb_dy < 0.15:
            return ACTION_RUN, "Ngón cái chưa hướng xuống", finger_info

    elif predicted_class == ACTION_RESUME:
        # Ngón cái lên: 4 ngón chính không được duỗi, đầu ngón cái cao hơn khớp gốc (dy < 0)
        if main_ext >= 2:
            return ACTION_RUN, "Hãy nắm 4 ngón và chỉ ngón cái lên", finger_info
        if thumb_dy > -0.15:
            return ACTION_RUN, "Ngón cái chưa hướng lên", finger_info

    return predicted_class, "", finger_info


def synthesize_negative_hand(palm_row, fist_row, extended_fingers):
    """Tạo mẫu bàn tay âm (3 ngón, 4 ngón, rock, v.v.) bằng cách kết hợp từng ngón
    từ mẫu xòe tay (palm) và mẫu nắm tay (fist) sau khi căn chỉnh kích thước lòng bàn tay.
    Dùng trong train.py để gán nhãn lớp 0 (Chạy/Khác), giúp mạng KHÔNG tự tin ảo với 3 ngón!"""
    palm_pts = features42_to_points(palm_row)
    fist_pts = features42_to_points(fist_row)

    # Căn chỉnh fist theo gốc khớp MCP (5, 9, 13, 17) của palm để bàn tay liền mạch tự nhiên
    out_pts = list(palm_pts)
    for name in FINGER_ORDER:
        if name in extended_fingers:
            continue
        mcp, pip, dip, tip = FINGER_JOINTS[name]
        # Giữ khớp gốc MCP của palm, tịnh tiến các đốt pip/dip/tip từ fist sang
        dx = palm_pts[mcp][0] - fist_pts[mcp][0]
        dy = palm_pts[mcp][1] - fist_pts[mcp][1]
        for idx in (pip, dip, tip):
            out_pts[idx] = (fist_pts[idx][0] + dx, fist_pts[idx][1] + dy)

    # Chuẩn hóa lại về [-1, 1]
    norm_pts = normalize_landmarks(out_pts)
    return points_to_features42(norm_pts)
