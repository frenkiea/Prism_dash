import {
  ArrowRight,
  Backpack,
  Coins,
  Home,
  Play,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { LEVELS } from '../game/levels';
import type { ControlHand } from '../game/robustGestureBrain';
import type { GamePhase, LevelDefinition, RunSummary } from '../game/types';

interface StatusModalsProps {
  phase: GamePhase;
  level: LevelDefinition;
  summary: RunSummary | null;
  walletCoins: number;
  cameraActive?: boolean;
  controlHand?: ControlHand;
  resumeHoldBoxRef: React.RefObject<HTMLButtonElement | null>;
  resumeHoldBarRef: React.RefObject<HTMLDivElement | null>;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onGoTitle: () => void;
  onOpenAILab: () => void;
  onOpenInventory: () => void;
}

export function StatusModals({
  phase,
  level,
  summary,
  walletCoins,
  cameraActive = false,
  controlHand = 'Right',
  resumeHoldBoxRef,
  resumeHoldBarRef,
  onResume,
  onRestart,
  onNextLevel,
  onGoTitle,
  onOpenAILab,
  onOpenInventory,
}: StatusModalsProps) {
  if (phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#030714]/72 backdrop-blur-md p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Trò chơi đang tạm dừng"
      >
        <div className="glass-panel prism-rim-cyan w-full max-w-md p-6 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-40 w-72 rounded-full blur-3xl opacity-35"
            style={{ background: 'radial-gradient(circle, #00f0ff, transparent 70%)' }}
          />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#00f0ff]/12 border border-[#00f0ff]/35 px-3 py-1 font-mono-num text-[11px] font-bold uppercase tracking-[0.16em] text-[#7dd3fc]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff]" />
              TẠM DỪNG · {level.name}
            </div>
            <h2 className="mt-2.5 font-display text-3xl font-extrabold text-white tracking-tight">
              Nghỉ Nhịp Một Chút
            </h2>
            <p className="mt-1.5 text-sm text-[#94a3b8] leading-relaxed">
              {cameraActive
                ? 'Giữ ngón cái chỉ lên khoảng 1 giây để tiếp tục rảnh tay, hoặc bấm nút bên dưới.'
                : `Giữ bàn ${controlHand === 'Left' ? 'tay trái' : 'tay phải'} gọn trong khung hình để AI nhận diện chính xác nhất.`}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                ref={resumeHoldBoxRef}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResume();
                }}
                className="cta-prism-sheen relative rounded-xl flex items-center justify-center gap-2 bg-gradient-to-r from-[#00f0ff] via-[#38bdf8] to-[#22d3ee] hover:brightness-110 text-[#040a18] font-display font-extrabold text-base py-3 px-4 shadow-[0_10px_26px_rgba(0,240,255,0.34)] transition-all cursor-pointer"
              >
                <div
                  ref={resumeHoldBarRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 origin-left will-change-transform bg-[#a3e635]"
                  style={{ transform: 'scaleX(0)' }}
                />
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <Play className="h-4 w-4 fill-current" />
                  TIẾP TỤC CHƠI
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className="rounded-xl flex items-center justify-center gap-2 bg-white/[0.06] border border-white/15 hover:border-[#facc15]/80 hover:bg-amber-500/10 text-white hover:text-[#fde047] font-bold text-sm py-2.5 px-3 transition-all cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  CHƠI LẠI
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenAILab();
                  }}
                  className="rounded-xl flex items-center justify-center gap-2 bg-white/[0.06] border border-white/15 hover:border-[#00f0ff]/80 hover:bg-cyan-500/10 text-white hover:text-[#67e8f9] font-bold text-sm py-2.5 px-3 transition-all cursor-pointer"
                >
                  <Sliders className="h-4 w-4" />
                  KIỂM TRA AI
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenInventory();
                  }}
                  className="rounded-xl flex items-center justify-center gap-1.5 bg-amber-500/10 border border-[#facc15]/40 hover:border-[#fde047] hover:bg-amber-500/18 text-[#fde047] font-bold text-sm py-2.5 px-3 transition-all cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Backpack className="h-4 w-4 shrink-0" />
                  TÚI ĐỒ ({walletCoins})
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onGoTitle();
                  }}
                  className="rounded-xl flex items-center justify-center gap-1.5 bg-[#060c1e]/85 border border-white/12 hover:border-white/35 text-[#cbd5e1] hover:text-white font-semibold text-sm py-2.5 px-3 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Home className="h-4 w-4 shrink-0" />
                  TRANG CHỦ
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if ((phase === 'gameover' || phase === 'victory') && summary) {
    const isVictory = phase === 'victory';
    const hasNextLevel = !level.isEndless && level.index < LEVELS.length - 1;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#030714]/76 backdrop-blur-md p-4"
        role="dialog"
        aria-modal="true"
        aria-label={isVictory ? 'Hoàn thành màn chơi' : 'Kết thúc lượt chơi'}
      >
        <div
          className={`glass-panel w-full max-w-md p-6 overflow-hidden ${
            isVictory ? 'prism-rim-gold border-[#facc15]/45' : 'prism-rim-rose border-[#ff2e63]/45'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-44 w-80 rounded-full blur-3xl opacity-35"
            style={{
              background: isVictory
                ? 'radial-gradient(circle, #facc15, transparent 70%)'
                : 'radial-gradient(circle, #ff2e63, transparent 70%)',
            }}
          />

          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-num text-[11px] font-bold uppercase tracking-[0.16em] ${
                  isVictory
                    ? 'bg-amber-400/15 border-[#facc15]/45 text-[#fde047]'
                    : 'bg-rose-500/15 border-[#ff2e63]/45 text-[#fda4af]'
                }`}
              >
                {isVictory ? 'HOÀN THÀNH MÀN CHƠI' : `KẾT THÚC · LẦN ${summary.attempts}`}
              </span>
              {isVictory && (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/15 border border-[#facc15]/45">
                  <Trophy className="h-4.5 w-4.5 text-[#facc15]" />
                </div>
              )}
            </div>

            <h2 className="mt-2.5 font-display text-3xl font-extrabold text-white tracking-tight">
              {isVictory ? `${summary.levelName} — 100%` : 'Chạm Chướng Ngại Vật'}
            </h2>

            {isVictory && (
              <p className="mt-1.5 text-sm text-[#94a3b8]">
                {cameraActive
                  ? 'Giữ ngón cái chỉ lên khoảng 1 giây để chơi tiếp, hoặc bấm nút bên dưới.'
                  : 'Chọn chơi tiếp màn kế hoặc quay về trang chủ.'}
              </p>
            )}

            {!isVictory && summary.deathReason && (
              <p className="mt-2.5 rounded-xl text-sm font-medium text-[#fde047] bg-amber-500/10 border border-[#facc15]/30 px-3.5 py-2">
                {summary.deathReason}
              </p>
            )}

            {/* 3 Frosted Glass Stat Tiles */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#071024]/85 border border-white/10 p-3 shadow-inner">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#94a3b8]">
                  {summary.isEndless ? 'KHOẢNG CÁCH' : 'TIẾN ĐỘ'}
                </div>
                <div className="mt-1 font-mono-num text-2xl font-extrabold text-white">
                  {summary.isEndless ? `${summary.distanceMeters}m` : `${Math.round(summary.progress)}%`}
                </div>
              </div>

              <div className="rounded-xl bg-[#071024]/85 border border-white/10 p-3 shadow-inner">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#94a3b8]">
                  KỶ LỤC
                </div>
                <div className="mt-1 font-mono-num text-2xl font-extrabold text-[#38f9ff]">
                  {summary.isEndless
                    ? `${Math.round(summary.bestDistanceMeters)}m`
                    : `${Math.round(summary.bestProgress)}%`}
                </div>
              </div>

              <div className="rounded-xl bg-[#071024]/85 border border-white/10 p-3 shadow-inner">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#94a3b8]">
                  XU NHẶT
                </div>
                <div className="mt-1 flex items-center gap-1 font-mono-num text-xl sm:text-2xl font-extrabold text-[#fde047] tabular-nums">
                  <Coins className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#facc15]" />
                  +{summary.coinsCollected}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-[#fde68a]/80 tabular-nums">
                  Túi: {walletCoins} xu
                </div>
              </div>
            </div>

            {(summary.kamehamehaFired > 0 ||
              summary.hollowPurpleFired > 0 ||
              summary.invincibleUsed > 0) && (
              <div
                className={`mt-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs font-mono-num border ${
                  summary.hollowPurpleFired > 0
                    ? 'bg-purple-500/12 border-[#c084fc]/40'
                    : summary.invincibleUsed > 0 && summary.kamehamehaFired === 0
                      ? 'bg-amber-500/12 border-[#facc15]/40'
                      : 'bg-cyan-500/10 border-[#00f0ff]/35'
                }`}
              >
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  {summary.kamehamehaFired > 0 && (
                    <span className="flex items-center gap-1 font-bold text-[#38bdf8]">
                      <Zap className="h-3.5 w-3.5 fill-current" />
                      CHIÊU [F]: {summary.kamehamehaFired}
                    </span>
                  )}
                  {summary.hollowPurpleFired > 0 && (
                    <span className="flex items-center gap-1 font-bold text-[#d8b4fe]">
                      <Sparkles className="h-3.5 w-3.5" />
                      ĐẠI CHIÊU [Q]: {summary.hollowPurpleFired}
                    </span>
                  )}
                  {summary.invincibleUsed > 0 && (
                    <span className="flex items-center gap-1 font-bold text-[#fde047]">
                      <Shield className="h-3.5 w-3.5" />
                      BẤT TỬ: {summary.invincibleUsed}
                    </span>
                  )}
                </div>
                <span className="font-bold text-[#e0f2fe] tabular-nums">
                  PHÁ HỦY: {summary.obstaclesDestroyed}
                </span>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              {isVictory && hasNextLevel ? (
                <button
                  ref={resumeHoldBoxRef}
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onNextLevel();
                  }}
                  title={cameraActive ? 'Chơi tiếp (Enter / Space / Giữ ngón cái lên 1s)' : 'Chơi tiếp (Enter / Space)'}
                  className="cta-prism-sheen relative rounded-xl flex items-center justify-center gap-2 bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#f59e0b] hover:brightness-110 text-[#050b18] font-display font-extrabold text-base py-3 px-4 shadow-[0_10px_28px_rgba(250,204,21,0.35)] transition-all cursor-pointer"
                >
                  <div
                    ref={resumeHoldBarRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 origin-left will-change-transform bg-[#a3e635]"
                    style={{ transform: 'scaleX(0)' }}
                  />
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    MÀN TIẾP THEO
                    <ArrowRight className="h-5 w-5" />
                  </span>
                </button>
              ) : (
                <button
                  ref={resumeHoldBoxRef}
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className="cta-prism-sheen relative rounded-xl flex items-center justify-center gap-2 bg-gradient-to-r from-[#00f0ff] via-[#38bdf8] to-[#22d3ee] hover:brightness-110 text-[#040a18] font-display font-extrabold text-base py-3 px-4 shadow-[0_10px_26px_rgba(0,240,255,0.34)] transition-all cursor-pointer"
                >
                  <div
                    ref={resumeHoldBarRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 origin-left will-change-transform bg-[#a3e635]"
                    style={{ transform: 'scaleX(0)' }}
                  />
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <RotateCcw className="h-5 w-5" />
                    {isVictory ? 'CHƠI LẠI MÀN NÀY' : 'THỬ LẠI NGAY (R)'}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {isVictory && hasNextLevel ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onRestart();
                    }}
                    className="rounded-xl flex items-center justify-center gap-1.5 bg-white/[0.06] border border-white/15 hover:border-[#00f0ff]/75 text-white font-bold text-sm py-2.5 px-3 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    CHƠI LẠI
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenInventory();
                    }}
                    className="rounded-xl flex items-center justify-center gap-1.5 bg-amber-500/10 border border-[#facc15]/40 hover:border-[#fde047] hover:bg-amber-500/18 text-[#fde047] font-bold text-sm py-2.5 px-3 transition-all cursor-pointer whitespace-nowrap tabular-nums"
                  >
                    <Backpack className="h-4 w-4 shrink-0" />
                    TÚI ĐỒ ({walletCoins})
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onGoTitle();
                  }}
                  className="rounded-xl flex items-center justify-center gap-1.5 bg-[#060c1e]/85 border border-white/12 hover:border-white/35 text-[#cbd5e1] hover:text-white font-semibold text-sm py-2.5 px-3 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Home className="h-4 w-4 shrink-0" />
                  {isVictory ? 'QUAY VỀ' : 'TRANG CHỦ'}
                </button>
              </div>

              {isVictory && hasNextLevel && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenInventory();
                  }}
                  className="rounded-xl flex items-center justify-center gap-1.5 bg-amber-500/10 border border-[#facc15]/40 hover:border-[#fde047] text-[#fde047] font-bold text-sm py-2 px-3 transition-all cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Backpack className="h-4 w-4 shrink-0" />
                  MỞ TÚI ĐỒ ({walletCoins} xu)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
