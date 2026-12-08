// =====================================================================
// gesture_brain.js  -  "Bộ não" nhận diện cử chỉ tay bằng YOLO11n Hand-Pose
//
// Hỗ trợ 2 chế độ tự động (Hybrid YOLO):
//   1. YOLO Local Server (ws://localhost:8000/ws/gesture - ưu tiên khi chạy
//      python yolo_server.py): đọc webcam qua OpenCV DirectShow + YOLO11n ONNX
//      (~30 FPS, khắc phục triệt để lỗi NotReadableError trên Edge Windows).
//   2. Browser YOLO ONNX (onnxruntime-web): tải model/yolo11n_hand_pose.onnx
//      chạy trực tiếp trên trình duyệt (dùng cho GitHub Pages / static host).
//
// Chống nhận nhầm (3 lớp):
//   - GestureNet v2 dùng 62 đặc trưng (42 tọa độ + 20 đặc trưng hình học ngón)
//     và được train thêm mẫu âm (3 ngón, 4 ngón, rock...).
//   - Bộ kiểm tra giải phẫu 5 ngón tay chặn tuyệt đối 3-4 ngón -> 2 ngón.
//   - Bộ lọc margin xác suất (top1 - top2 >= 0.20) + debounce >= 2 khung hình.
// =====================================================================

(function () {
    const ORT_CDN_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js";
    const ORT_WASM_DIR = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
    const YOLO_ONNX_URL = "model/yolo11n_hand_pose.onnx";
    const KP21_ONNX_URL = "model/hand_keypoints_21.onnx";
    const YOLO_INPUT_SIZE = 320;
    const KP_INPUT_SIZE = 224;
    const YOLO_CONF_THRESHOLD = 0.30;
    const YOLO_IOU_THRESHOLD = 0.45;

    const CAMERA_WIDTH = 640;
    const CAMERA_HEIGHT = 480;
    const WRIST = 0;

    const CONFIDENCE_THRESHOLD = 0.72;
    const MARGIN_THRESHOLD = 0.18;
    const STABLE_FRAMES = 2;
    const INSTANT_CONFIDENCE = 0.78;
    // Khi đã vượt qua kiểm tra giải phẫu 5 ngón tay + tự tin >= 78%, phản hồi NGAY khung hình đầu tiên!
    const INSTANT_ALLOWED = [true, true, true, true, false, false];

    const ACTION_RUN = 0;
    const ACTION_JUMP = 1;
    const ACTION_DOUBLE_JUMP = 2;
    const ACTION_DUCK = 3;
    const ACTION_PAUSE = 4;
    const ACTION_RESUME = 5;
    const ACTION_NAMES = ["run", "jump", "double_jump", "duck", "pause", "resume"];

    const CLASS_NAMES = ["Chạy", "1 ngón", "2 ngón", "Xòe tay", "Ngón cái xuống", "Ngón cái lên"];
    const CLASS_ACTIONS = [ACTION_RUN, ACTION_JUMP, ACTION_DOUBLE_JUMP, ACTION_DUCK, ACTION_PAUSE, ACTION_RESUME];

    const FINGER_JOINTS = {
        thumb: [1, 2, 3, 4],
        index: [5, 6, 7, 8],
        middle: [9, 10, 11, 12],
        ring: [13, 14, 15, 16],
        pinky: [17, 18, 19, 20]
    };
    const FINGER_ORDER = ["thumb", "index", "middle", "ring", "pinky"];
    const MAIN_FINGERS = ["index", "middle", "ring", "pinky"];

    // ---------------------- TRẠNG THÁI BÊN TRONG ----------------------
    let networkWeights = null;
    let ortSession = null;
    let ortInputName = "images";
    let kpSession = null;
    let kpInputName = "input_1";
    let ws = null;
    let video = null;
    let stream = null;
    let running = false;
    let busyInference = false;
    let activeEngine = "";
    let lastVideoTime = -1;
    let lastFpsStamp = 0;
    let fpsSmooth = 0;
    let onUpdate = null;

    let candidateAction = null;
    let candidateCount = 0;
    let stableAction = ACTION_RUN;

    let state = {
        ready: false,
        engine: "",
        fps: 0,
        handFound: false,
        bbox: null,
        handConfidence: 0,
        className: "",
        classIndex: -1,
        confidence: 0,
        probabilities: [],
        action: ACTION_RUN,
        actionName: "run",
        rejectReason: "",
        fingerStates: [],
        landmarks: null
    };

    const cameraCanvas = document.createElement("canvas");
    cameraCanvas.width = CAMERA_WIDTH;
    cameraCanvas.height = CAMERA_HEIGHT;
    const cameraPen = cameraCanvas.getContext("2d");

    const yoloCanvas = document.createElement("canvas");
    yoloCanvas.width = YOLO_INPUT_SIZE;
    yoloCanvas.height = YOLO_INPUT_SIZE;
    const yoloPen = yoloCanvas.getContext("2d", { willReadFrequently: true });

    const kpCanvas = document.createElement("canvas");
    kpCanvas.width = KP_INPUT_SIZE;
    kpCanvas.height = KP_INPUT_SIZE;
    const kpPen = kpCanvas.getContext("2d", { willReadFrequently: true });

    const previewImage = new Image();
    let previewLoading = false;

    // ---------------------- TOÁN HÌNH HỌC & 62 ĐẶC TRƯNG ----------------------
    function dist(a, b) {
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function straightness(a, b, c) {
        const v1x = a.x - b.x;
        const v1y = a.y - b.y;
        const v2x = c.x - b.x;
        const v2y = c.y - b.y;
        const n1 = Math.hypot(v1x, v1y);
        const n2 = Math.hypot(v2x, v2y);
        if (n1 < 1e-6 || n2 < 1e-6) {
            return 0;
        }
        let cosVal = (v1x * v2x + v1y * v2y) / (n1 * n2);
        cosVal = Math.max(-1, Math.min(1, cosVal));
        return -cosVal;
    }

    function normalizeLandmarks(landmarks) {
        const wristX = landmarks[WRIST].x;
        const wristY = landmarks[WRIST].y;
        const rel = [];
        let maxVal = 0;
        for (const p of landmarks) {
            const rx = p.x - wristX;
            const ry = p.y - wristY;
            rel.push({ x: rx, y: ry });
            if (Math.abs(rx) > maxVal) maxVal = Math.abs(rx);
            if (Math.abs(ry) > maxVal) maxVal = Math.abs(ry);
        }
        if (maxVal < 1e-6) maxVal = 1;
        return rel.map(function (p) {
            return { x: p.x / maxVal, y: p.y / maxVal };
        });
    }

    function landmarksToFeatures(landmarks, inputDim) {
        const pts = normalizeLandmarks(landmarks);
        const out = [];
        for (const p of pts) {
            out.push(p.x, p.y);
        }
        if (inputDim !== 62) {
            return out;
        }

        const wrist = pts[WRIST];
        const palm = Math.max(
            (dist(wrist, pts[5]) + dist(wrist, pts[9]) + dist(wrist, pts[13]) + dist(wrist, pts[17])) / 4,
            1e-4
        );
        const ratios = [];
        const pipS = [];
        const dipS = [];
        for (const name of FINGER_ORDER) {
            const j = FINGER_JOINTS[name];
            const dTip = dist(wrist, pts[j[3]]);
            const dPip = Math.max(dist(wrist, pts[j[1]]), 1e-4);
            ratios.push(Math.min(3.0, dTip / dPip) / 2.0);
            pipS.push(straightness(pts[j[0]], pts[j[1]], pts[j[2]]));
            dipS.push(straightness(pts[j[1]], pts[j[2]], pts[j[3]]));
        }
        const pairs = [[4, 8], [8, 12], [12, 16], [16, 20]];
        const tipDists = pairs.map(function (pair) {
            return Math.min(3.0, dist(pts[pair[0]], pts[pair[1]]) / palm) / 2.0;
        });
        const thumbDy = Math.max(-2.0, Math.min(2.0, (pts[4].y - pts[2].y) / palm)) / 2.0;

        return out.concat(ratios, pipS, dipS, tipDists, [thumbDy]);
    }

    function analyzeFingers(landmarks) {
        const pts = normalizeLandmarks(landmarks);
        const wrist = pts[WRIST];
        const palm = Math.max(
            (dist(wrist, pts[5]) + dist(wrist, pts[9]) + dist(wrist, pts[13]) + dist(wrist, pts[17])) / 4,
            1e-4
        );

        const extended = {};
        const curled = {};

        for (const name of MAIN_FINGERS) {
            const j = FINGER_JOINTS[name];
            const dWristTip = dist(wrist, pts[j[3]]);
            const dWristPip = Math.max(dist(wrist, pts[j[1]]), 1e-4);
            const dWristMcp = Math.max(dist(wrist, pts[j[0]]), 1e-4);
            const tipPipRatio = dWristTip / dWristPip;
            const tipMcpRatio = dWristTip / dWristMcp;
            const sPip = straightness(pts[j[0]], pts[j[1]], pts[j[2]]);
            const sDip = straightness(pts[j[1]], pts[j[2]], pts[j[3]]);

            let isExt =
                (tipPipRatio > 1.10 && sPip > 0.35 && sDip > 0.15) ||
                (tipPipRatio > 1.22 && sPip > 0.10) ||
                (tipMcpRatio > 1.55 && sPip > 0.40);
            let isCurl =
                (tipPipRatio < 1.02) ||
                (tipMcpRatio < 1.25 && sPip < 0.25) ||
                (sPip < 0.05 && tipPipRatio < 1.14);
            if (isExt && isCurl) {
                isExt = tipPipRatio >= 1.08;
                isCurl = !isExt;
            }
            extended[name] = isExt;
            curled[name] = isCurl;
        }

        const sThumbIp = straightness(pts[2], pts[3], pts[4]);
        const sThumbMcp = straightness(pts[1], pts[2], pts[3]);
        const thumbPinkyRatio = dist(pts[4], pts[17]) / Math.max(dist(pts[2], pts[17]), 1e-4);
        const thumbIndexDist = dist(pts[4], pts[5]) / palm;
        const thumbDy = (pts[4].y - pts[2].y) / palm;

        const thumbExt =
            (thumbPinkyRatio > 1.12 && sThumbIp > 0.25) ||
            (thumbIndexDist > 0.62 && sThumbIp > 0.20) ||
            (Math.abs(thumbDy) > 0.55 && sThumbIp > 0.25 && sThumbMcp > 0.20);
        const thumbCurl = !thumbExt && thumbPinkyRatio < 1.05 && thumbIndexDist < 0.55;
        extended.thumb = thumbExt;
        curled.thumb = thumbCurl;

        const states = FINGER_ORDER.map(function (name) {
            if (extended[name]) return 1;
            if (curled[name]) return 0;
            return -1;
        });

        let mainExtCount = 0;
        for (const name of MAIN_FINGERS) {
            if (extended[name]) mainExtCount++;
        }

        return {
            extended: extended,
            curled: curled,
            states: states,
            mainExtendedCount: mainExtCount,
            thumbDy: thumbDy
        };
    }

    function validateGestureWithGeometry(predictedClass, probabilities, landmarks) {
        const info = analyzeFingers(landmarks);
        const ext = info.extended;
        const curl = info.curled;
        const mainExt = info.mainExtendedCount;
        const thumbDy = info.thumbDy;

        if (predictedClass === ACTION_RUN) {
            return { action: ACTION_RUN, rejectReason: "", fingerStates: info.states };
        }

        const sorted = probabilities.slice().sort(function (a, b) { return b - a; });
        const top1 = sorted[0] || 0;
        const top2 = sorted[1] || 0;
        if (top1 < CONFIDENCE_THRESHOLD) {
            return { action: ACTION_RUN, rejectReason: "Chưa đủ tự tin (" + Math.round(top1 * 100) + "%)", fingerStates: info.states };
        }
        if (top1 - top2 < MARGIN_THRESHOLD) {
            return { action: ACTION_RUN, rejectReason: "Cử chỉ chưa rõ ràng", fingerStates: info.states };
        }

        if (predictedClass === ACTION_JUMP) {
            if (!ext.index) {
                return { action: ACTION_RUN, rejectReason: "Chưa duỗi rõ ngón trỏ", fingerStates: info.states };
            }
            if (ext.middle || ext.ring || ext.pinky) {
                return { action: ACTION_RUN, rejectReason: "Đang giơ " + mainExt + " ngón (không phải 1 ngón)", fingerStates: info.states };
            }
            const nonCurled = (!curl.middle ? 1 : 0) + (!curl.ring ? 1 : 0) + (!curl.pinky ? 1 : 0);
            if (nonCurled > 1 || (nonCurled === 1 && top1 < 0.92)) {
                return { action: ACTION_RUN, rejectReason: "Các ngón khác chưa gập hẳn", fingerStates: info.states };
            }
        } else if (predictedClass === ACTION_DOUBLE_JUMP) {
            if (!(ext.index && ext.middle)) {
                return { action: ACTION_RUN, rejectReason: "Cần duỗi rõ ngón trỏ và giữa", fingerStates: info.states };
            }
            if (ext.ring || ext.pinky) {
                return { action: ACTION_RUN, rejectReason: "Bỏ qua: đang giơ " + mainExt + " ngón (không phải 2 ngón)", fingerStates: info.states };
            }
            if (!curl.ring && !curl.pinky) {
                return { action: ACTION_RUN, rejectReason: "Bỏ qua: ngón áp út & út chưa gập (giống 3-4 ngón)", fingerStates: info.states };
            }
            if (!curl.ring && top1 < 0.94) {
                return { action: ACTION_RUN, rejectReason: "Bỏ qua: ngón áp út đang nâng (giống 3 ngón)", fingerStates: info.states };
            }
        } else if (predictedClass === ACTION_DUCK) {
            if (mainExt < 4) {
                return { action: ACTION_RUN, rejectReason: "Bỏ qua: chỉ có " + mainExt + "/4 ngón chính duỗi", fingerStates: info.states };
            }
        } else if (predictedClass === ACTION_PAUSE) {
            if (mainExt >= 2) {
                return { action: ACTION_RUN, rejectReason: "Hãy nắm 4 ngón và chỉ ngón cái xuống", fingerStates: info.states };
            }
            if (thumbDy < 0.15) {
                return { action: ACTION_RUN, rejectReason: "Ngón cái chưa hướng xuống", fingerStates: info.states };
            }
        } else if (predictedClass === ACTION_RESUME) {
            if (mainExt >= 2) {
                return { action: ACTION_RUN, rejectReason: "Hãy nắm 4 ngón và chỉ ngón cái lên", fingerStates: info.states };
            }
            if (thumbDy > -0.15) {
                return { action: ACTION_RUN, rejectReason: "Ngón cái chưa hướng lên", fingerStates: info.states };
            }
        }

        return { action: predictedClass, rejectReason: "", fingerStates: info.states };
    }

    // ---------------------- MẠNG GESTURENET ----------------------
    function linear(input, weight, bias) {
        const output = new Array(weight.length);
        for (let o = 0; o < weight.length; o++) {
            const row = weight[o];
            let sum = bias[o];
            for (let i = 0; i < row.length; i++) {
                sum += row[i] * input[i];
            }
            output[o] = sum;
        }
        return output;
    }

    function relu(values) {
        const output = new Array(values.length);
        for (let i = 0; i < values.length; i++) {
            output[i] = values[i] > 0 ? values[i] : 0;
        }
        return output;
    }

    function softmax(values) {
        let maxValue = values[0];
        for (let i = 1; i < values.length; i++) {
            if (values[i] > maxValue) maxValue = values[i];
        }
        const exps = new Array(values.length);
        let total = 0;
        for (let i = 0; i < values.length; i++) {
            const e = Math.exp(values[i] - maxValue);
            exps[i] = e;
            total += e;
        }
        for (let i = 0; i < exps.length; i++) {
            exps[i] = exps[i] / total;
        }
        return exps;
    }

    function predictProbabilities(landmarks) {
        const w = networkWeights;
        const inputDim = w.input_dim || w["layer1.weight"][0].length;
        const features = landmarksToFeatures(landmarks, inputDim);
        let x = linear(features, w["layer1.weight"], w["layer1.bias"]);
        x = relu(x);
        x = linear(x, w["layer2.weight"], w["layer2.bias"]);
        x = relu(x);
        x = linear(x, w["output.weight"], w["output.bias"]);
        return softmax(x);
    }

    // ---------------------- CHẾ ĐỘ 1: LOCAL YOLO SERVER (WEBSOCKET) ----------------------
    async function probeLocalYoloServer() {
        if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
            return false;
        }
        const controller = new AbortController();
        const timer = window.setTimeout(function () { controller.abort(); }, 900);
        try {
            const res = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
            if (!res.ok) return false;
            const data = await res.json();
            return Boolean(data && data.ok);
        } catch (error) {
            return false;
        } finally {
            window.clearTimeout(timer);
        }
    }

    function drawPreviewBase64(b64) {
        if (!b64 || previewLoading) return;
        previewLoading = true;
        previewImage.onload = function () {
            cameraPen.drawImage(previewImage, 0, 0, CAMERA_WIDTH, CAMERA_HEIGHT);
            previewLoading = false;
        };
        previewImage.onerror = function () {
            previewLoading = false;
        };
        previewImage.src = "data:image/jpeg;base64," + b64;
    }

    function startLocalWebSocket() {
        return new Promise(function (resolve, reject) {
            const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
            const wsUrl = wsProto + "//" + window.location.host + "/ws/gesture";
            let settled = false;

            const socket = new WebSocket(wsUrl);
            ws = socket;

            const timeoutId = window.setTimeout(function () {
                if (!settled) {
                    settled = true;
                    try { socket.close(); } catch (e) {}
                    const err = new Error("Quá thời gian chờ webcam từ YOLO Server (12s).");
                    err.name = "TimeoutError";
                    reject(err);
                }
            }, 12000);

            socket.onmessage = function (event) {
                let data;
                try {
                    data = JSON.parse(event.data);
                } catch (e) {
                    return;
                }
                if (data.error) {
                    if (!settled) {
                        settled = true;
                        window.clearTimeout(timeoutId);
                        const err = new Error(data.error);
                        err.name = "NotReadableError";
                        reject(err);
                    }
                    return;
                }

                if (data.frame) {
                    drawPreviewBase64(data.frame);
                }

                state.ready = true;
                state.engine = data.engine || "YOLO11n Hand-Pose (Local)";
                state.fps = data.fps || 0;
                state.handFound = Boolean(data.handFound);
                state.bbox = data.bbox || null;
                state.handConfidence = data.handConfidence || 0;
                state.className = data.className || "";
                state.classIndex = typeof data.classIndex === "number" ? data.classIndex : -1;
                state.confidence = data.confidence || 0;
                state.probabilities = data.probabilities || [];
                state.action = typeof data.action === "number" ? data.action : ACTION_RUN;
                state.actionName = data.actionName || ACTION_NAMES[state.action];
                state.rejectReason = data.rejectReason || "";
                state.fingerStates = data.fingerStates || [];
                state.landmarks = data.landmarks || null;

                if (!settled) {
                    settled = true;
                    window.clearTimeout(timeoutId);
                    running = true;
                    activeEngine = "local";
                    resolve();
                }

                if (onUpdate !== null) {
                    onUpdate(state);
                }
            };

            socket.onerror = function () {
                if (!settled) {
                    settled = true;
                    window.clearTimeout(timeoutId);
                    const err = new Error("Không kết nối được tới YOLO Local Server.");
                    err.name = "ConnectionError";
                    reject(err);
                }
            };

            socket.onclose = function () {
                if (ws === socket) {
                    ws = null;
                    running = false;
                    state.ready = false;
                }
            };
        });
    }

    // ---------------------- CHẾ ĐỘ 2: BROWSER YOLO11n ONNX ----------------------
    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            if (window.ort) {
                resolve();
                return;
            }
            const script = document.createElement("script");
            script.src = src;
            script.async = true;
            script.onload = resolve;
            script.onerror = function () {
                reject(new Error("Không tải được onnxruntime-web từ CDN."));
            };
            document.head.appendChild(script);
        });
    }

    async function loadBrowserYoloSession() {
        if (ortSession !== null && kpSession !== null) {
            return ortSession;
        }
        await loadScript(ORT_CDN_URL);
        window.ort.env.wasm.wasmPaths = ORT_WASM_DIR;
        window.ort.env.wasm.numThreads = 1;
        if (ortSession === null) {
            ortSession = await window.ort.InferenceSession.create(YOLO_ONNX_URL, {
                executionProviders: ["wasm"]
            });
            ortInputName = ortSession.inputNames[0];
        }
        if (kpSession === null) {
            kpSession = await window.ort.InferenceSession.create(KP21_ONNX_URL, {
                executionProviders: ["wasm"]
            });
            kpInputName = kpSession.inputNames[0];
        }
        return ortSession;
    }

    function iouBox(a, b) {
        const xx1 = Math.max(a[0], b[0]);
        const yy1 = Math.max(a[1], b[1]);
        const xx2 = Math.min(a[2], b[2]);
        const yy2 = Math.min(a[3], b[3]);
        const inter = Math.max(0, xx2 - xx1) * Math.max(0, yy2 - yy1);
        const areaA = Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
        const areaB = Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
        const union = areaA + areaB - inter;
        return union > 0 ? inter / union : 0;
    }

    async function runKp21Roi(cx, cy, side, angleRad) {
        const safeSide = Math.max(side, 64);
        const scale = KP_INPUT_SIZE / safeSide;
        kpPen.save();
        kpPen.fillStyle = "#000";
        kpPen.fillRect(0, 0, KP_INPUT_SIZE, KP_INPUT_SIZE);
        kpPen.translate(KP_INPUT_SIZE / 2, KP_INPUT_SIZE / 2);
        kpPen.scale(scale, scale);
        kpPen.rotate(-angleRad);
        kpPen.translate(-cx, -cy);
        kpPen.drawImage(cameraCanvas, 0, 0);
        kpPen.restore();

        const rgba = kpPen.getImageData(0, 0, KP_INPUT_SIZE, KP_INPUT_SIZE).data;
        const area = KP_INPUT_SIZE * KP_INPUT_SIZE;
        const nhwc = new Float32Array(area * 3);
        for (let i = 0; i < area; i++) {
            const p = i * 4;
            const o = i * 3;
            nhwc[o] = rgba[p] / 255.0;
            nhwc[o + 1] = rgba[p + 1] / 255.0;
            nhwc[o + 2] = rgba[p + 2] / 255.0;
        }
        const feeds = {};
        feeds[kpInputName] = new window.ort.Tensor("float32", nhwc, [1, KP_INPUT_SIZE, KP_INPUT_SIZE, 3]);
        const res = await kpSession.run(feeds);
        const lmData = res[kpSession.outputNames[0]].data;
        const presence = res[kpSession.outputNames[1]].data[0];

        const invScale = safeSide / KP_INPUT_SIZE;
        const cosA = Math.cos(angleRad);
        const sinA = Math.sin(angleRad);
        const landmarks = [];
        for (let k = 0; k < 21; k++) {
            const dx = (lmData[k * 3] - KP_INPUT_SIZE / 2) * invScale;
            const dy = (lmData[k * 3 + 1] - KP_INPUT_SIZE / 2) * invScale;
            const ox = cx + (cosA * dx - sinA * dy);
            const oy = cy + (sinA * dx + cosA * dy);
            landmarks.push({
                x: Math.max(0, Math.min(1, ox / CAMERA_WIDTH)),
                y: Math.max(0, Math.min(1, oy / CAMERA_HEIGHT))
            });
        }
        return { landmarks: landmarks, presence: presence };
    }

    async function refineHandFromBbox(bbox) {
        const x1 = bbox[0] * CAMERA_WIDTH;
        const y1 = bbox[1] * CAMERA_HEIGHT;
        const x2 = bbox[2] * CAMERA_WIDTH;
        const y2 = bbox[3] * CAMERA_HEIGHT;
        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;
        const side = Math.max(x2 - x1, y2 - y1) * 1.55;

        let best = await runKp21Roi(cx, cy, side, 0);
        if (best.presence < 0.72) {
            const angles = [Math.PI, -Math.PI / 2, Math.PI / 2];
            for (const ang of angles) {
                const cand = await runKp21Roi(cx, cy, side, ang);
                if (cand.presence > best.presence) best = cand;
            }
        }
        if (best.presence >= 0.35) {
            const pts = best.landmarks;
            const ang = Math.atan2((pts[9].y - pts[0].y) * CAMERA_HEIGHT, (pts[9].x - pts[0].x) * CAMERA_WIDTH) + Math.PI / 2;
            const xs = pts.map(function (p) { return p.x * CAMERA_WIDTH; });
            const ys = pts.map(function (p) { return p.y * CAMERA_HEIGHT; });
            const rcx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) * 0.5;
            const rcy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) * 0.5;
            const rside = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys)) * 1.70;
            const refined = await runKp21Roi(rcx, rcy, rside, ang);
            if (refined.presence >= best.presence * 0.85) best = refined;
        }
        return best;
    }

    async function runYoloOnCanvas() {
        const scale = Math.min(YOLO_INPUT_SIZE / CAMERA_WIDTH, YOLO_INPUT_SIZE / CAMERA_HEIGHT);
        const newW = Math.round(CAMERA_WIDTH * scale);
        const newH = Math.round(CAMERA_HEIGHT * scale);
        const padLeft = Math.floor((YOLO_INPUT_SIZE - newW) / 2);
        const padTop = Math.floor((YOLO_INPUT_SIZE - newH) / 2);

        yoloPen.fillStyle = "rgb(114, 114, 114)";
        yoloPen.fillRect(0, 0, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE);
        yoloPen.drawImage(cameraCanvas, 0, 0, CAMERA_WIDTH, CAMERA_HEIGHT, padLeft, padTop, newW, newH);

        const imgData = yoloPen.getImageData(0, 0, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE).data;
        const area = YOLO_INPUT_SIZE * YOLO_INPUT_SIZE;
        const floatData = new Float32Array(3 * area);
        for (let i = 0; i < area; i++) {
            const p = i * 4;
            floatData[i] = imgData[p] / 255.0;
            floatData[area + i] = imgData[p + 1] / 255.0;
            floatData[2 * area + i] = imgData[p + 2] / 255.0;
        }

        const feeds = {};
        feeds[ortInputName] = new window.ort.Tensor("float32", floatData, [1, 3, YOLO_INPUT_SIZE, YOLO_INPUT_SIZE]);
        const results = await ortSession.run(feeds);
        const outTensor = results[ortSession.outputNames[0]];
        const data = outTensor.data;
        const numAnchors = outTensor.dims[2];

        const candidates = [];
        for (let n = 0; n < numAnchors; n++) {
            const score = data[4 * numAnchors + n];
            if (score < YOLO_CONF_THRESHOLD) continue;
            const cx = data[0 * numAnchors + n];
            const cy = data[1 * numAnchors + n];
            const bw = data[2 * numAnchors + n];
            const bh = data[3 * numAnchors + n];
            candidates.push({
                score: score,
                box: [cx - bw * 0.5, cy - bh * 0.5, cx + bw * 0.5, cy + bh * 0.5]
            });
        }

        candidates.sort(function (a, b) { return b.score - a.score; });
        const kept = [];
        for (const cand of candidates) {
            let suppressed = false;
            for (const prev of kept) {
                if (iouBox(cand.box, prev.box) > YOLO_IOU_THRESHOLD) {
                    suppressed = true;
                    break;
                }
            }
            if (!suppressed) {
                kept.push(cand);
                if (kept.length >= 2) break;
            }
        }
        if (kept.length === 0) return null;

        const invW = 1 / (scale * CAMERA_WIDTH);
        const invH = 1 / (scale * CAMERA_HEIGHT);
        const hands = [];
        for (const item of kept) {
            const b = item.box;
            const rawBox = [
                Math.max(0, Math.min(1, (b[0] - padLeft) * invW)),
                Math.max(0, Math.min(1, (b[1] - padTop) * invH)),
                Math.max(0, Math.min(1, (b[2] - padLeft) * invW)),
                Math.max(0, Math.min(1, (b[3] - padTop) * invH))
            ];
            const kp = await refineHandFromBbox(rawBox);
            if (kp.presence < 0.45) continue;
            let topY = 1;
            for (const pt of kp.landmarks) {
                if (pt.y < topY) topY = pt.y;
            }
            hands.push({
                bbox: rawBox,
                confidence: Math.max(item.score, kp.presence),
                landmarks: kp.landmarks,
                topY: topY
            });
        }
        if (hands.length === 0) return null;
        hands.sort(function (a, b) { return a.topY - b.topY; });
        return hands[0];
    }

    function drawMirroredFrame() {
        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;
        const targetRatio = CAMERA_WIDTH / CAMERA_HEIGHT;
        let sourceWidth = videoWidth;
        let sourceHeight = videoHeight;
        if (videoWidth / videoHeight > targetRatio) {
            sourceWidth = videoHeight * targetRatio;
        } else {
            sourceHeight = videoWidth / targetRatio;
        }
        const sourceX = (videoWidth - sourceWidth) / 2;
        const sourceY = (videoHeight - sourceHeight) / 2;

        cameraPen.save();
        cameraPen.translate(CAMERA_WIDTH, 0);
        cameraPen.scale(-1, 1);
        cameraPen.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, CAMERA_WIDTH, CAMERA_HEIGHT);
        cameraPen.restore();
    }

    async function browserLoop(now) {
        if (!running || activeEngine !== "browser") {
            return;
        }
        if (!busyInference && video && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime) {
            busyInference = true;
            lastVideoTime = video.currentTime;
            drawMirroredFrame();

            try {
                const hand = await runYoloOnCanvas();
                if (lastFpsStamp > 0) {
                    const inst = 1000 / Math.max(now - lastFpsStamp, 1);
                    fpsSmooth = fpsSmooth === 0 ? inst : (0.85 * fpsSmooth + 0.15 * inst);
                }
                lastFpsStamp = now;

                let detectedAction = ACTION_RUN;
                let veryConfident = false;

                if (hand === null) {
                    state.handFound = false;
                    state.bbox = null;
                    state.handConfidence = 0;
                    state.className = "";
                    state.classIndex = -1;
                    state.confidence = 0;
                    state.probabilities = [];
                    state.rejectReason = "";
                    state.fingerStates = [];
                    state.landmarks = null;
                    veryConfident = true;
                } else {
                    const probabilities = predictProbabilities(hand.landmarks);
                    let bestIndex = 0;
                    for (let i = 1; i < probabilities.length; i++) {
                        if (probabilities[i] > probabilities[bestIndex]) {
                            bestIndex = i;
                        }
                    }
                    const confidence = probabilities[bestIndex];
                    const validated = validateGestureWithGeometry(bestIndex, probabilities, hand.landmarks);
                    detectedAction = CLASS_ACTIONS[validated.action];
                    veryConfident = (validated.action === bestIndex) && (confidence >= INSTANT_CONFIDENCE);

                    state.handFound = true;
                    state.bbox = hand.bbox;
                    state.handConfidence = hand.confidence;
                    state.className = CLASS_NAMES[bestIndex];
                    state.classIndex = bestIndex;
                    state.confidence = confidence;
                    state.probabilities = probabilities;
                    state.rejectReason = validated.rejectReason;
                    state.fingerStates = validated.fingerStates;
                    state.landmarks = hand.landmarks;
                }

                if (detectedAction === candidateAction) {
                    candidateCount += 1;
                } else {
                    candidateAction = detectedAction;
                    candidateCount = 1;
                }
                if (candidateCount >= STABLE_FRAMES) {
                    stableAction = candidateAction;
                } else if (veryConfident && INSTANT_ALLOWED[detectedAction]) {
                    stableAction = detectedAction;
                }

                state.fps = Math.round(fpsSmooth * 10) / 10;
                state.engine = "YOLO11n Hand-Pose (Browser ONNX)";
                state.action = stableAction;
                state.actionName = ACTION_NAMES[stableAction];

                if (onUpdate !== null) {
                    onUpdate(state);
                }
            } catch (err) {
                console.error("Browser YOLO loop error:", err);
            } finally {
                busyInference = false;
            }
        }
        window.requestAnimationFrame(browserLoop);
    }

    // ---------------------- MỞ WEBCAM TRÌNH DUYỆT (FALLBACK) ----------------------
    function isInfraredCamera(label) {
        return /\bIR\b|infrared/i.test(label || "");
    }

    async function listVideoInputs() {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== "function") {
            return [];
        }
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(function (d) { return d.kind === "videoinput" && d.deviceId; });
        } catch (e) {
            return [];
        }
    }

    function stopStream(mediaStream) {
        if (mediaStream !== null && mediaStream !== undefined) {
            for (const track of mediaStream.getTracks()) {
                track.stop();
            }
        }
    }

    function isPermissionDeniedError(error) {
        return Boolean(error && (
            error.name === "NotAllowedError" ||
            error.name === "PermissionDeniedError" ||
            error.name === "SecurityError"
        ));
    }

    async function openCameraStream() {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
            const err = new Error("Trình duyệt không hỗ trợ mở webcam ở địa chỉ hiện tại. Hãy chạy `python yolo_server.py` và mở http://localhost:8000.");
            err.name = "NotSupportedError";
            throw err;
        }
        const initialDevices = await listVideoInputs();
        const preferred = initialDevices.filter(function (d) { return d.label && !isInfraredCamera(d.label); });

        const attempts = [];
        for (const dev of preferred) {
            attempts.push({ video: { deviceId: { exact: dev.deviceId }, width: { ideal: CAMERA_WIDTH }, height: { ideal: CAMERA_HEIGHT } }, audio: false });
            attempts.push({ video: { deviceId: { exact: dev.deviceId } }, audio: false });
        }
        attempts.push(
            { video: { facingMode: "user", width: { ideal: CAMERA_WIDTH }, height: { ideal: CAMERA_HEIGHT } }, audio: false },
            { video: { width: { ideal: CAMERA_WIDTH }, height: { ideal: CAMERA_HEIGHT } }, audio: false },
            { video: true, audio: false }
        );

        let acquired = null;
        let lastError = null;
        for (const constraints of attempts) {
            try {
                acquired = await navigator.mediaDevices.getUserMedia(constraints);
                break;
            } catch (error) {
                lastError = error;
                if (isPermissionDeniedError(error)) throw error;
            }
        }
        if (acquired === null) {
            const all = (await listVideoInputs()).slice().sort(function (a, b) {
                return Number(isInfraredCamera(a.label)) - Number(isInfraredCamera(b.label));
            });
            for (const dev of all) {
                try {
                    acquired = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: dev.deviceId } }, audio: false });
                    break;
                } catch (error) {
                    lastError = error;
                    if (isPermissionDeniedError(error)) throw error;
                }
            }
        }
        if (acquired === null) {
            throw lastError || new Error("Không mở được webcam.");
        }

        const track = acquired.getVideoTracks()[0];
        if (track && isInfraredCamera(track.label)) {
            const currentId = track.getSettings ? track.getSettings().deviceId : null;
            const rgbCam = (await listVideoInputs()).find(function (d) {
                return d.deviceId !== currentId && !isInfraredCamera(d.label);
            });
            if (rgbCam) {
                stopStream(acquired);
                acquired = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: rgbCam.deviceId } }, audio: false });
            }
        }
        return acquired;
    }

    async function startBrowserMode() {
        if (window.GESTURE_WEIGHTS === undefined) {
            throw new Error("Chưa nạp trọng số. Hãy thêm <script src=\"model/gesture_weights.js\"></script> TRƯỚC gesture_brain.js.");
        }
        networkWeights = window.GESTURE_WEIGHTS;

        const yoloPromise = loadBrowserYoloSession();
        yoloPromise.catch(function () {});

        try {
            stream = await openCameraStream();
            video = document.createElement("video");
            video.setAttribute("playsinline", true);
            video.muted = true;
            video.srcObject = stream;
            await video.play();
            await yoloPromise;
        } catch (error) {
            stop();
            throw error;
        }

        lastVideoTime = -1;
        lastFpsStamp = 0;
        fpsSmooth = 0;
        candidateAction = null;
        candidateCount = 0;
        stableAction = ACTION_RUN;
        state.ready = true;
        state.engine = "YOLO11n Hand-Pose (Browser ONNX)";
        activeEngine = "browser";
        running = true;
        window.requestAnimationFrame(browserLoop);
    }

    // ---------------------- API CÔNG KHAI ----------------------
    async function start(options) {
        if (options !== undefined && options.onUpdate !== undefined) {
            onUpdate = options.onUpdate;
        }
        const preferredMode = (options && options.mode) ? options.mode : "auto";
        stop();

        if (preferredMode === "local" || preferredMode === "auto") {
            const localAvailable = await probeLocalYoloServer();
            if (localAvailable) {
                await startLocalWebSocket();
                return;
            }
            if (preferredMode === "local") {
                const err = new Error("Chưa bật YOLO Local Server. Hãy chạy `python yolo_server.py` trong terminal rồi bấm Thử lại.");
                err.name = "ConnectionError";
                throw err;
            }
        }

        await startBrowserMode();
    }

    function stop() {
        running = false;
        activeEngine = "";
        state.ready = false;
        if (ws !== null) {
            try { ws.close(); } catch (e) {}
            ws = null;
        }
        stopStream(stream);
        stream = null;
    }

    function getState() {
        return state;
    }

    function getCameraCanvas() {
        return cameraCanvas;
    }

    function getMode() {
        return activeEngine;
    }

    window.GestureBrain = {
        start: start,
        stop: stop,
        getState: getState,
        getCameraCanvas: getCameraCanvas,
        getMode: getMode,
        probeLocalServer: probeLocalYoloServer,
        ACTION_RUN: ACTION_RUN,
        ACTION_JUMP: ACTION_JUMP,
        ACTION_DOUBLE_JUMP: ACTION_DOUBLE_JUMP,
        ACTION_DUCK: ACTION_DUCK,
        ACTION_PAUSE: ACTION_PAUSE,
        ACTION_RESUME: ACTION_RESUME,
        CLASS_NAMES: CLASS_NAMES
    };
})();
