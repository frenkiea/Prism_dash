// =====================================================================
// gesture_brain.js  -  "Bộ não" nhận diện cử chỉ tay, KHÔNG có giao diện
//
// Nhận diện 2 bước:
//   1. MediaPipe Hand Landmarker tìm 21 điểm trên bàn tay PHẢI (qua webcam)
//   2. Mạng GestureNet của nhóm (42 -> 128 -> 64 -> 6) đoán cử chỉ từ 21 điểm đó
//
// Cách dùng (xem thêm HUONG_DAN_BO_NAO.txt và vi_du.html):
//   <script src="model/gesture_weights.js"></script>   <- trọng số, nạp TRƯỚC
//   <script src="gesture_brain.js"></script>       <- file này
//   <script>
//       GestureBrain.start({ onUpdate: function (state) { ... } });
//   </script>
//
// Mở trang bằng cách bấm đúp vẫn chạy (cần Internet để tải MediaPipe).
// =====================================================================

(function () {
    // Bọc tất cả trong một hàm để các biến bên trong không đụng tên với code giao diện.
    // Chỉ có window.GestureBrain (ở cuối file) là lộ ra ngoài.

    // ---------------------- CÀI ĐẶT ----------------------
    const MEDIAPIPE_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
    const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
    const HAND_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task";

    const CAMERA_WIDTH = 640;           // khung hình 4:3, giống lúc thu data
    const CAMERA_HEIGHT = 480;
    const CONTROL_HAND = "Right";       // chỉ tay phải điều khiển
    const SWAP_HANDEDNESS = true;       // ảnh đã lật như soi gương -> MediaPipe ghi nhãn tay ngược -> đổi lại
    const WRIST = 0;                    // điểm số 0 = cổ tay

    const CONFIDENCE_THRESHOLD = 0.8;   // tự tin dưới 80% -> coi như "không chắc" -> chạy
    const STABLE_FRAMES = 2;            // cử chỉ mới phải đoán giống nhau 2 lần liên tiếp mới được chấp nhận
    const INSTANT_CONFIDENCE = 0.95;    // tự tin từ 95% thì nhận ngay...
    // ...nhưng chỉ với chạy, nhảy đôi và lép xuống. Nhảy 1 lần, tạm dừng, tiếp tục luôn chờ đủ STABLE_FRAMES.
    const INSTANT_ALLOWED = [true, false, true, true, false, false];

    // Hành động
    const ACTION_RUN = 0;               // chạy bình thường
    const ACTION_JUMP = 1;              // nhảy 1 lần
    const ACTION_DOUBLE_JUMP = 2;       // nhảy 2 lần
    const ACTION_DUCK = 3;              // lép xuống
    const ACTION_PAUSE = 4;             // tạm dừng
    const ACTION_RESUME = 5;            // chơi / tiếp tục
    const ACTION_NAMES = ["run", "jump", "double_jump", "duck", "pause", "resume"];

    // Lớp của mạng (thứ tự giống train_hagrid.py) và hành động tương ứng
    const CLASS_NAMES = ["Chạy", "1 ngón", "2 ngón", "Xòe tay", "Ngón cái xuống", "Ngón cái lên"];
    const CLASS_ACTIONS = [ACTION_RUN, ACTION_JUMP, ACTION_DOUBLE_JUMP, ACTION_DUCK, ACTION_PAUSE, ACTION_RESUME];

    // ---------------------- TRẠNG THÁI BÊN TRONG ----------------------
    let handLandmarker = null;      // bộ tìm 21 điểm bàn tay
    let networkWeights = null;      // trọng số GestureNet
    let video = null;               // thẻ <video> nhận hình từ webcam (không hiện lên trang)
    let stream = null;              // luồng webcam, giữ lại để tắt khi stop()
    let running = false;            // true khi đang nhận diện
    let lastVideoTime = -1;         // thời điểm của ảnh webcam đã xử lý gần nhất
    let onUpdate = null;            // hàm của giao diện, được gọi mỗi lần có kết quả mới

    let candidateAction = null;     // hành động vừa đoán, chưa chắc chắn
    let candidateCount = 0;         // số lần liên tiếp đoán ra candidateAction
    let stableAction = ACTION_RUN;  // hành động đã chấp nhận

    // Kết quả mới nhất, giao diện đọc bằng GestureBrain.getState()
    let state = {
        ready: false,               // true khi MediaPipe và webcam đã sẵn sàng
        handFound: false,           // có thấy tay phải không
        className: "",              // tên lớp đoán được, ví dụ "1 ngón"
        classIndex: -1,             // số thứ tự lớp: 0 chạy, 1 một ngón, 2 hai ngón, 3 xòe tay, 4 ngón cái xuống, 5 ngón cái lên
        confidence: 0,              // độ tự tin của lớp đó (0 đến 1)
        probabilities: [],          // xác suất của từng lớp, cùng thứ tự CLASS_NAMES
        action: ACTION_RUN,         // hành động ĐÃ LỌC (ổn định), giao diện nên dùng cái này
        actionName: "run",          // "run", "jump", "double_jump", "duck", "pause", "resume"
        landmarks: null             // 21 điểm của tay phải (x, y từ 0 đến 1), hoặc null
    };

    // Khung vẽ phụ: ảnh webcam đã cắt 4:3 và lật như soi gương. Giao diện có thể lấy để hiện lên.
    const cameraCanvas = document.createElement("canvas");
    cameraCanvas.width = CAMERA_WIDTH;
    cameraCanvas.height = CAMERA_HEIGHT;
    const cameraPen = cameraCanvas.getContext("2d");

    // ---------------------- 21 ĐIỂM -> 42 CON SỐ (giống hand_utils.py) ----------------------
    function landmarksToFeatures(landmarks) {
        // Bước 1: lấy cổ tay làm gốc toạ độ -> bỏ ảnh hưởng của VỊ TRÍ bàn tay
        const wristX = landmarks[WRIST].x;
        const wristY = landmarks[WRIST].y;
        const relativeValues = [];
        for (const point of landmarks) {
            relativeValues.push(point.x - wristX);
            relativeValues.push(point.y - wristY);
        }

        // Bước 2: chia cho giá trị tuyệt đối lớn nhất -> bỏ ảnh hưởng của KÍCH THƯỚC
        let maxValue = 0;
        for (const value of relativeValues) {
            if (Math.abs(value) > maxValue) {
                maxValue = Math.abs(value);
            }
        }
        if (maxValue === 0) {
            maxValue = 1;
        }

        const features = [];
        for (const value of relativeValues) {
            features.push(value / maxValue);
        }
        return features;
    }

    // ---------------------- MẠNG GESTURENET ----------------------
    function linear(input, weight, bias) {
        // Lớp Linear của PyTorch: output[o] = bias[o] + tổng(weight[o][i] * input[i])
        const output = [];
        for (let o = 0; o < weight.length; o++) {
            const row = weight[o];
            let sum = bias[o];
            for (let i = 0; i < row.length; i++) {
                sum = sum + row[i] * input[i];
            }
            output.push(sum);
        }
        return output;
    }

    function relu(values) {
        // Số âm -> 0, số dương giữ nguyên
        const output = [];
        for (const value of values) {
            if (value > 0) {
                output.push(value);
            } else {
                output.push(0);
            }
        }
        return output;
    }

    function softmax(values) {
        // Điểm số thô -> xác suất có tổng bằng 1
        let maxValue = values[0];
        for (const value of values) {
            if (value > maxValue) {
                maxValue = value;
            }
        }
        const exps = [];
        let total = 0;
        for (const value of values) {
            const e = Math.exp(value - maxValue);
            exps.push(e);
            total = total + e;
        }
        const output = [];
        for (const e of exps) {
            output.push(e / total);
        }
        return output;
    }

    function predictProbabilities(features) {
        const w = networkWeights;
        let x = linear(features, w["layer1.weight"], w["layer1.bias"]);
        x = relu(x);
        x = linear(x, w["layer2.weight"], w["layer2.bias"]);
        x = relu(x);
        x = linear(x, w["output.weight"], w["output.bias"]);
        return softmax(x);
    }

    // ---------------------- TÌM TAY PHẢI ----------------------
    function findControlHand(result) {
        let handednessList = result.handedness;
        if (handednessList === undefined) {
            handednessList = result.handednesses;   // tên cũ trong thư viện
        }
        for (let index = 0; index < result.landmarks.length; index++) {
            let handLabel = handednessList[index][0].categoryName;     // "Left" hoặc "Right"
            if (SWAP_HANDEDNESS) {
                if (handLabel === "Left") {
                    handLabel = "Right";
                } else {
                    handLabel = "Left";
                }
            }
            if (handLabel === CONTROL_HAND) {
                return result.landmarks[index];
            }
        }
        return null;
    }

    // ---------------------- XỬ LÝ MỘT KHUNG HÌNH ----------------------
    function drawMirroredFrame() {
        // Cắt phần giữa ảnh webcam đúng tỉ lệ 4:3 rồi lật ngang như soi gương
        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;
        const targetRatio = CAMERA_WIDTH / CAMERA_HEIGHT;
        let sourceWidth = videoWidth;
        let sourceHeight = videoHeight;
        if (videoWidth / videoHeight > targetRatio) {
            sourceWidth = videoHeight * targetRatio;    // ảnh quá rộng -> cắt 2 bên
        } else {
            sourceHeight = videoWidth / targetRatio;    // ảnh quá cao -> cắt trên dưới
        }
        const sourceX = (videoWidth - sourceWidth) / 2;
        const sourceY = (videoHeight - sourceHeight) / 2;

        cameraPen.save();
        cameraPen.translate(CAMERA_WIDTH, 0);
        cameraPen.scale(-1, 1);
        cameraPen.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, CAMERA_WIDTH, CAMERA_HEIGHT);
        cameraPen.restore();
    }

    function detect(now) {
        drawMirroredFrame();
        const result = handLandmarker.detectForVideo(cameraCanvas, now);
        const landmarks = findControlHand(result);

        let detectedAction = ACTION_RUN;
        let veryConfident = false;

        if (landmarks === null) {
            // Không thấy tay phải -> chạy
            state.handFound = false;
            state.className = "";
            state.classIndex = -1;
            state.confidence = 0;
            state.probabilities = [];
            state.landmarks = null;
            veryConfident = true;
        } else {
            const probabilities = predictProbabilities(landmarksToFeatures(landmarks));
            let bestIndex = 0;
            for (let i = 1; i < probabilities.length; i++) {
                if (probabilities[i] > probabilities[bestIndex]) {
                    bestIndex = i;
                }
            }
            const confidence = probabilities[bestIndex];
            if (confidence >= CONFIDENCE_THRESHOLD) {
                detectedAction = CLASS_ACTIONS[bestIndex];
            }
            veryConfident = confidence >= INSTANT_CONFIDENCE;

            state.handFound = true;
            state.className = CLASS_NAMES[bestIndex];
            state.classIndex = bestIndex;
            state.confidence = confidence;
            state.probabilities = probabilities;
            state.landmarks = landmarks;
        }

        // Lọc nhiễu: đếm số lần liên tiếp đoán ra cùng một hành động
        if (detectedAction === candidateAction) {
            candidateCount = candidateCount + 1;
        } else {
            candidateAction = detectedAction;
            candidateCount = 1;
        }
        if (candidateCount >= STABLE_FRAMES) {
            stableAction = candidateAction;
        } else if (veryConfident && INSTANT_ALLOWED[detectedAction]) {
            stableAction = detectedAction;
        }

        state.action = stableAction;
        state.actionName = ACTION_NAMES[stableAction];

        if (onUpdate !== null) {
            onUpdate(state);        // báo cho giao diện biết có kết quả mới
        }
    }

    function loop(now) {
        if (!running) {
            return;
        }
        if (video.currentTime !== lastVideoTime) {   // chỉ xử lý khi webcam có ảnh MỚI
            lastVideoTime = video.currentTime;
            detect(now);
        }
        window.requestAnimationFrame(loop);
    }

    // ---------------------- CÁC HÀM CHO GIAO DIỆN GỌI ----------------------
    async function start(options) {
        // options.onUpdate (không bắt buộc): hàm được gọi mỗi lần có kết quả mới, nhận vào state
        if (options !== undefined && options.onUpdate !== undefined) {
            onUpdate = options.onUpdate;
        }

        if (window.GESTURE_WEIGHTS === undefined) {
            throw new Error("Chưa nạp trọng số. Hãy thêm <script src=\"model/gesture_weights.js\"></script> TRƯỚC gesture_brain.js.");
        }
        networkWeights = window.GESTURE_WEIGHTS;

        // Nạp MediaPipe từ mạng. import() dùng được cả khi mở trang bằng bấm đúp.
        const mediapipe = await import(MEDIAPIPE_URL);
        const vision = await mediapipe.FilesetResolver.forVisionTasks(WASM_URL);
        const handOptions = {
            baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "GPU" },
            runningMode: "VIDEO",
            numHands: 2
        };
        try {
            handLandmarker = await mediapipe.HandLandmarker.createFromOptions(vision, handOptions);
        } catch (error) {
            handOptions.baseOptions.delegate = "CPU";   // máy không hỗ trợ GPU -> chạy bằng CPU
            handLandmarker = await mediapipe.HandLandmarker.createFromOptions(vision, handOptions);
        }

        video = document.createElement("video");
        video.setAttribute("playsinline", true);        // iPhone: phát video ngay trong trang
        video.muted = true;
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: CAMERA_WIDTH, height: CAMERA_HEIGHT },
            audio: false
        });
        video.srcObject = stream;
        await video.play();

        state.ready = true;
        running = true;
        window.requestAnimationFrame(loop);
    }

    function stop() {
        // Dừng nhận diện và tắt webcam
        running = false;
        state.ready = false;
        if (stream !== null) {
            for (const track of stream.getTracks()) {
                track.stop();
            }
            stream = null;
        }
    }

    function getState() {
        return state;           // kết quả mới nhất
    }

    function getCameraCanvas() {
        return cameraCanvas;    // ảnh webcam đã lật như soi gương, để giao diện vẽ lên
    }

    // Lộ ra ngoài cho giao diện dùng
    window.GestureBrain = {
        start: start,
        stop: stop,
        getState: getState,
        getCameraCanvas: getCameraCanvas,
        ACTION_RUN: ACTION_RUN,
        ACTION_JUMP: ACTION_JUMP,
        ACTION_DOUBLE_JUMP: ACTION_DOUBLE_JUMP,
        ACTION_DUCK: ACTION_DUCK,
        ACTION_PAUSE: ACTION_PAUSE,
        ACTION_RESUME: ACTION_RESUME,
        CLASS_NAMES: CLASS_NAMES
    };
})();
