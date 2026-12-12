import type { GestureActionCode, GestureActionName, GestureBrainState, HandLandmark } from './types';

const MEDIAPIPE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

// 224x168 keeps exact 4:3 training ratio while matching MediaPipe's internal tensor scale (~24% faster GPU upload vs 256x192).
const INFER_WIDTH = 224;
const INFER_HEIGHT = 168;
const CAMERA_WIDTH = 320;
const CAMERA_HEIGHT = 240;

export type ControlHand = 'Right' | 'Left';

const WRIST = 0;

/**
 * Right-hand mode mirrors the webcam frame before inference (matching the right-hand training data).
 * Left-hand mode horizontally inverts that inference frame (un-mirrored raw frame), making a physical
 * left hand pixel-for-pixel identical to a physical right hand for both MediaPipe and GestureNet!
 */
export function shouldMirrorInferFrame(controlHand: ControlHand): boolean {
  return controlHand === 'Right';
}

/**
 * Resolves whether MediaPipe's raw handedness label matches the active control hand given the
 * current inference-frame mirror orientation.
 */
export function isTargetControlHand(rawMediaPipeLabel: string, controlHand: ControlHand): boolean {
  const effectiveLabel = shouldMirrorInferFrame(controlHand)
    ? rawMediaPipeLabel === 'Left'
      ? 'Right'
      : 'Left'
    : rawMediaPipeLabel;
  return effectiveLabel === controlHand;
}

// Ultra-low-latency 1-frame instant thresholds (0 extra frames of delay for crisp gestures!)
const INSTANT_THRESHOLDS: readonly number[] = [
  0.62, // 0: Chạy (run) — instant release so rapid consecutive jumps re-arm immediately
  0.70, // 1: 1 ngón (jump) — instant Frame-1 jump
  0.70, // 2: 2 ngón (double_jump) — instant Frame-1 double jump
  0.68, // 3: Xòe tay (duck) — instant Frame-1 crouch / fast-fall
  0.78, // 4: Ngón cái xuống (pause) — starts 1s hold bar immediately
  0.76, // 5: Ngón cái lên (ult Q / resume) — instant Frame-1 [Q] & instant 1s hold bar start
];
// Hold hysteresis: keep current action smoothly across slight motion blur without false drop-outs
const HOLD_MIN_CONFIDENCE = 0.52;
// Borderline transition band (only waits 2 frames when confidence is low/ambiguous)
const FALLBACK_CONFIDENCE = 0.56;
const STABLE_FRAMES = 2;
// Max window (ms) & wrist distance to survive a 1-frame MediaPipe handedness flicker during rapid finger snaps
const HAND_FLICKER_GRACE_MS = 350;
const HAND_FLICKER_MAX_DIST = 0.28;

const ACTION_RUN: GestureActionCode = 0;
const ACTION_JUMP: GestureActionCode = 1;
const ACTION_DOUBLE_JUMP: GestureActionCode = 2;
const ACTION_DUCK: GestureActionCode = 3;
const ACTION_PAUSE: GestureActionCode = 4;
const ACTION_RESUME: GestureActionCode = 5;
const ACTION_NAMES: GestureActionName[] = [
  'run',
  'jump',
  'double_jump',
  'duck',
  'pause',
  'resume',
];

const CLASS_NAMES = [
  'Chạy',
  '1 ngón',
  '2 ngón',
  'Xòe tay',
  'Ngón cái xuống',
  'Ngón cái lên',
];
const CLASS_ACTIONS: GestureActionCode[] = [
  ACTION_RUN,
  ACTION_JUMP,
  ACTION_DOUBLE_JUMP,
  ACTION_DUCK,
  ACTION_PAUSE,
  ACTION_RESUME,
];

interface NetworkWeights {
  'layer1.weight': number[][];
  'layer1.bias': number[];
  'layer2.weight': number[][];
  'layer2.bias': number[];
  'output.weight': number[][];
  'output.bias': number[];
}

export type CameraStage = 'idle' | 'requesting_camera' | 'loading_ai' | 'ready';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

export interface CameraErrorInfo {
  code: string;
  message: string;
  hint: string;
  inIframe: boolean;
}

interface FlattenedWeights {
  source: NetworkWeights;
  w1: Float32Array;
  b1: Float32Array;
  in1: number;
  out1: number;
  w2: Float32Array;
  b2: Float32Array;
  out2: number;
  w3: Float32Array;
  b3: Float32Array;
  out3: number;
  featBuf: Float32Array;
  h1Buf: Float32Array;
  h2Buf: Float32Array;
  outBuf: Float32Array;
  probArr: number[];
}

function flattenMatrix(mat: number[][]): { data: Float32Array; rows: number; cols: number } {
  const rows = mat.length;
  const cols = rows > 0 ? mat[0].length : 0;
  const data = new Float32Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const row = mat[r];
    const base = r * cols;
    for (let c = 0; c < cols; c++) {
      data[base + c] = row[c];
    }
  }
  return { data, rows, cols };
}

function buildFlattenedWeights(w: NetworkWeights): FlattenedWeights {
  const m1 = flattenMatrix(w['layer1.weight']);
  const m2 = flattenMatrix(w['layer2.weight']);
  const m3 = flattenMatrix(w['output.weight']);
  return {
    source: w,
    w1: m1.data,
    b1: Float32Array.from(w['layer1.bias']),
    in1: m1.cols,
    out1: m1.rows,
    w2: m2.data,
    b2: Float32Array.from(w['layer2.bias']),
    out2: m2.rows,
    w3: m3.data,
    b3: Float32Array.from(w['output.bias']),
    out3: m3.rows,
    featBuf: new Float32Array(m1.cols),
    h1Buf: new Float32Array(m1.rows),
    h2Buf: new Float32Array(m2.rows),
    outBuf: new Float32Array(m3.rows),
    probArr: new Array<number>(m3.rows).fill(0),
  };
}

function predictProbabilitiesFast(landmarks: HandLandmark[], fw: FlattenedWeights): number[] {
  const wristX = landmarks[WRIST].x;
  const wristY = landmarks[WRIST].y;
  const feat = fw.featBuf;
  let maxValue = 0;
  for (let i = 0; i < landmarks.length; i++) {
    const dx = landmarks[i].x - wristX;
    const dy = landmarks[i].y - wristY;
    feat[i * 2] = dx;
    feat[i * 2 + 1] = dy;
    const ax = dx < 0 ? -dx : dx;
    const ay = dy < 0 ? -dy : dy;
    if (ax > maxValue) maxValue = ax;
    if (ay > maxValue) maxValue = ay;
  }
  const invMax = maxValue === 0 ? 1 : 1 / maxValue;
  for (let i = 0; i < fw.in1; i++) {
    feat[i] *= invMax;
  }

  // Layer 1 + ReLU
  const { w1, b1, in1, out1, h1Buf } = fw;
  for (let o = 0; o < out1; o++) {
    const base = o * in1;
    let sum = b1[o];
    for (let i = 0; i < in1; i++) {
      sum += w1[base + i] * feat[i];
    }
    h1Buf[o] = sum > 0 ? sum : 0;
  }

  // Layer 2 + ReLU
  const { w2, b2, out2, h2Buf } = fw;
  for (let o = 0; o < out2; o++) {
    const base = o * out1;
    let sum = b2[o];
    for (let i = 0; i < out1; i++) {
      sum += w2[base + i] * h1Buf[i];
    }
    h2Buf[o] = sum > 0 ? sum : 0;
  }

  // Output layer + Softmax
  const { w3, b3, out3, outBuf, probArr } = fw;
  let maxLogit = -Infinity;
  for (let o = 0; o < out3; o++) {
    const base = o * out2;
    let sum = b3[o];
    for (let i = 0; i < out2; i++) {
      sum += w3[base + i] * h2Buf[i];
    }
    outBuf[o] = sum;
    if (sum > maxLogit) maxLogit = sum;
  }

  let total = 0;
  for (let o = 0; o < out3; o++) {
    const e = Math.exp(outBuf[o] - maxLogit);
    outBuf[o] = e;
    total += e;
  }
  const invTotal = total > 0 ? 1 / total : 1;
  for (let o = 0; o < out3; o++) {
    probArr[o] = outBuf[o] * invTotal;
  }
  return probArr;
}

interface MediaPipeResult {
  landmarks: HandLandmark[][];
  handedness?: Array<Array<{ categoryName: string }>>;
  handednesses?: Array<Array<{ categoryName: string }>>;
}

/**
 * Pure zero-delay gesture decision filter:
 * - Every clear gesture triggers on Frame 1 (0 extra frames of latency).
 * - Preserves current held action across a single blurry low-confidence frame (prevents accidental duck drop).
 * - Immediately releases back to ACTION_RUN when hand disappears or returns to neutral.
 */
export class FastGestureFilter {
  private candidateAction: GestureActionCode | null = null;
  private candidateCount = 0;
  private ambiguousFrames = 0;
  private stableAction: GestureActionCode = ACTION_RUN;

  public reset(): void {
    this.candidateAction = null;
    this.candidateCount = 0;
    this.ambiguousFrames = 0;
    this.stableAction = ACTION_RUN;
  }

  public getAction(): GestureActionCode {
    return this.stableAction;
  }

  public update(handFound: boolean, bestAction: GestureActionCode, confidence: number): GestureActionCode {
    if (!handFound) {
      this.stableAction = ACTION_RUN;
      this.candidateAction = null;
      this.candidateCount = 0;
      this.ambiguousFrames = 0;
      return this.stableAction;
    }

    // Holding the current action cleanly (even through mild motion blur)
    if (bestAction === this.stableAction && confidence >= HOLD_MIN_CONFIDENCE) {
      this.candidateAction = bestAction;
      this.candidateCount = STABLE_FRAMES;
      this.ambiguousFrames = 0;
      return this.stableAction;
    }

    const instantThreshold = INSTANT_THRESHOLDS[bestAction] ?? 0.72;
    if (confidence >= instantThreshold) {
      // Zero-delay Frame-1 instant switch!
      this.stableAction = bestAction;
      this.candidateAction = bestAction;
      this.candidateCount = STABLE_FRAMES;
      this.ambiguousFrames = 0;
      return this.stableAction;
    }

    if (confidence >= FALLBACK_CONFIDENCE) {
      this.ambiguousFrames = 0;
      if (bestAction === this.candidateAction) {
        this.candidateCount += 1;
      } else {
        this.candidateAction = bestAction;
        this.candidateCount = 1;
      }
      if (this.candidateCount >= STABLE_FRAMES) {
        this.stableAction = bestAction;
      }
      return this.stableAction;
    }

    // Very blurry/uncertain frame (< 56%): tolerate 1 frame of motion blur without dropping hold;
    // return to neutral run if 2 consecutive frames remain uncertain.
    this.ambiguousFrames += 1;
    this.candidateAction = null;
    this.candidateCount = 0;
    if (this.ambiguousFrames >= STABLE_FRAMES) {
      this.stableAction = ACTION_RUN;
    }
    return this.stableAction;
  }
}

export function classifyCameraError(err: unknown): CameraErrorInfo {
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const name = err instanceof Error ? err.name : 'Error';
  const rawMsg = err instanceof Error ? err.message : String(err);
  const combined = `${name} ${rawMsg}`.toLowerCase();

  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      code: 'NO_MEDIA_DEVICES',
      message: 'Trình duyệt hiện tại không hỗ trợ API webcam (hoặc trang chưa chạy qua HTTPS).',
      hint: 'Hãy mở bằng Chrome/Edge bản mới nhất qua đường dẫn HTTPS.',
      inIframe,
    };
  }

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'SecurityError' ||
    combined.includes('permission') ||
    combined.includes('denied') ||
    combined.includes('not allowed')
  ) {
    return {
      code: name,
      message: inIframe
        ? 'Khung xem trước (iframe) đang chặn quyền truy cập webcam.'
        : 'Trình duyệt từ chối quyền truy cập webcam.',
      hint: inIframe
        ? 'Hãy bấm nút "Mở game ở tab riêng" bên dưới (hoặc tải lại trang) để trình duyệt cấp quyền webcam trực tiếp.'
        : 'Kiểm tra biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Camera → tải lại trang.',
      inIframe,
    };
  }

  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    name === 'AbortError' ||
    combined.includes('in use') ||
    combined.includes('could not start video')
  ) {
    return {
      code: name,
      message: 'Webcam đang bị ứng dụng khác chiếm dụng hoặc bị Windows/macOS chặn.',
      hint: 'Hãy tắt Zoom, Meet, OBS hoặc tab khác đang dùng camera, và kiểm tra Cài đặt Quyền riêng tư Camera của máy tính.',
      inIframe,
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: name,
      message: 'Không tìm thấy thiết bị webcam nào kết nối với máy tính.',
      hint: 'Kiểm tra dây cắm webcam USB hoặc bật camera trong Device Manager / System Settings.',
      inIframe,
    };
  }

  return {
    code: name,
    message: `Không thể khởi động Camera AI (${name}: ${rawMsg}).`,
    hint: 'Kiểm tra kết nối mạng (để tải MediaPipe) hoặc thử chọn camera khác / mở ở tab mới.',
    inIframe,
  };
}

/**
 * Ultra-low-latency desktop & mobile webcam runner using the team's exact V2 6-class window.GESTURE_WEIGHTS
 * (42 -> 128 -> 64 -> 6) with 60fps requestVideoFrameCallback capture, numHands=1 ROI tracking,
 * zero-frame instant action classification, and synchronous input controller push.
 */
export class RobustGestureBrain {
  private handLandmarker: {
    detectForVideo: (image: HTMLCanvasElement, timestampMs: number) => MediaPipeResult;
    close?: () => void;
  } | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private running = false;
  private stage: CameraStage = 'idle';
  private rafId = 0;
  private vfcId = 0;
  private lastVideoTime = -1;
  private lastDetectTimestamp = -1;
  private lastInferRunAt = 0;
  private avgInferMs = 8;
  private inferFrameReady = false;
  private inferFrameMirrored = true;
  private controlHand: ControlHand = 'Right';
  private activeDeviceId: string | undefined = undefined;

  // Cached 4:3 crop rectangle for zero-overhead mirrored/inverted blit into inferCanvas
  private cachedVideoW = 0;
  private cachedVideoH = 0;
  private cropX = 0;
  private cropY = 0;
  private cropW = 0;
  private cropH = 0;

  // Tracked control-hand wrist to survive 1-frame MediaPipe handedness flickers during fast finger snaps
  private lastRightHandAt = 0;
  private lastRightWristX = 0.5;
  private lastRightWristY = 0.5;

  private filter = new FastGestureFilter();

  private onUpdate: ((state: GestureBrainState) => void) | null = null;
  private onStageChange: ((stage: CameraStage) => void) | null = null;
  private immediateSubscribers = new Set<(state: GestureBrainState) => void>();
  private subscribers = new Set<(state: GestureBrainState) => void>();
  private flatWeights: FlattenedWeights | null = null;

  private inferCanvas: HTMLCanvasElement | null = null;
  private inferPen: CanvasRenderingContext2D | null = null;

  private state: GestureBrainState = {
    ready: false,
    handFound: false,
    className: '',
    classIndex: -1,
    confidence: 0,
    probabilities: [],
    action: ACTION_RUN,
    actionName: 'run',
    landmarks: null,
  };

  constructor() {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = INFER_WIDTH;
      canvas.height = INFER_HEIGHT;
      const pen = canvas.getContext('2d', {
        alpha: false,
        desynchronized: true,
        willReadFrequently: false,
      });
      if (pen) {
        // Permanent horizontal mirror transform — avoids save/translate/scale/restore every frame
        pen.setTransform(-1, 0, 0, 1, INFER_WIDTH, 0);
      }
      this.inferCanvas = canvas;
      this.inferPen = pen;
    }
  }

  public getStage(): CameraStage {
    return this.stage;
  }

  public getState(): GestureBrainState {
    return this.state;
  }

  public getControlHand(): ControlHand {
    return this.controlHand;
  }

  /**
   * Switches seamlessly between Right hand (original) and Left hand (horizontally inverted AI frame)
   * with zero camera restart or model reload.
   */
  public setControlHand(hand: ControlHand): void {
    if (this.controlHand === hand) return;
    this.controlHand = hand;
    // Force transform refresh on next infer frame and clear previous hand lock
    this.cachedVideoW = 0;
    this.cachedVideoH = 0;
    this.lastRightHandAt = 0;
    this.filter.reset();
    this.state.handFound = false;
    this.state.className = '';
    this.state.classIndex = -1;
    this.state.confidence = 0;
    this.state.probabilities = [];
    this.state.landmarks = null;
    this.state.action = ACTION_RUN;
    this.state.actionName = 'run';
    this.emitUpdate();
  }

  /**
   * High-priority synchronous subscriber called FIRST the microsecond inference completes,
   * before any UI/preview DOM work — ensures zero-latency gameplay input latching.
   */
  public subscribeImmediate(listener: (state: GestureBrainState) => void): () => void {
    this.immediateSubscribers.add(listener);
    return () => {
      this.immediateSubscribers.delete(listener);
    };
  }

  /** Subscribes a lightweight UI widget directly to gesture updates without re-rendering App. */
  public subscribe(listener: (state: GestureBrainState) => void): () => void {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  }

  private emitUpdate(): void {
    for (const sub of this.immediateSubscribers) {
      sub(this.state);
    }
    this.onUpdate?.(this.state);
    for (const sub of this.subscribers) {
      sub(this.state);
    }
  }

  /** Returns current video playback timestamp so preview canvases skip duplicate frames. */
  public getVideoTime(): number {
    const v = this.video;
    return v && v.readyState >= 2 ? v.currentTime : -1;
  }

  public getCameraCanvas(): HTMLCanvasElement | null {
    return this.inferCanvas;
  }

  /**
   * Reuses inferCanvas for live preview while ALWAYS presenting a natural mirror view to the player
   * (even when Left-hand mode un-mirrors inferCanvas for the AI model).
   */
  public drawCachedPreview(ctx: CanvasRenderingContext2D, targetW: number, targetH: number): boolean {
    if (this.inferFrameReady && this.inferCanvas) {
      if (this.inferFrameMirrored) {
        ctx.drawImage(this.inferCanvas, 0, 0, targetW, targetH);
      } else {
        ctx.save();
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(this.inferCanvas, 0, 0, targetW, targetH);
        ctx.restore();
      }
      return true;
    }
    return this.drawLiveVideoMirrored(ctx, targetW, targetH);
  }

  /**
   * Fast crop-blit into inferCanvas using cached source rect & orientation transform:
   * - Right-hand mode: mirrored horizontally (matches training orientation).
   * - Left-hand mode: un-mirrored (horizontally inverted vs Right-hand mode so a physical left hand
   *   matches the right-hand-trained MediaPipe + GestureNet pipeline identically).
   */
  private drawInferFrame(): boolean {
    const video = this.video;
    const pen = this.inferPen;
    if (!video || !pen || video.readyState < 2) return false;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw <= 0 || vh <= 0) return false;

    const mirrorForAi = shouldMirrorInferFrame(this.controlHand);

    if (vw !== this.cachedVideoW || vh !== this.cachedVideoH || this.inferFrameMirrored !== mirrorForAi) {
      this.cachedVideoW = vw;
      this.cachedVideoH = vh;
      const targetRatio = INFER_WIDTH / INFER_HEIGHT;
      let sw = vw;
      let sh = vh;
      if (vw / vh > targetRatio) {
        sw = vh * targetRatio;
      } else {
        sh = vw / targetRatio;
      }
      this.cropX = (vw - sw) * 0.5;
      this.cropY = (vh - sh) * 0.5;
      this.cropW = sw;
      this.cropH = sh;
      if (mirrorForAi) {
        pen.setTransform(-1, 0, 0, 1, INFER_WIDTH, 0);
      } else {
        pen.setTransform(1, 0, 0, 1, 0, 0);
      }
    }

    pen.drawImage(video, this.cropX, this.cropY, this.cropW, this.cropH, 0, 0, INFER_WIDTH, INFER_HEIGHT);
    this.inferFrameMirrored = mirrorForAi;
    this.inferFrameReady = true;
    return true;
  }

  /** Draws live mirrored 4:3 webcam video directly onto target preview canvas. */
  public drawLiveVideoMirrored(ctx: CanvasRenderingContext2D, targetW: number, targetH: number): boolean {
    const video = this.video;
    if (!video || video.readyState < 2) return false;
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    if (videoWidth <= 0 || videoHeight <= 0) return false;

    const targetRatio = targetW / targetH;
    let sourceWidth = videoWidth;
    let sourceHeight = videoHeight;
    if (videoWidth / videoHeight > targetRatio) {
      sourceWidth = videoHeight * targetRatio;
    } else {
      sourceHeight = videoWidth / targetRatio;
    }
    const sourceX = (videoWidth - sourceWidth) / 2;
    const sourceY = (videoHeight - sourceHeight) / 2;

    ctx.save();
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, targetW, targetH);
    ctx.restore();
    return true;
  }

  public getActiveDeviceId(): string | undefined {
    return this.activeDeviceId;
  }

  public async listCameras(): Promise<CameraDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
    } catch {
      return [];
    }
  }

  private setStage(next: CameraStage): void {
    this.stage = next;
    this.onStageChange?.(next);
  }

  private findControlHandFast(result: MediaPipeResult, now: number): HandLandmark[] | null {
    const landmarksList = result.landmarks;
    if (!landmarksList || landmarksList.length === 0) return null;
    const handednessList = result.handedness ?? result.handednesses;

    // 1. Exact control hand match (supports both Right-hand and inverted-image Left-hand modes)
    if (handednessList) {
      for (let i = 0; i < landmarksList.length; i++) {
        const rawLabel = handednessList[i]?.[0]?.categoryName;
        if (!rawLabel) continue;
        if (isTargetControlHand(rawLabel, this.controlHand)) {
          const lm = landmarksList[i];
          const wrist = lm[WRIST];
          if (wrist) {
            this.lastRightHandAt = now;
            this.lastRightWristX = wrist.x;
            this.lastRightWristY = wrist.y;
          }
          return lm;
        }
      }
    }

    // 2. Handedness-flicker guard: if MediaPipe briefly mislabels the actively tracked right hand
    //    during a fast finger snap, keep tracking it seamlessly instead of dropping a frame!
    if (now - this.lastRightHandAt <= HAND_FLICKER_GRACE_MS) {
      let bestLm: HandLandmark[] | null = null;
      let bestDistSq = HAND_FLICKER_MAX_DIST * HAND_FLICKER_MAX_DIST;
      for (let i = 0; i < landmarksList.length; i++) {
        const lm = landmarksList[i];
        const wrist = lm[WRIST];
        if (!wrist) continue;
        const dx = wrist.x - this.lastRightWristX;
        const dy = wrist.y - this.lastRightWristY;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          bestLm = lm;
        }
      }
      if (bestLm) {
        const wrist = bestLm[WRIST];
        this.lastRightHandAt = now;
        this.lastRightWristX = wrist.x;
        this.lastRightWristY = wrist.y;
        return bestLm;
      }
    }

    return null;
  }

  private async acquireStream(deviceId?: string): Promise<MediaStream> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Trình duyệt không hỗ trợ navigator.mediaDevices.getUserMedia');
    }

    // Request up to 60fps at compact 320x240 for minimal USB/driver capture latency, with graceful 30fps fallback
    const attempts: MediaStreamConstraints[] = deviceId
      ? [
          {
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: CAMERA_WIDTH, max: 640 },
              height: { ideal: CAMERA_HEIGHT, max: 480 },
              frameRate: { ideal: 60, min: 30 },
            },
            audio: false,
          },
          {
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: CAMERA_WIDTH, max: 640 },
              height: { ideal: CAMERA_HEIGHT, max: 480 },
              frameRate: { ideal: 30 },
            },
            audio: false,
          },
          { video: { deviceId: { ideal: deviceId } }, audio: false },
          { video: true, audio: false },
        ]
      : [
          {
            video: {
              width: { ideal: CAMERA_WIDTH, max: 640 },
              height: { ideal: CAMERA_HEIGHT, max: 480 },
              frameRate: { ideal: 60, min: 30 },
              facingMode: { ideal: 'user' },
            },
            audio: false,
          },
          {
            video: {
              width: { ideal: CAMERA_WIDTH, max: 640 },
              height: { ideal: CAMERA_HEIGHT, max: 480 },
              frameRate: { ideal: 30 },
              facingMode: { ideal: 'user' },
            },
            audio: false,
          },
          { video: { width: { ideal: CAMERA_WIDTH }, height: { ideal: CAMERA_HEIGHT } }, audio: false },
          { video: true, audio: false },
        ];

    let lastError: unknown = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        lastError = err;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          throw err;
        }
      }
    }
    throw lastError ?? new Error('Không thể mở luồng video từ webcam');
  }

  private async ensureHandLandmarker(): Promise<void> {
    if (this.handLandmarker) return;

    const mediapipe = await import(/* @vite-ignore */ MEDIAPIPE_URL);
    const vision = await mediapipe.FilesetResolver.forVisionTasks(WASM_URL);

    // numHands: 1 is a massive latency win: once 1 hand is tracked, MediaPipe skips the
    // full-frame Palm Detector CNN on every frame and runs ONLY the ultra-fast cropped ROI tracker (~2-5ms GPU)!
    const commonOpts = {
      runningMode: 'VIDEO' as const,
      numHands: 1,
      minHandDetectionConfidence: 0.4,
      minHandPresenceConfidence: 0.38,
      minTrackingConfidence: 0.35,
    };

    try {
      this.handLandmarker = await mediapipe.HandLandmarker.createFromOptions(vision, {
        ...commonOpts,
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
      });
    } catch {
      this.handLandmarker = await mediapipe.HandLandmarker.createFromOptions(vision, {
        ...commonOpts,
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'CPU' },
      });
    }

    // Pre-warm GPU shaders / WASM pipeline on inferCanvas so the very first real gesture has zero cold-start stall
    if (this.handLandmarker && this.inferCanvas) {
      try {
        const ts = Math.max(this.lastDetectTimestamp + 1, Math.floor(performance.now()));
        this.lastDetectTimestamp = ts;
        this.handLandmarker.detectForVideo(this.inferCanvas, ts);
      } catch {
        // Ignore warm-up errors
      }
    }
  }

  public async start(options?: {
    deviceId?: string;
    onUpdate?: (state: GestureBrainState) => void;
    onStageChange?: (stage: CameraStage) => void;
  }): Promise<void> {
    this.stop();

    this.onUpdate = options?.onUpdate ?? null;
    this.onStageChange = options?.onStageChange ?? null;

    if (!window.GESTURE_WEIGHTS) {
      throw new Error('Chưa nạp file trọng số gesture_weights.js.');
    }

    // Pre-flatten MLP weights into contiguous Float32Arrays upfront (zero first-frame stall)
    const weights = window.GESTURE_WEIGHTS as unknown as NetworkWeights;
    if (!this.flatWeights || this.flatWeights.source !== weights) {
      this.flatWeights = buildFlattenedWeights(weights);
    }

    this.setStage('requesting_camera');
    const stream = await this.acquireStream(options?.deviceId);
    this.stream = stream;

    const track = stream.getVideoTracks()[0];
    this.activeDeviceId = track?.getSettings?.().deviceId ?? options?.deviceId;

    const video = document.createElement('video');
    video.setAttribute('playsinline', 'true');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    video.srcObject = stream;
    this.video = video;

    // Start loading MediaPipe in parallel with video stream first-frame decode
    const landmarkerPromise = this.ensureHandLandmarker();

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => resolve(), 3000);
      const onReady = () => {
        window.clearTimeout(timer);
        video.removeEventListener('loadeddata', onReady);
        video.removeEventListener('error', onErr);
        resolve();
      };
      const onErr = () => {
        window.clearTimeout(timer);
        video.removeEventListener('loadeddata', onReady);
        video.removeEventListener('error', onErr);
        reject(new Error('Luồng video webcam gặp lỗi khi phát'));
      };
      if (video.readyState >= 2) {
        window.clearTimeout(timer);
        resolve();
      } else {
        video.addEventListener('loadeddata', onReady);
        video.addEventListener('error', onErr);
      }
      video.play().catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
    });

    this.running = true;
    this.lastVideoTime = -1;
    this.lastInferRunAt = 0;
    this.avgInferMs = 8;
    this.cachedVideoW = 0;
    this.cachedVideoH = 0;
    this.lastRightHandAt = 0;
    this.filter.reset();
    this.state.ready = false;

    this.setStage('loading_ai');

    try {
      await landmarkerPromise;
    } catch (err) {
      this.stop();
      throw err;
    }

    if (!this.running) return;

    this.state.ready = true;
    this.setStage('ready');
    this.emitUpdate();
    this.scheduleNextFrame();
  }

  public stop(): void {
    this.running = false;
    this.inferFrameReady = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.vfcId && this.video?.cancelVideoFrameCallback) {
      this.video.cancelVideoFrameCallback(this.vfcId);
      this.vfcId = 0;
    }
    this.cachedVideoW = 0;
    this.cachedVideoH = 0;
    this.lastRightHandAt = 0;
    this.filter.reset();
    this.state = {
      ready: false,
      handFound: false,
      className: '',
      classIndex: -1,
      confidence: 0,
      probabilities: [],
      action: ACTION_RUN,
      actionName: 'run',
      landmarks: null,
    };
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.setStage('idle');
    this.emitUpdate();
  }

  private scheduleNextFrame(): void {
    if (!this.running || !this.video) return;
    if (typeof this.video.requestVideoFrameCallback === 'function') {
      // Fires immediately the exact millisecond a fresh webcam frame arrives (zero rAF polling wait!)
      this.vfcId = this.video.requestVideoFrameCallback(this.onVideoFrame);
    } else {
      this.rafId = window.requestAnimationFrame(this.loop);
    }
  }

  private shouldRunInfer(now: number): boolean {
    // Zero artificial throttle on normal GPU/fast-CPU devices (avgInferMs <= 24ms -> 0ms cooldown!).
    // Only apply a tiny safety valve on very slow CPU-only devices so the 60fps game loop never stalls.
    if (this.avgInferMs <= 24) return true;
    const safetyGapMs = Math.min(42, this.avgInferMs * 1.15 - 12);
    return now - this.lastInferRunAt >= safetyGapMs;
  }

  private onVideoFrame = (now: number, metadata: VideoFrameCallbackMetadata): void => {
    this.vfcId = 0;
    if (!this.running) return;
    if (metadata.mediaTime !== this.lastVideoTime && this.shouldRunInfer(now)) {
      this.lastVideoTime = metadata.mediaTime;
      this.detect(now);
    }
    this.scheduleNextFrame();
  };

  private loop = (now: number): void => {
    this.rafId = 0;
    if (!this.running) return;
    if (this.video && this.video.readyState >= 2) {
      if (this.video.currentTime !== this.lastVideoTime && this.shouldRunInfer(now)) {
        this.lastVideoTime = this.video.currentTime;
        this.detect(now);
      }
    }
    this.scheduleNextFrame();
  };

  private detect(now: number): void {
    if (!this.handLandmarker || !this.inferCanvas || !window.GESTURE_WEIGHTS) return;
    if (!this.drawInferFrame()) return;

    const ts = Math.max(this.lastDetectTimestamp + 1, Math.floor(now));
    this.lastDetectTimestamp = ts;

    const t0 = performance.now();
    let result: MediaPipeResult;
    try {
      result = this.handLandmarker.detectForVideo(this.inferCanvas, ts);
    } catch {
      return;
    }
    const dur = performance.now() - t0;
    this.avgInferMs = this.avgInferMs * 0.75 + dur * 0.25;
    this.lastInferRunAt = now;

    const landmarks = this.findControlHandFast(result, now);

    if (landmarks === null) {
      this.state.handFound = false;
      this.state.className = '';
      this.state.classIndex = -1;
      this.state.confidence = 0;
      this.state.probabilities = [];
      this.state.landmarks = null;

      const nextAction = this.filter.update(false, ACTION_RUN, 1);
      this.state.action = nextAction;
      this.state.actionName = ACTION_NAMES[nextAction];
      this.emitUpdate();
      return;
    }

    const weights = window.GESTURE_WEIGHTS as unknown as NetworkWeights;
    if (!this.flatWeights || this.flatWeights.source !== weights) {
      this.flatWeights = buildFlattenedWeights(weights);
    }
    const probabilities = predictProbabilitiesFast(landmarks, this.flatWeights);
    let bestIndex = 0;
    for (let i = 1; i < probabilities.length; i++) {
      if (probabilities[i] > probabilities[bestIndex]) {
        bestIndex = i;
      }
    }
    const confidence = probabilities[bestIndex];
    const bestAction = CLASS_ACTIONS[bestIndex] ?? ACTION_RUN;
    const nextAction = this.filter.update(true, bestAction, confidence);

    this.state.handFound = true;
    this.state.className = CLASS_NAMES[bestIndex] ?? '';
    this.state.classIndex = bestIndex;
    this.state.confidence = confidence;
    this.state.probabilities = probabilities;
    this.state.landmarks = landmarks;
    this.state.action = nextAction;
    this.state.actionName = ACTION_NAMES[nextAction];
    this.emitUpdate();
  }
}

export const gestureBrainEngine = new RobustGestureBrain();
