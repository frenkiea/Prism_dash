import { memo, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  Home,
  Lock,
  Pause,
  RotateCcw,
  Shield,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { drawLiveCameraWithSkeleton, getActionAccentColor } from '../game/handOverlay';
import { GESTURE_CLASS_NAMES } from '../game/gestureController';
import { CUBE_SKINS } from '../game/levels';
import { gestureBrainEngine, type CameraStage, type ControlHand } from '../game/robustGestureBrain';
import type { CubeSkin, GestureActionCode, GestureBrainState, LevelDefinition } from '../game/types';
import { CubeSkinPreview } from './CubeSkinPreview';

function getActionLabel(cameraStage: CameraStage, activeAction: GestureActionCode): string {
  if (cameraStage === 'loading_ai') return 'ĐANG TẢI AI...';
  switch (activeAction) {
    case 5:
      return 'TIẾP TỤC';
    case 4:
      return 'TẠM DỪNG';
    case 3:
      return 'LÉP XUỐNG';
    case 2:
      return 'NHẢY 2 LẦN';
    case 1:
      return 'NHẢY';
    default:
      return 'CHẠY';
  }
}

const LiveAIDock = memo(function LiveAIDock({
  cameraStage,
  controlHand,
  aiDockExpanded,
  onSelectControlHand,
  onToggleAIDock,
}: {
  cameraStage: CameraStage;
  controlHand: ControlHand;
  aiDockExpanded: boolean;
  onSelectControlHand: (hand: ControlHand) => void;
  onToggleAIDock: () => void;
}) {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const headerActionRef = useRef<HTMLSpanElement | null>(null);
  const headerConfRef = useRef<HTMLSpanElement | null>(null);
  const overlayClassRef = useRef<HTMLSpanElement | null>(null);
  const overlayActionRef = useRef<HTMLSpanElement | null>(null);
  const probNameRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const probPctRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const probBarRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Apply gesture probabilities & labels directly to DOM refs (zero React re-renders!)
  useEffect(() => {
    const apply = (st: GestureBrainState) => {
      const action = st.action ?? 0;
      const accent = getActionAccentColor(action);
      const label = getActionLabel(cameraStage, action);

      if (headerActionRef.current) {
        headerActionRef.current.textContent = label;
        headerActionRef.current.style.color = accent;
      }
      if (headerConfRef.current) {
        headerConfRef.current.textContent = st.handFound
          ? `${Math.round((st.confidence || 0) * 100)}%`
          : '---';
      }
      if (overlayClassRef.current) {
        overlayClassRef.current.textContent =
          cameraStage === 'loading_ai'
            ? 'Đang tải MediaPipe...'
            : st.handFound && st.className
              ? st.className
              : controlHand === 'Left'
                ? 'Không thấy tay trái'
                : 'Không thấy tay phải';
      }
      if (overlayActionRef.current) {
        overlayActionRef.current.textContent = label;
        overlayActionRef.current.style.color = accent;
      }

      for (let i = 0; i < GESTURE_CLASS_NAMES.length; i++) {
        const prob = st.probabilities?.[i] ?? 0;
        const pct = Math.round(prob * 100);
        const isBest = Boolean(st.handFound && st.classIndex === i);
        const barColor = getActionAccentColor(i as GestureActionCode);

        const nameEl = probNameRefs.current[i];
        if (nameEl) {
          nameEl.style.color = isBest ? '#ffffff' : '';
          nameEl.style.fontWeight = isBest ? '700' : '';
        }
        const pctEl = probPctRefs.current[i];
        if (pctEl) {
          pctEl.textContent = `${pct}%`;
          pctEl.style.color = isBest ? barColor : '';
          pctEl.style.fontWeight = isBest ? '700' : '';
        }
        const barEl = probBarRefs.current[i];
        if (barEl) {
          barEl.style.transform = `scaleX(${Math.max(0, Math.min(1, prob))})`;
        }
      }
      if (aiDockExpanded && miniCanvasRef.current) {
        drawLiveCameraWithSkeleton(miniCanvasRef.current, st.landmarks, st.action, false);
      }
    };

    apply(gestureBrainEngine.getState());
    let lastUpdate = 0;
    let lastAction: GestureActionCode = gestureBrainEngine.getState().action ?? 0;
    return gestureBrainEngine.subscribe((st) => {
      const now = performance.now();
      const actionChanged = st.action !== lastAction;
      if (!actionChanged && now - lastUpdate < 40) return;
      lastAction = st.action;
      lastUpdate = now;
      apply(st);
    });
  }, [cameraStage, controlHand, aiDockExpanded]);

  // Only poll preview at ~11fps while MediaPipe is still loading (before subscribe ticks begin)
  useEffect(() => {
    if (!aiDockExpanded || cameraStage !== 'loading_ai') return;
    const id = window.setInterval(() => {
      const target = miniCanvasRef.current;
      if (target) {
        const st = gestureBrainEngine.getState();
        drawLiveCameraWithSkeleton(target, st.landmarks, st.action, false);
      }
    }, 90);
    return () => window.clearInterval(id);
  }, [aiDockExpanded, cameraStage]);

  const initialLabel = getActionLabel(cameraStage, 0);

  return (
    <div className="pointer-events-auto ml-auto glass-hud prism-rim-cyan rounded-2xl border-[#00f0ff]/40 w-[228px] sm:w-[256px] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-white/[0.04] border-b border-white/10 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAIDock();
          }}
          className="flex-1 flex items-center justify-between text-left cursor-pointer min-w-0"
        >
          <span
            ref={headerActionRef}
            className="font-mono-num text-[11px] font-extrabold truncate"
            style={{ color: '#2ceaa3' }}
          >
            {initialLabel}
          </span>
          <span className="flex items-center gap-1 font-mono-num text-[10px] text-[#cbd5e1] shrink-0">
            <span ref={headerConfRef}>---</span>
            {aiDockExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onSelectControlHand(controlHand === 'Right' ? 'Left' : 'Right');
          }}
          title={
            controlHand === 'Left'
              ? 'Đang dùng Tay trái (đảo ảnh AI) — bấm để đổi sang Tay phải'
              : 'Đang dùng Tay phải — bấm để đổi sang Tay trái (đảo ảnh AI)'
          }
          className="rounded-full px-2 py-0.5 bg-[#060c1d]/90 border border-[#00f0ff]/45 hover:border-[#00f0ff] font-mono-num text-[9.5px] font-bold text-[#7dd3fc] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          {controlHand === 'Left' ? 'TRÁI' : 'PHẢI'}
        </button>
      </div>

      {aiDockExpanded && (
        <div className="p-2.5">
          <div className="relative aspect-[4/3] w-full rounded-xl bg-[#040814] border border-white/12 overflow-hidden">
            <canvas
              ref={miniCanvasRef}
              width={192}
              height={144}
              className="h-full w-full block"
            />
            <span aria-hidden="true" className="pointer-events-none absolute left-1.5 top-1.5 h-2.5 w-2.5 border-l-2 border-t-2 border-[#00f0ff]/65 rounded-tl-sm" />
            <span aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1.5 h-2.5 w-2.5 border-r-2 border-t-2 border-[#00f0ff]/65 rounded-tr-sm" />
            <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between rounded-lg bg-[#050a18]/85 backdrop-blur-sm px-2 py-0.5 text-[10px] font-mono-num">
              <span ref={overlayClassRef} className="truncate text-[#e2f2ff]">
                {cameraStage === 'loading_ai'
                  ? 'Đang tải MediaPipe...'
                  : controlHand === 'Left'
                    ? 'Không thấy tay trái'
                    : 'Không thấy tay phải'}
              </span>
              <span ref={overlayActionRef} style={{ color: '#2ceaa3' }} className="font-bold">
                {initialLabel}
              </span>
            </div>
          </div>

          {/* Compact 6-class softmax probabilities (GPU scaleX transform via refs) */}
          <div className="mt-2 grid grid-cols-2 gap-x-2.5 gap-y-1.5">
            {GESTURE_CLASS_NAMES.map((name, i) => {
              const barColor = getActionAccentColor(i as GestureActionCode);
              return (
                <div key={name} className="text-[9.5px] font-mono-num">
                  <div className="flex justify-between gap-1 text-[#94a3b8]">
                    <span
                      ref={(el) => {
                        probNameRefs.current[i] = el;
                      }}
                      className="truncate"
                    >
                      {name}
                    </span>
                    <span
                      ref={(el) => {
                        probPctRefs.current[i] = el;
                      }}
                    >
                      0%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#122040] mt-0.5 overflow-hidden">
                    <div
                      ref={(el) => {
                        probBarRefs.current[i] = el;
                      }}
                      className="h-full w-full rounded-full origin-left will-change-transform"
                      style={{
                        transform: 'scaleX(0)',
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

interface GameHudProps {
  level: LevelDefinition;
  attempts: number;
  coinsCollected: number;
  runTotalCoins: number;
  walletCoins: number;
  ammo: number;
  energyOrbs: number;
  energyReady: boolean;
  invincibleActive: boolean;
  titanFormActive?: boolean;
  kamehamehaActive: boolean;
  hollowPurpleActive: boolean;
  equippedSkin: CubeSkin;
  muted: boolean;
  cameraStage: CameraStage;
  controlHand: ControlHand;
  aiDockExpanded: boolean;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  progressTextRef: React.RefObject<HTMLSpanElement | null>;
  energyFillRef: React.RefObject<HTMLDivElement | null>;
  energyTextRef: React.RefObject<HTMLSpanElement | null>;
  pauseHoldBoxRef: React.RefObject<HTMLButtonElement | null>;
  pauseHoldBarRef: React.RefObject<HTMLDivElement | null>;
  isTraining?: boolean;
  obstaclesDestroyed?: number;
  unlockedSkinIds?: string[];
  onPause: () => void;
  onRestart: () => void;
  onExitTraining?: () => void;
  onSelectTrainingSkin?: (skinId: string) => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSelectControlHand: (hand: ControlHand) => void;
  onToggleAIDock: () => void;
  onFireKamehameha: () => void;
  onFireHollowPurple: () => void;
  onActivateInvincible: () => void;
}

export const GameHud = memo(function GameHud({
  level,
  attempts,
  coinsCollected,
  runTotalCoins,
  walletCoins,
  ammo,
  energyOrbs,
  energyReady,
  invincibleActive,
  titanFormActive = false,
  kamehamehaActive,
  hollowPurpleActive,
  equippedSkin,
  muted,
  cameraStage,
  controlHand,
  aiDockExpanded,
  progressBarRef,
  progressTextRef,
  energyFillRef,
  energyTextRef,
  pauseHoldBoxRef,
  pauseHoldBarRef,
  isTraining = false,
  obstaclesDestroyed = 0,
  unlockedSkinIds = [],
  onPause,
  onRestart,
  onExitTraining,
  onSelectTrainingSkin,
  onToggleMute,
  onToggleCamera,
  onSelectControlHand,
  onToggleAIDock,
  onFireKamehameha,
  onFireHollowPurple,
  onActivateInvincible,
}: GameHudProps) {
  const [skinBarOpen, setSkinBarOpen] = useState<boolean>(true);
  const cameraActive = cameraStage === 'loading_ai' || cameraStage === 'ready';
  const aiReady = cameraStage === 'ready';
  const aiBusy = cameraStage === 'requesting_camera' || cameraStage === 'loading_ai';

  const kit = equippedSkin.skills;
  const isArminColossalNow = equippedSkin.variant === 'armin' && (invincibleActive || titanFormActive);
  const isErenFoundingNow = equippedSkin.variant === 'eren' && invincibleActive;
  const isErenAttackNow = equippedSkin.variant === 'eren' && !invincibleActive && titanFormActive;
  const beamLabel = isArminColossalNow
    ? 'GIẪM MARLEY'
    : isErenFoundingNow
      ? 'TITAN VÔ TRI'
      : isErenAttackNow
        ? 'BÚA CHIẾN'
        : kit?.beamShort ?? 'KAMEHAMEHA';
  const beamFullName = isArminColossalNow
    ? 'Giẫm Đạp Marley'
    : isErenFoundingNow
      ? 'Triệu Hồi Titan Vô Tri'
      : isErenAttackNow
        ? 'Búa Chiến · Gai Đá'
        : kit?.beamName ?? 'Kamehameha';
  const orbLabel = kit?.orbShort ?? 'HƯ THỨC: TỬ';
  const orbFullName = kit?.orbName ?? 'Hư Thức: Tử';
  const formLabel = kit?.formShort ?? 'BẤT TỬ';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row: Left Telemetry Pill · Center Progress Capsule · Right Glass Utility Buttons */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left Translucent Telemetry Capsule */}
        <div className="glass-hud px-3.5 py-2 flex flex-col">
          {isTraining ? (
            <>
              <div className="flex items-center gap-1.5 font-mono-num text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-[#34d399]">
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                PHÒNG LUYỆN · BẤT TỬ
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span className="font-display text-base sm:text-lg font-extrabold text-white truncate max-w-[170px] sm:max-w-[230px]">
                  {equippedSkin.name}
                </span>
                <span className="font-mono-num text-xs sm:text-sm font-extrabold text-[#a7f3d0] tabular-nums whitespace-nowrap">
                  PHÁ {obstaclesDestroyed}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="font-mono-num text-[10px] sm:text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#7dd3fc]">
                {level.name}
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span className="font-mono-num text-lg sm:text-xl font-extrabold text-white tabular-nums">
                  LẦN {attempts}
                </span>
                <span
                  data-testid="hud-coins"
                  aria-label={`Xu lượt này ${coinsCollected}${level.isEndless ? '' : `/${runTotalCoins}`}, tổng ví ${walletCoins} xu`}
                  className="flex items-center gap-1 font-mono-num text-sm sm:text-base font-extrabold text-[#fde047] tabular-nums"
                >
                  <Coins className="h-4 w-4 shrink-0 text-[#facc15]" />
                  {level.isEndless ? coinsCollected : `${coinsCollected}/${runTotalCoins}`}
                  <span className="hidden sm:inline text-[11px] font-bold text-[#fde68a]/80">
                    · TÚI {walletCoins}
                  </span>
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Center Progress Capsule (60Hz mutated via DOM refs, zero React re-render) */}
        <div className="flex-1 max-w-[300px] sm:max-w-[390px] glass-hud px-3.5 py-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#94a3b8]">
              {level.isEndless ? 'KHOẢNG CÁCH' : 'TIẾN ĐỘ'}
            </span>
            <span
              ref={progressTextRef}
              data-testid="hud-progress"
              className="font-mono-num text-sm sm:text-base font-extrabold text-white"
            >
              {level.isEndless ? '0m' : '0%'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#050a18]/90 border border-[#00f0ff]/35 overflow-hidden p-[1px]">
            <div
              ref={progressBarRef}
              className="h-full w-full rounded-full origin-left will-change-transform bg-gradient-to-r from-[#00f0ff] via-[#38bdf8] to-[#a855f7] shadow-[0_0_12px_rgba(0,240,255,0.65)]"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>

        {/* Top-Right Compact Rounded Glass Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            disabled={aiBusy}
            title={aiReady ? 'Tắt Camera AI' : 'Bật Camera AI'}
            aria-label={aiReady ? 'Tắt Camera AI' : 'Bật Camera AI'}
            className={`glass-hud flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
              cameraActive
                ? 'border-[#2ceaa3]/80 text-[#34d399] shadow-[0_0_16px_rgba(44,234,163,0.28)]'
                : 'border-white/15 text-[#cbd5e1] hover:border-[#facc15] hover:text-[#fde047]'
            }`}
          >
            {cameraActive ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            title={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="glass-hud flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-white/15 text-[#e2f2ff] hover:border-[#00f0ff] hover:text-[#00f0ff] transition-all cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            title="Chơi lại (R)"
            aria-label="Chơi lại"
            className="glass-hud flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-white/15 text-[#e2f2ff] hover:border-[#facc15] hover:text-[#fde047] transition-all cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {isTraining && onExitTraining && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="exit-training-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                onExitTraining();
              }}
              title="Thoát phòng luyện về trang chủ"
              aria-label="Thoát phòng luyện"
              className="glass-hud flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border-[#2ceaa3]/55 hover:border-[#2ceaa3] px-3 font-mono-num text-[11px] font-extrabold text-[#a7f3d0] hover:text-white transition-all cursor-pointer whitespace-nowrap"
            >
              <Home className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">THOÁT</span>
            </button>
          )}

          <button
            ref={pauseHoldBoxRef}
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            title="Tạm dừng (P / Esc / Giữ ngón cái xuống 1s)"
            aria-label="Tạm dừng"
            className="glass-hud relative overflow-hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-white/15 text-[#e2f2ff] hover:border-[#00f0ff] hover:text-[#00f0ff] transition-all cursor-pointer"
          >
            <div
              ref={pauseHoldBarRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 origin-left will-change-transform bg-[#ff4d6d]"
              style={{ transform: 'scaleX(0)' }}
            />
            <Pause className="relative z-10 h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Right-Side Vertical Energy Capsule (Thanh Năng Lượng — 10s Bất Tử) */}
      <div className="flex justify-end my-auto py-2">
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-energy-bar"
          disabled={!energyReady || invincibleActive}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (energyReady && !invincibleActive) {
              onActivateInvincible();
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
          }}
          title={
            invincibleActive
              ? 'Đang kích hoạt Bất Tử 10 giây!'
              : energyReady
                ? 'Nhấn để kích hoạt Bất Tử 10 giây (hoặc phím B)'
                : `Nhặt cục năng lượng (${energyOrbs}/5) để kích hoạt Bất Tử 10 giây`
          }
          aria-label={
            invincibleActive
              ? 'Đang bất tử'
              : energyReady
                ? 'Kích hoạt bất tử 10 giây (phím B)'
                : `Thanh năng lượng ${energyOrbs} trên 5`
          }
          className={`pointer-events-auto glass-hud rounded-2xl w-[72px] sm:w-[80px] px-2 py-3 border flex flex-col items-center gap-1.5 font-mono-num transition-all select-none ${
            invincibleActive
              ? 'border-[#facc15] shadow-[0_0_28px_rgba(250,204,21,0.65)] cursor-default'
              : energyReady
                ? 'border-[#facc15] hover:brightness-110 shadow-[0_0_24px_rgba(52,211,153,0.62)] cursor-pointer'
                : 'border-[#34d399]/35 cursor-default'
          }`}
        >
          <Shield
            className={`h-4 w-4 shrink-0 ${
              invincibleActive
                ? 'text-[#fde047] fill-[#facc15]/40'
                : energyReady
                  ? 'text-[#facc15] fill-[#34d399]/40'
                  : 'text-[#34d399]'
            }`}
          />
          <span
            className={`text-[8.5px] sm:text-[9px] font-extrabold tracking-[0.08em] leading-none text-center ${
              invincibleActive || energyReady ? 'text-[#fef08a]' : 'text-[#6ee7b7]'
            }`}
          >
            {invincibleActive ? formLabel : 'NĂNG LƯỢNG'}
          </span>

          {/* Vertical 5-orb segmented liquid-energy gauge (60Hz mutated via energyFillRef) */}
          <div className="relative h-24 sm:h-32 w-5 rounded-full bg-[#040a16]/95 border border-white/18 overflow-hidden">
            <div
              ref={energyFillRef}
              className={`absolute inset-0 origin-bottom will-change-transform ${
                invincibleActive
                  ? 'bg-gradient-to-t from-[#f59e0b] via-[#facc15] to-[#fef9c3]'
                  : energyReady
                    ? 'bg-gradient-to-t from-[#059669] via-[#34d399] to-[#fef08a]'
                    : 'bg-gradient-to-t from-[#059669] to-[#34d399]'
              }`}
              style={{ transform: 'scaleY(0)' }}
            />
            {[20, 40, 60, 80].map((pct) => (
              <div
                key={pct}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 h-[1.5px] bg-[#040a16]/80"
                style={{ bottom: `${pct}%` }}
              />
            ))}
          </div>

          <span
            ref={energyTextRef}
            data-testid="hud-energy-text"
            className={`text-[11px] sm:text-xs font-extrabold leading-none tabular-nums ${
              invincibleActive
                ? 'text-[#fef08a]'
                : energyReady
                  ? 'text-[#facc15]'
                  : 'text-white'
            }`}
          >
            0%
          </span>

          <span
            className={`text-[8.5px] font-extrabold leading-none tracking-tight whitespace-nowrap ${
              invincibleActive
                ? 'text-[#fde68a]'
                : energyReady
                  ? 'text-[#a7f3d0]'
                  : 'text-[#94a3b8]'
            }`}
          >
            {invincibleActive ? '10S KHIÊN' : energyReady ? 'BẤM [B]' : `${energyOrbs}/5 CỤC`}
          </span>
        </button>
      </div>

      {/* Bottom Row: Left Ki Ammo + Skills · Right Optional Compact AI Vision Corner Dock */}
      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-2">
          {/* Unlimited Ki Ammo Counter + [F] Beam & [Q] Ultimate */}
          <div className="pointer-events-auto flex flex-wrap items-stretch gap-2">
            <div
              data-testid="hud-ammo"
              aria-label={`Đạn Ki ${ammo} (không giới hạn)`}
              className={`glass-hud px-3 py-2 flex flex-col justify-center gap-1.5 transition-all ${
                hollowPurpleActive
                  ? 'border-[#e879f9] shadow-[0_0_22px_rgba(168,85,247,0.65)]'
                  : ammo >= 5
                    ? 'border-[#c084fc]/80 shadow-[0_0_18px_rgba(168,85,247,0.42)]'
                    : ammo >= 3
                      ? 'border-[#00f0ff]/80 shadow-[0_0_14px_rgba(0,229,255,0.28)]'
                      : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-3 font-mono-num text-[10px] font-extrabold tracking-[0.12em]">
                <span
                  className={
                    ammo >= 5 || hollowPurpleActive
                      ? 'text-[#d8b4fe]'
                      : ammo >= 3
                        ? 'text-[#38f9ff]'
                        : 'text-[#94a3b8]'
                  }
                >
                  ĐẠN KI
                </span>
                <span className="text-white tabular-nums flex items-center gap-1">
                  {isTraining ? (
                    <span className="text-[#34d399] font-black text-xs leading-none">∞ VÔ HẠN</span>
                  ) : (
                    <>
                      {ammo}
                      {ammo > 6 ? (
                        <span className="text-[9px] text-[#fde047]">+{ammo - 6}</span>
                      ) : (
                        <span className="text-[9px] text-[#64748b]">/∞</span>
                      )}
                    </>
                  )}
                </span>
              </div>

              {/* Two sleek 3-slot charge banks */}
              <div className="flex items-center gap-1.5">
                {[0, 1].map((bank) => {
                  const bankReady = ammo >= (bank + 1) * 3;
                  const purpleReady = ammo >= 5;
                  return (
                    <div
                      key={bank}
                      className={`flex items-center gap-1 rounded-lg px-1.5 py-1 border ${
                        purpleReady && bank === 1
                          ? 'border-[#c084fc]/75 bg-[#2e1065]/75'
                          : bankReady
                            ? 'border-[#00f0ff]/75 bg-[#0b2a4a]/80'
                            : 'border-white/10 bg-[#050b18]/80'
                      }`}
                    >
                      {[0, 1, 2].map((slot) => {
                        const idx = bank * 3 + slot;
                        const filled = idx < ammo;
                        const isPurpleTier = purpleReady && idx < 5;
                        return (
                          <span
                            key={slot}
                            className={`h-2.5 w-3.5 sm:w-4 rounded-sm transition-all duration-150 ${
                              filled
                                ? isPurpleTier
                                  ? 'bg-[#e9d5ff] shadow-[0_0_8px_#a855f7]'
                                  : bankReady
                                    ? 'bg-[#e0f2fe] shadow-[0_0_8px_#00f0ff]'
                                    : 'bg-[#00d8ff]'
                                : idx === 4
                                  ? 'bg-[#231942] border border-[#a855f7]/35'
                                  : 'bg-[#172542]'
                            }`}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-testid="fire-kamehameha"
              disabled={ammo < 3 || kamehamehaActive || hollowPurpleActive}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                if (ammo >= 3 && !kamehamehaActive && !hollowPurpleActive) {
                  onFireKamehameha();
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
              }}
              title={`Bắn ${beamFullName} (tốn 3 đạn · phá chướng ngại 20m) — Phím F / K / →`}
              aria-label={`Bắn ${beamFullName}`}
              className={`rounded-xl flex items-center gap-2 px-3.5 py-2 border font-mono-num text-xs font-extrabold tracking-wide transition-all ${
                kamehamehaActive
                  ? 'bg-[#e0f2fe] border-white text-[#041024] shadow-[0_0_26px_rgba(0,240,255,0.9)]'
                  : ammo >= 3 && !hollowPurpleActive
                    ? 'animate-cyan-ready bg-gradient-to-r from-[#00f0ff] to-[#38bdf8] hover:brightness-110 active:scale-[0.98] border-[#bae6fd] text-[#041024] cursor-pointer'
                    : 'glass-hud border-white/12 text-[#64748b] cursor-not-allowed'
              }`}
            >
              <Zap
                className={`h-4 w-4 shrink-0 ${
                  (ammo >= 3 && !hollowPurpleActive) || kamehamehaActive ? 'fill-current' : ''
                }`}
              />
              <div className="flex flex-col items-start leading-none">
                <span className="text-[11px] sm:text-xs font-extrabold whitespace-nowrap">
                  {kamehamehaActive
                    ? 'ĐANG BẮN!'
                    : isTraining
                      ? `${beamLabel} · ∞`
                      : ammo >= 3
                        ? `${beamLabel} ×${Math.floor(ammo / 3)}`
                        : beamLabel}
                </span>
                <span
                  className={`mt-0.5 text-[9.5px] font-bold whitespace-nowrap ${
                    (ammo >= 3 && !hollowPurpleActive) || kamehamehaActive
                      ? 'text-[#082f49]'
                      : 'text-[#64748b]'
                  }`}
                >
                  {kamehamehaActive
                    ? isArminColossalNow
                      ? 'NỔ QUANH CHÂN!'
                      : '20M PHÁ HỦY'
                    : ammo >= 3
                      ? isArminColossalNow
                        ? 'PHÍM F · NỔ CHÂN'
                        : 'PHÍM F · 20M'
                      : `CẦN ${3 - ammo} ĐẠN`}
                </span>
              </div>
            </button>

            {/* Button/Q Ultimate Giant Orb (5 bullets, 60m) */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="fire-hollow-purple"
              disabled={ammo < 5 || kamehamehaActive || hollowPurpleActive}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                if (ammo >= 5 && !kamehamehaActive && !hollowPurpleActive) {
                  onFireHollowPurple();
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
              }}
              title={`${orbFullName} (tốn 5 đạn · 60m) — Phím Q hoặc ngón cái lên`}
              aria-label={`Bắn ${orbFullName} (phím Q hoặc ngón cái lên)`}
              className={`rounded-xl relative overflow-hidden flex items-center gap-2 px-3.5 py-2 border font-mono-num text-xs font-extrabold tracking-wide transition-all ${
                hollowPurpleActive
                  ? 'bg-[#f5d0fe] border-white text-[#2e1065] shadow-[0_0_28px_rgba(192,132,252,0.95)]'
                  : ammo >= 5 && !kamehamehaActive
                    ? 'animate-violet-ready bg-gradient-to-r from-[#7c3aed] via-[#9333ea] to-[#c026d3] hover:brightness-110 active:scale-[0.98] border-[#e9d5ff] text-white cursor-pointer'
                    : 'glass-hud border-[#a855f7]/25 text-[#7c6f97] cursor-not-allowed'
              }`}
            >
              <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                <Sparkles
                  className={`h-4 w-4 ${
                    hollowPurpleActive
                      ? 'text-[#581c87]'
                      : ammo >= 5 && !kamehamehaActive
                        ? 'text-[#f5d0fe]'
                        : 'text-[#7c6f97]'
                  }`}
                />
              </span>
              <div className="flex flex-col items-start leading-none">
                <span className="text-[11px] sm:text-xs font-extrabold whitespace-nowrap tabular-nums">
                  {hollowPurpleActive
                    ? `${orbLabel}!`
                    : isTraining
                      ? `${orbLabel} · ∞`
                      : ammo >= 5
                        ? `${orbLabel} ×${Math.floor(ammo / 5)}`
                        : orbLabel}
                </span>
                <span
                  className={`mt-0.5 text-[9.5px] font-bold whitespace-nowrap ${
                    hollowPurpleActive
                      ? 'text-[#4c1d95]'
                      : ammo >= 5 && !kamehamehaActive
                        ? 'text-[#f3e8ff]'
                        : 'text-[#7c6f97]'
                  }`}
                >
                  {hollowPurpleActive
                    ? '60M · 3× XÓA SỔ'
                    : ammo >= 5
                      ? aiReady
                        ? 'PHÍM Q / NGÓN CÁI'
                        : 'PHÍM Q · 60M'
                      : `PHÍM Q · CẦN ${5 - ammo}`}
                </span>
              </div>
            </button>

            {isTraining && onSelectTrainingSkin && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="toggle-training-skins"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setSkinBarOpen((v) => !v);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                }}
                title="Mở/ẩn thanh đổi nhanh 15 nhân vật để test skill"
                className={`glass-hud flex items-center gap-1.5 rounded-xl px-3 py-2 border font-mono-num text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  skinBarOpen
                    ? 'border-[#2ceaa3] text-[#34d399]'
                    : 'border-[#2ceaa3]/40 text-[#a7f3d0] hover:border-[#2ceaa3]'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span>ĐỔI SKIN</span>
                {skinBarOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>

          {/* Live instant 15-skin trial bar inside Phòng Luyện Tập */}
          {isTraining && onSelectTrainingSkin && skinBarOpen && (
            <div
              data-testid="training-skin-bar"
              onPointerDown={(e) => e.stopPropagation()}
              className="glass-scroll pointer-events-auto max-w-[calc(100vw-24px)] sm:max-w-[760px] glass-hud rounded-xl border-[#2ceaa3]/35 px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto"
            >
              {CUBE_SKINS.map((sk) => {
                const active = sk.id === equippedSkin.id;
                const owned = unlockedSkinIds.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    tabIndex={-1}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onSelectTrainingSkin(sk.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                    }}
                    title={
                      sk.skills
                        ? `${sk.name} — [F] ${sk.skills.beamName} · [Q] ${sk.skills.orbName}${owned ? '' : ' (Dùng thử miễn phí)'}`
                        : `${sk.name} — [F] Kamehameha · [Q] Hư Thức: Tử`
                    }
                    className={`relative rounded-lg flex items-center gap-1.5 px-2.5 py-1 border text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-emerald-500/20 border-[#2ceaa3] text-white shadow-[0_0_12px_rgba(44,234,163,0.4)]'
                        : 'bg-[#081228]/85 border-white/10 text-[#94a3b8] hover:border-[#2ceaa3]/50 hover:text-white'
                    }`}
                  >
                    <CubeSkinPreview skin={sk} size={20} pose="idle" />
                    <span>{sk.name}</span>
                    {!owned && <Lock className="h-2.5 w-2.5 text-[#facc15]/80 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="hidden sm:inline-flex self-start rounded-full bg-[#050b1c]/68 backdrop-blur-sm border border-white/10 px-3 py-1 text-[10.5px] font-mono-num text-[#cbd5e1]/85">
            {isTraining
              ? `PHÒNG LUYỆN BẤT TỬ · F/K: ${beamFullName} (∞) · Q: ${orbFullName} (∞) · B: ${formLabel} 10s (∞) · Space: Nhảy · ↓: Lép · P: Dừng`
              : aiReady
                ? `AI ${controlHand === 'Left' ? 'TAY TRÁI' : 'TAY PHẢI'} · 1 ngón: Nhảy · 2 ngón: Nhảy đôi · Xòe tay: Lép · F: ${beamFullName} · Q: ${orbFullName} · B: Bất tử 10s`
                : `Space/↑: Nhảy · W/Shift: Nhảy đôi · ↓/S: Lép · F/K: ${beamFullName} · Q: ${orbFullName} · B: Bất tử 10s · P: Dừng`}
          </div>
        </div>

        {cameraActive && (
          <LiveAIDock
            cameraStage={cameraStage}
            controlHand={controlHand}
            aiDockExpanded={aiDockExpanded}
            onSelectControlHand={onSelectControlHand}
            onToggleAIDock={onToggleAIDock}
          />
        )}
      </div>
    </div>
  );
});
