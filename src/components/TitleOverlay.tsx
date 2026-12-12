import {
  Backpack,
  Camera,
  Coins,
  Crosshair,
  ExternalLink,
  Hand,
  Play,
  Sliders,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CUBE_SKINS, LEVELS } from '../game/levels';
import type { CameraErrorInfo, CameraStage, ControlHand } from '../game/robustGestureBrain';
import type { SkinRarity } from '../game/types';
import { CubeSkinPreview } from './CubeSkinPreview';

interface TitleOverlayProps {
  selectedLevelIndex: number;
  onSelectLevel: (idx: number) => void;
  selectedSkinId: string;
  unlockedSkinIds: string[];
  walletCoins: number;
  onSelectSkin: (id: string) => void;
  onOpenInventory: () => void;
  bestRecords: Record<string, number>;
  cameraStage: CameraStage;
  controlHand: ControlHand;
  continuousJumpHold: boolean;
  continuousDoubleJumpHold: boolean;
  continuousSkillHold: boolean;
  aiError: CameraErrorInfo | null;
  muted: boolean;
  resumeHoldBoxRef: React.RefObject<HTMLButtonElement | null>;
  resumeHoldBarRef: React.RefObject<HTMLDivElement | null>;
  onStartGame: () => void;
  onStartTraining: () => void;
  onToggleCamera: () => void;
  onSelectControlHand: (hand: ControlHand) => void;
  onToggleContinuousJump: (enabled: boolean) => void;
  onToggleContinuousDoubleJump: (enabled: boolean) => void;
  onToggleContinuousSkill: (enabled: boolean) => void;
  onOpenAILab: () => void;
  onToggleMute: () => void;
}

const RARITY_ACCENT: Record<SkinRarity, { badge: string; glow: string }> = {
  'Mặc định': {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    glow: 'radial-gradient(circle, rgba(44,234,163,0.34), transparent 72%)',
  },
  'Phổ thông': {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    glow: 'radial-gradient(circle, rgba(56,189,248,0.34), transparent 72%)',
  },
  'Hiếm': {
    badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
    glow: 'radial-gradient(circle, rgba(0,240,255,0.36), transparent 72%)',
  },
  'Sử thi': {
    badge: 'bg-purple-500/20 text-purple-200 border-purple-400/45',
    glow: 'radial-gradient(circle, rgba(168,85,247,0.42), transparent 72%)',
  },
  'Huyền thoại': {
    badge: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
    glow: 'radial-gradient(circle, rgba(250,204,21,0.42), transparent 72%)',
  },
};

const GESTURE_GUIDE_ROWS = [
  { name: 'Nắm tay / Khác', action: 'CHẠY', dot: '#2ceaa3', pill: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/30' },
  { name: '1 ngón trỏ', action: 'NHẢY 1 LẦN', dot: '#00f0ff', pill: 'bg-cyan-500/12 text-cyan-200 border-cyan-400/35' },
  { name: '2 ngón (V)', action: 'NHẢY ĐÔI', dot: '#facc15', pill: 'bg-amber-500/12 text-amber-200 border-amber-400/35' },
  { name: 'Xòe bàn tay', action: 'LÉP XUỐNG', dot: '#e879f9', pill: 'bg-fuchsia-500/12 text-fuchsia-200 border-fuchsia-400/35' },
  { name: 'Ngón cái xuống', action: 'DỪNG (1s)', dot: '#fb7185', pill: 'bg-rose-500/12 text-rose-200 border-rose-400/35' },
  { name: 'Ngón cái lên', action: 'CHƠI / CHIÊU Q', dot: '#a3e635', pill: 'bg-lime-500/12 text-lime-200 border-lime-400/35' },
] as const;

export function TitleOverlay({
  selectedLevelIndex,
  onSelectLevel,
  selectedSkinId,
  unlockedSkinIds,
  walletCoins,
  onSelectSkin,
  onOpenInventory,
  bestRecords,
  cameraStage,
  controlHand,
  continuousJumpHold,
  continuousDoubleJumpHold,
  continuousSkillHold,
  aiError,
  muted,
  resumeHoldBoxRef,
  resumeHoldBarRef,
  onStartGame,
  onStartTraining,
  onToggleCamera,
  onSelectControlHand,
  onToggleContinuousJump,
  onToggleContinuousDoubleJump,
  onToggleContinuousSkill,
  onOpenAILab,
  onToggleMute,
}: TitleOverlayProps) {
  const currentLevel = LEVELS[selectedLevelIndex] ?? LEVELS[0];
  const equippedSkin = CUBE_SKINS.find((s) => s.id === selectedSkinId) ?? CUBE_SKINS[0];
  const ownedSkins = CUBE_SKINS.filter((s) => unlockedSkinIds.includes(s.id));
  const rarityStyle = RARITY_ACCENT[equippedSkin.rarity] ?? RARITY_ACCENT['Mặc định'];
  const aiReady = cameraStage === 'ready';
  const aiBusy = cameraStage === 'requesting_camera' || cameraStage === 'loading_ai';
  const cameraBtnLabel =
    cameraStage === 'requesting_camera'
      ? 'ĐANG MỞ WEBCAM...'
      : cameraStage === 'loading_ai'
        ? 'ĐANG TẢI AI...'
        : aiReady
          ? 'TẮT CAMERA AI'
          : 'BẬT CAMERA AI';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 lg:p-7 pointer-events-none">
      {/* Top Row: Anime-Styled Aniverse Dash Title Lockup (Left) & Glass Wallet + Audio (Right) */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 sm:gap-4 select-none">
          {/* Crystal Prism Emblem with Ambient Halo */}
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full opacity-75 blur-xl"
              style={{ background: 'radial-gradient(circle, rgba(0,240,255,0.42), rgba(168,85,247,0.18) 60%, transparent 75%)' }}
            />
            <img
              src={`${import.meta.env.BASE_URL}assets/aniverse-icon.png`}
              alt="Biểu tượng Aniverse Dash"
              width={255}
              height={255}
              draggable={false}
              className="relative h-[58px] w-[58px] sm:h-[76px] sm:w-[76px] block drop-shadow-[0_6px_20px_rgba(0,224,255,0.45)]"
            />
          </div>

          {/* Anime Wordmark + Subtitle */}
          <div className="relative flex flex-col justify-center">
            <div className="relative inline-flex items-baseline -skew-x-[10deg] pr-4">
              {/* 4-point Anime Star Glint (top-left subtle gold) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="animate-anime-glint-delayed pointer-events-none absolute -left-2 -top-1.5 h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#fde047] drop-shadow-[0_0_6px_rgba(253,224,71,0.95)]"
                fill="currentColor"
              >
                <path d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z" />
              </svg>

              {/* 4-point Anime Star Glint (top-right bright cyan-white) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="animate-anime-glint pointer-events-none absolute right-0 -top-2 h-4 w-4 sm:h-5 sm:w-5 text-[#e6fcff] drop-shadow-[0_0_8px_rgba(0,240,255,0.95)]"
                fill="currentColor"
              >
                <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z" />
              </svg>

              {/* Cel-Shaded Dark Ink Outline + Hard 3D Drop Layer */}
              <span
                aria-hidden="true"
                className="anime-title-ink pointer-events-none absolute inset-0 inline-flex items-baseline gap-2.5 sm:gap-3.5 font-display text-[30px] sm:text-[44px] font-extrabold leading-none tracking-[-0.01em] text-[#071128] whitespace-nowrap"
              >
                <span className="inline-block px-1.5 -mx-1.5">Aniverse</span>
                <span className="inline-block px-1.5 -mx-1.5">Dash</span>
              </span>

              {/* Primary Metallic Ice-White + Cyan-to-Gold Anime Gradient Text */}
              <h1 className="relative inline-flex items-baseline gap-2.5 sm:gap-3.5 font-display text-[30px] sm:text-[44px] font-extrabold leading-none tracking-[-0.01em] whitespace-nowrap">
                <span className="inline-block px-1.5 -mx-1.5 bg-gradient-to-b from-[#ffffff] via-[#f2f9ff] to-[#bae6fd] bg-clip-text text-transparent">
                  Aniverse
                </span>
                <span className="inline-block px-1.5 -mx-1.5 bg-gradient-to-r from-[#22e8ff] via-[#7ee8fa] via-45% to-[#fbbf24] bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(34,232,255,0.42)]">
                  Dash
                </span>
              </h1>
            </div>

            {/* Tapered Manga Speed-Slash Underline Accent */}
            <div aria-hidden="true" className="relative mt-1.5 mb-1.5 flex items-center gap-1.5 -skew-x-[20deg]">
              <span className="h-[2.5px] w-28 sm:w-44 bg-gradient-to-r from-[#00f0ff] via-[#7dd3fc] to-[#fbbf24] shadow-[0_0_10px_rgba(0,240,255,0.55)]" />
              <span className="h-[2.5px] w-6 sm:w-9 bg-[#fbbf24]/95 shadow-[0_0_8px_rgba(251,191,36,0.7)]" />
              <span className="h-[2px] w-2.5 bg-[#00f0ff]/80" />
            </div>

            {/* Crisp Tracked Subtitle */}
            <p className="font-mono-num text-[10px] sm:text-[12.5px] font-bold tracking-[0.23em] sm:tracking-[0.27em] text-[#7dd3fc] whitespace-nowrap drop-shadow-[0_2px_4px_rgba(4,9,22,0.95)]">
              TỐC ĐỘ ÁNH SÁNG <span className="text-[#fbbf24]">•</span> AI CỬ CHỈ
            </p>
          </div>
        </div>

        {/* Top-Right Floating Glass Utility Pills */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            data-testid="title-wallet-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            title="Mở túi đồ & cửa hàng skin"
            className="glass-hud flex h-11 items-center gap-2 rounded-full border-[#facc15]/45 hover:border-[#facc15] px-4 font-mono-num text-sm font-extrabold text-[#fde047] tabular-nums transition-all duration-200 hover:shadow-[0_0_22px_rgba(250,204,21,0.28)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Coins className="h-4 w-4 shrink-0 text-[#facc15]" />
            <span>{walletCoins} xu</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            tabIndex={-1}
            title={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="glass-hud flex h-11 w-11 items-center justify-center rounded-full border-[#00f0ff]/35 text-[#e2f2ff] hover:border-[#00f0ff] hover:text-[#00f0ff] transition-all duration-200 hover:shadow-[0_0_18px_rgba(0,240,255,0.28)] cursor-pointer"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Main Content Region: Asymmetric Frosted-Glass Control Deck */}
      <div className="my-auto flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6 max-w-6xl w-full mx-auto">
        <div className="pointer-events-auto w-full max-w-[568px] flex flex-col gap-3.5">
          {/* Level Selector Frosted-Glass Card */}
          <div className="glass-panel prism-rim-cyan p-4 sm:p-4.5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#00f0ff] shadow-[0_0_10px_#00f0ff]" />
                <span className="font-mono-num text-[11px] font-bold uppercase tracking-[0.18em] text-[#7dd3fc]">
                  CHỌN MÀN CHƠI
                </span>
              </div>
              <span className="rounded-full bg-[#facc15]/12 border border-[#facc15]/35 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#fde047] tabular-nums">
                {currentLevel.isEndless
                  ? `KỶ LỤC ${Math.round(bestRecords[currentLevel.id] ?? 0)}m`
                  : `TỐT NHẤT ${Math.round(bestRecords[currentLevel.id] ?? 0)}%`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LEVELS.map((lvl, idx) => {
                const active = idx === selectedLevelIndex;
                const rec = Math.round(bestRecords[lvl.id] ?? 0);
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onSelectLevel(idx)}
                    className={`relative rounded-xl text-left p-2.5 border transition-all duration-200 cursor-pointer overflow-hidden ${
                      active
                        ? 'bg-gradient-to-b from-[#133261]/90 to-[#0c1d3e]/95 border-[#00f0ff]/85 text-white shadow-[0_0_20px_rgba(0,240,255,0.24),inset_0_1px_0_rgba(255,255,255,0.22)]'
                        : 'bg-[#070f22]/75 border-white/10 text-[#b8c7e0] hover:border-[#00f0ff]/45 hover:bg-[#0c1936]/80 hover:text-white'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"
                      />
                    )}
                    <div className="font-display text-sm font-bold leading-tight truncate">
                      {lvl.name}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-num tabular-nums">
                      <span className={active ? 'text-[#38f9ff]' : 'text-[#7c93b8]'}>
                        {lvl.difficulty}
                      </span>
                      <span className="font-bold text-[#fde047]">
                        {lvl.isEndless ? `${rec}m` : `${rec}%`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#cbd5e1]">
              <span className="truncate">{currentLevel.subtitle}</span>
              <span className="flex items-center gap-0.5 shrink-0 text-[#facc15]">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-3.5 w-3.5 drop-shadow-[0_0_6px_rgba(250,204,21,0.5)]"
                    fill={i < currentLevel.difficultyStars ? '#facc15' : 'none'}
                  />
                ))}
              </span>
            </div>
          </div>

          {/* Equipped Hero Pedestal + Primary Actions Frosted-Glass Card */}
          <div className="glass-panel prism-rim-violet p-4 sm:p-4.5">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative flex h-[60px] w-[64px] shrink-0 items-center justify-center rounded-xl bg-[#071128]/90 border border-white/15 overflow-hidden shadow-inner">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{ background: rarityStyle.glow }}
                  />
                  <div className="relative z-10">
                    <CubeSkinPreview skin={equippedSkin} size={38} pose="run" animated />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.1em] ${rarityStyle.badge}`}>
                      {equippedSkin.rarity}
                    </span>
                  </div>
                  <div className="mt-1 font-display text-base sm:text-lg font-extrabold text-white leading-tight truncate">
                    {equippedSkin.name}
                  </div>
                  <div className="text-[11px] text-[#94a3b8] truncate">
                    {equippedSkin.subtitle}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="open-inventory-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenInventory();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#231d0c]/90 to-[#141108]/95 border border-[#facc15]/50 hover:border-[#fde047] hover:shadow-[0_0_18px_rgba(250,204,21,0.28)] text-[#fde047] font-mono-num text-xs font-extrabold px-3.5 py-2.5 transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              >
                <Backpack className="h-4 w-4 shrink-0" />
                <span>TÚI ĐỒ ({ownedSkins.length}/{CUBE_SKINS.length})</span>
              </button>
            </div>

            {/* Quick-equip pill row for owned skins */}
            <div className="glass-scroll flex items-center gap-1.5 mb-3.5 overflow-x-auto pb-0.5">
              {ownedSkins.slice(0, 4).map((skin) => {
                const active = skin.id === selectedSkinId;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => onSelectSkin(skin.id)}
                    aria-label={`Chọn nhân vật ${skin.name}`}
                    className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 border text-xs font-bold transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#132d59]/90 border-[#00f0ff]/85 text-white shadow-[0_0_14px_rgba(0,240,255,0.22)]'
                        : 'bg-[#070f22]/75 border-white/10 text-[#94a3b8] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <CubeSkinPreview skin={skin} size={22} pose="idle" />
                    <span>{skin.name}</span>
                  </button>
                );
              })}
              {ownedSkins.length > 4 && (
                <button
                  type="button"
                  onClick={onOpenInventory}
                  className="rounded-xl px-2.5 py-1.5 border border-white/15 bg-[#070f22]/80 font-mono-num text-[11px] font-bold text-[#7dd3fc] hover:border-[#00f0ff] cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition-colors"
                >
                  +{ownedSkins.length - 4} khác
                </button>
              )}
            </div>

            {/* Primary Menu Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.38fr_1fr_auto] gap-2">
              <button
                ref={resumeHoldBoxRef}
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartGame();
                }}
                title={aiReady ? 'Bắt đầu chơi (Enter / Space / Giữ ngón cái lên 1s)' : 'Bắt đầu chơi (Enter / Space)'}
                className="cta-prism-sheen relative rounded-xl flex items-center justify-center gap-2.5 bg-gradient-to-r from-[#00f0ff] via-[#38bdf8] to-[#22d3ee] hover:brightness-110 active:scale-[0.99] text-[#040a18] font-display font-extrabold text-base tracking-wide py-3 px-5 shadow-[0_10px_28px_rgba(0,240,255,0.38),inset_0_1px_0_rgba(255,255,255,0.65)] transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                <div
                  ref={resumeHoldBarRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 origin-left will-change-transform bg-[#a3e635]"
                  style={{ transform: 'scaleX(0)' }}
                />
                <span className="relative z-10 flex items-center justify-center gap-2.5">
                  <Play className="h-5 w-5 fill-current" />
                  CHƠI NGAY
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCamera();
                }}
                disabled={aiBusy}
                className={`rounded-xl flex items-center justify-center gap-2 font-bold text-sm py-3 px-4 border transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  aiReady
                    ? 'bg-emerald-500/15 border-[#2ceaa3]/80 text-[#6ee7b7] hover:bg-emerald-500/25 shadow-[0_0_18px_rgba(44,234,163,0.22)]'
                    : 'bg-amber-500/12 border-[#facc15]/75 text-[#fde047] hover:bg-amber-500/22 shadow-[0_0_18px_rgba(250,204,21,0.18)]'
                } disabled:opacity-60`}
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>{cameraBtnLabel}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenAILab();
                }}
                title="Phòng thử & kiểm tra cử chỉ AI"
                aria-label="Kiểm tra AI"
                className="rounded-xl flex items-center justify-center gap-1.5 bg-white/[0.05] border border-white/15 hover:border-[#00f0ff]/75 hover:bg-[#00f0ff]/10 text-[#e2f2ff] hover:text-[#67e8f9] font-bold text-sm py-3 px-3.5 transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                <Sliders className="h-4 w-4 shrink-0" />
                <span className="sm:hidden lg:inline">THỬ AI</span>
              </button>
            </div>

            {/* Dedicated Practice / Skill-Test Room entry */}
            <button
              type="button"
              data-testid="start-training-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onStartTraining();
              }}
              className="mt-2.5 w-full rounded-xl flex items-center justify-between gap-2 bg-gradient-to-r from-[#072620]/90 via-[#0a2f2a]/85 to-[#081d29]/90 border border-[#2ceaa3]/45 hover:border-[#2ceaa3] hover:shadow-[0_0_20px_rgba(44,234,163,0.22)] active:scale-[0.995] px-4 py-2.5 text-left transition-all duration-200 cursor-pointer"
            >
              <span className="flex items-center gap-2 font-display text-sm font-extrabold text-[#34d399] tracking-wide whitespace-nowrap">
                <Crosshair className="h-4 w-4 shrink-0" />
                PHÒNG LUYỆN TẬP
              </span>
              <span className="flex items-center gap-1.5 font-mono-num text-[10.5px] font-bold text-[#a7f3d0] truncate">
                <Sparkles className="h-3 w-3 shrink-0 text-[#6ee7b7]" />
                VÔ HẠN ĐẠN · BẤT TỬ · FULL {CUBE_SKINS.length} SKIN
              </span>
            </button>

            {aiError && (
              <div className="mt-2.5 rounded-xl text-xs bg-[#2a0c1d]/90 border border-[#ff2e63]/55 px-3.5 py-2.5 text-[#ffd6e0] space-y-1">
                <p className="font-bold text-[#fda4af]">{aiError.message}</p>
                <p className="text-[#f1c4d0]/90">{aiError.hint}</p>
                {aiError.inIframe && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-1 font-bold text-[#00f0ff] hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Mở game ở tab riêng để dùng webcam
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Compact Right Gesture Legend Glass Card (Desktop only) */}
        <div className="hidden lg:block pointer-events-auto w-[336px] glass-panel prism-rim-cyan p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-[11px] font-mono-num font-bold uppercase tracking-[0.12em] text-[#7dd3fc] whitespace-nowrap">
              <Hand className="h-4 w-4 shrink-0 text-[#00f0ff]" />
              {controlHand === 'Left' ? 'TAY TRÁI · 6 CỬ CHỈ' : 'TAY PHẢI · 6 CỬ CHỈ'}
            </div>
            <div className="inline-flex rounded-full border border-white/15 bg-[#050b18]/90 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onSelectControlHand('Right')}
                className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  controlHand === 'Right'
                    ? 'bg-[#00f0ff] text-[#040a18] shadow-[0_0_10px_rgba(0,240,255,0.45)]'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Phải
              </button>
              <button
                type="button"
                onClick={() => onSelectControlHand('Left')}
                title="Đảo ngược ảnh đầu vào cho AI để chơi bằng tay trái"
                className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  controlHand === 'Left'
                    ? 'bg-[#00f0ff] text-[#040a18] shadow-[0_0_10px_rgba(0,240,255,0.45)]'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Trái
              </button>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            {GESTURE_GUIDE_ROWS.map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-1.5 border border-white/[0.06]"
              >
                <span className="flex items-center gap-2 font-semibold text-[#e2e8f0]">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: row.dot, boxShadow: `0 0 8px ${row.dot}` }}
                  />
                  {row.name}
                </span>
                <span className={`rounded-full border px-2 py-0.5 font-mono-num text-[10px] font-bold ${row.pill}`}>
                  {row.action}
                </span>
              </div>
            ))}
          </div>

          {/* Quick per-gesture continuous-hold pill toggles */}
          <div className="mt-3.5 pt-3 border-t border-white/10">
            <div className="text-[10px] font-mono-num font-bold uppercase tracking-[0.14em] text-[#94a3b8] mb-2">
              GIỮ CỬ CHỈ LIÊN TIẾP
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onToggleContinuousJump(!continuousJumpHold)}
                title="Bật/tắt giữ 1 ngón nhảy liên tiếp"
                className={`rounded-lg py-1.5 px-1.5 text-[10.5px] font-mono-num font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  continuousJumpHold
                    ? 'bg-cyan-500/18 border-[#00f0ff] text-[#67e8f9] shadow-[0_0_12px_rgba(0,240,255,0.22)]'
                    : 'bg-[#060c1d]/80 border-white/12 text-[#94a3b8] hover:text-white hover:border-white/25'
                }`}
              >
                1 ngón
              </button>
              <button
                type="button"
                onClick={() => onToggleContinuousDoubleJump(!continuousDoubleJumpHold)}
                title="Bật/tắt giữ 2 ngón nhảy đôi liên tiếp"
                className={`rounded-lg py-1.5 px-1.5 text-[10.5px] font-mono-num font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  continuousDoubleJumpHold
                    ? 'bg-amber-500/18 border-[#facc15] text-[#fde047] shadow-[0_0_12px_rgba(250,204,21,0.22)]'
                    : 'bg-[#060c1d]/80 border-white/12 text-[#94a3b8] hover:text-white hover:border-white/25'
                }`}
              >
                2 ngón
              </button>
              <button
                type="button"
                onClick={() => onToggleContinuousSkill(!continuousSkillHold)}
                title="Bật/tắt giữ ngón cái lên tung Đại chiêu [Q] liên tiếp"
                className={`rounded-lg py-1.5 px-1.5 text-[10.5px] font-mono-num font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  continuousSkillHold
                    ? 'bg-lime-500/18 border-[#a3e635] text-[#bef264] shadow-[0_0_12px_rgba(163,230,53,0.22)]'
                    : 'bg-[#060c1d]/80 border-white/12 text-[#94a3b8] hover:text-white hover:border-white/25'
                }`}
              >
                Chiêu Q
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Safe Margin: Sleek Translucent Control Hint Strip */}
      <div className="mx-auto max-w-full">
        <div className="inline-flex max-w-full items-center justify-center rounded-full bg-[#060c1e]/72 backdrop-blur-md border border-white/10 px-4 py-1.5 text-center text-[10.5px] sm:text-xs font-mono-num text-[#cbd5e1] tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.45)]">
          <span className="truncate">
            1 ngón / Space: Nhảy · 2 ngón / W: Nhảy đôi · Xòe tay / ↓: Lép · F: Tuyệt chiêu (3 đạn) · Q: Đại chiêu 60m (5 đạn) · B: Bất tử 10s · P: Dừng
          </span>
        </div>
      </div>
    </div>
  );
}
