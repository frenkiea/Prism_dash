import { useMemo, useState } from 'react';
import { Backpack, Check, Coins, Lock, Shield, ShoppingBag, Sparkles, X } from 'lucide-react';
import { CUBE_SKINS } from '../game/levels';
import type { PixelAnimState } from '../game/pixelCharacter';
import type { CubeSkin, SkinRarity } from '../game/types';
import { CubeSkinPreview } from './CubeSkinPreview';

interface InventoryModalProps {
  walletCoins: number;
  unlockedSkinIds: string[];
  selectedSkinId: string;
  onSelectSkin: (id: string) => void;
  onBuySkin: (skin: CubeSkin) => boolean;
  onClose: () => void;
}

const RARITY_STYLE: Record<
  SkinRarity,
  { text: string; badge: string; rim: string; aura: string }
> = {
  'Mặc định': {
    text: 'text-emerald-300',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    rim: 'from-transparent via-emerald-400/80 to-transparent',
    aura: 'radial-gradient(circle, rgba(44,234,163,0.34), transparent 72%)',
  },
  'Phổ thông': {
    text: 'text-sky-300',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
    rim: 'from-transparent via-sky-400/80 to-transparent',
    aura: 'radial-gradient(circle, rgba(56,189,248,0.34), transparent 72%)',
  },
  'Hiếm': {
    text: 'text-cyan-300',
    badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
    rim: 'from-transparent via-[#00f0ff]/85 to-transparent',
    aura: 'radial-gradient(circle, rgba(0,240,255,0.38), transparent 72%)',
  },
  'Sử thi': {
    text: 'text-purple-300',
    badge: 'bg-purple-500/20 text-purple-200 border-purple-400/45',
    rim: 'from-transparent via-purple-400/90 to-transparent',
    aura: 'radial-gradient(circle, rgba(168,85,247,0.44), transparent 72%)',
  },
  'Huyền thoại': {
    text: 'text-amber-300',
    badge: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
    rim: 'from-transparent via-amber-300/95 to-transparent',
    aura: 'radial-gradient(circle, rgba(250,204,21,0.45), transparent 72%)',
  },
};

const POSE_OPTIONS: Array<{ id: PixelAnimState; label: string }> = [
  { id: 'run', label: 'Chạy' },
  { id: 'jump_up', label: 'Nhảy' },
  { id: 'duck', label: 'Lép' },
  { id: 'cast', label: 'Tung chiêu' },
  { id: 'idle', label: 'Đứng' },
];

export function InventoryModal({
  walletCoins,
  unlockedSkinIds,
  selectedSkinId,
  onSelectSkin,
  onBuySkin,
  onClose,
}: InventoryModalProps) {
  const [previewSkinId, setPreviewSkinId] = useState<string>(selectedSkinId);
  const [pose, setPose] = useState<PixelAnimState>('run');
  const [previewForm, setPreviewForm] = useState<boolean>(false);
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);

  const unlockedSet = useMemo(() => new Set(unlockedSkinIds), [unlockedSkinIds]);
  const ownedSkins = useMemo(
    () => CUBE_SKINS.filter((s) => unlockedSet.has(s.id)),
    [unlockedSet]
  );
  const shopSkins = useMemo(
    () => CUBE_SKINS.filter((s) => !unlockedSet.has(s.id)),
    [unlockedSet]
  );

  const previewSkin =
    CUBE_SKINS.find((s) => s.id === previewSkinId) ??
    CUBE_SKINS.find((s) => s.id === selectedSkinId) ??
    CUBE_SKINS[0];
  const previewRarity = RARITY_STYLE[previewSkin.rarity] ?? RARITY_STYLE['Mặc định'];
  const previewOwned = unlockedSet.has(previewSkin.id);
  const previewEquipped = previewSkin.id === selectedSkinId;
  const canAffordPreview = walletCoins >= previewSkin.price;

  const handlePurchase = (skin: CubeSkin) => {
    const ok = onBuySkin(skin);
    if (ok) {
      setPreviewSkinId(skin.id);
      setJustBoughtId(skin.id);
      window.setTimeout(() => {
        setJustBoughtId((cur) => (cur === skin.id ? null : cur));
      }, 1500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030714]/82 backdrop-blur-md p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Túi đồ và cửa hàng skin nhân vật"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel prism-rim-cyan w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-white/[0.03] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 border border-[#00f0ff]/40 shadow-[0_0_16px_rgba(0,240,255,0.2)]">
              <Backpack className="h-5 w-5 text-[#00f0ff]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight truncate">
                Túi Đồ &amp; Cửa Hàng Nhân Vật
              </h2>
              <p className="font-mono-num text-[11px] text-[#94a3b8] tabular-nums truncate">
                Đã mở khóa {ownedSkins.length}/{CUBE_SKINS.length} skin · Nhặt xu khi chạy để mở khóa nhân vật anime
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              data-testid="inventory-wallet"
              className="flex items-center gap-1.5 rounded-full bg-amber-400/12 border border-[#facc15]/45 px-3.5 py-1.5 font-mono-num text-sm font-extrabold text-[#fde047] tabular-nums"
            >
              <Coins className="h-4 w-4 shrink-0 text-[#facc15]" />
              <span>{walletCoins} xu</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng túi đồ"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05] border border-white/15 hover:border-[#00f0ff] text-[#cbd5e1] hover:text-white transition-all cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Animated Hero Showcase Stage */}
        <div className="relative px-4 sm:px-6 py-4 bg-gradient-to-r from-[#071026]/95 via-[#0a1632]/90 to-[#071026]/95 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 top-1/2 -translate-y-1/2 h-48 w-72 rounded-full blur-3xl opacity-55"
            style={{ background: previewRarity.aura }}
          />

          <div className="relative flex items-center gap-4 min-w-0">
            <div
              className={`relative flex h-[102px] w-[108px] shrink-0 flex-col items-center justify-end rounded-2xl bg-[#050b1c]/95 border pb-2.5 overflow-hidden transition-all ${
                previewForm
                  ? 'border-[#facc15]/85 shadow-[0_0_28px_rgba(250,204,21,0.34)]'
                  : 'border-white/15 shadow-inner'
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ background: previewRarity.aura }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-2 h-2 rounded-full bg-[#00f0ff]/30 blur-sm"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-[#0c1a3a]/90 border-t border-[#00f0ff]/45"
              />
              <div className="relative z-10 flex items-center justify-center">
                <CubeSkinPreview
                  skin={previewSkin}
                  size={52}
                  pose={pose}
                  invincible={previewForm}
                  animated
                />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="font-mono-num text-[11px] font-bold tracking-wide flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-wider ${previewRarity.badge}`}>
                  {previewSkin.rarity}
                </span>
                <span className="text-[#38bdf8]">{previewSkin.subtitle}</span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[#cbd5e1] tabular-nums">
                  {previewOwned
                    ? previewEquipped
                      ? 'Đang trang bị'
                      : 'Đã sở hữu'
                    : `${previewSkin.price} xu`}
                </span>
              </div>
              <h3 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                {previewSkin.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#cbd5e1]/85 line-clamp-2 max-w-2xl">
                {previewSkin.description}
              </p>

              {/* Interactive Pose & Form Preview Pill Switcher */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {POSE_OPTIONS.map((opt) => {
                  const active = pose === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPose(opt.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-mono-num font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-cyan-500/18 border-[#00f0ff] text-[#67e8f9] shadow-[0_0_12px_rgba(0,240,255,0.22)]'
                          : 'bg-[#070f22]/85 border-white/12 text-[#94a3b8] hover:text-white hover:border-white/30'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setPreviewForm((v) => !v)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-mono-num font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    previewForm
                      ? 'bg-amber-400/20 border-[#facc15] text-[#fef08a] shadow-[0_0_14px_rgba(250,204,21,0.28)]'
                      : 'bg-[#070f22]/85 border-white/12 text-[#94a3b8] hover:text-[#fde047] hover:border-amber-400/45'
                  }`}
                >
                  <Shield className="h-3 w-3" />
                  {previewSkin.skills ? `Dạng ${previewSkin.skills.formShort}` : 'Dạng Bất Tử'}
                </button>
              </div>
            </div>
          </div>

          <div className="relative flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
            {previewOwned ? (
              <button
                type="button"
                disabled={previewEquipped}
                onClick={() => onSelectSkin(previewSkin.id)}
                className={`rounded-xl flex items-center justify-center gap-2 px-5 py-2.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0 transition-all ${
                  previewEquipped
                    ? 'bg-emerald-500/15 border border-[#2ceaa3]/75 text-[#6ee7b7] cursor-default'
                    : 'bg-gradient-to-r from-[#00f0ff] to-[#38bdf8] hover:brightness-110 text-[#040a16] shadow-[0_8px_22px_rgba(0,240,255,0.3)] cursor-pointer'
                }`}
              >
                <Check className="h-4 w-4" />
                {justBoughtId === previewSkin.id
                  ? 'Đã mở khóa!'
                  : previewEquipped
                    ? 'Đang trang bị'
                    : 'Trang bị ngay'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAffordPreview}
                onClick={() => handlePurchase(previewSkin)}
                className={`rounded-xl flex items-center justify-center gap-2 px-5 py-2.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0 tabular-nums transition-all ${
                  canAffordPreview
                    ? 'bg-gradient-to-r from-[#fde047] via-[#facc15] to-[#f59e0b] hover:brightness-110 text-[#050b18] shadow-[0_8px_22px_rgba(250,204,21,0.34)] cursor-pointer'
                    : 'bg-[#0d162c]/90 border border-white/12 text-[#64748b] cursor-not-allowed'
                }`}
              >
                {canAffordPreview ? (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Mở khóa ({previewSkin.price})
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Thiếu {previewSkin.price - walletCoins} xu
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body: Owned Bag -> Divider -> 3-Column Shop Grid */}
        <div className="glass-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {/* Top Section: Skin Đã Sở Hữu */}
          <section aria-label="Skin đã sở hữu">
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="flex items-center gap-2 font-mono-num text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">
                <Sparkles className="h-3.5 w-3.5 text-[#00f0ff]" />
                Skin đã sở hữu
              </h3>
              <span className="font-mono-num text-xs text-[#94a3b8] tabular-nums">
                {ownedSkins.length} trang phục trong túi
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ownedSkins.map((skin) => {
                const isEquipped = skin.id === selectedSkinId;
                const isPreviewing = skin.id === previewSkin.id;
                const rStyle = RARITY_STYLE[skin.rarity] ?? RARITY_STYLE['Mặc định'];
                return (
                  <div
                    key={skin.id}
                    data-testid={`owned-skin-${skin.id}`}
                    onClick={() => setPreviewSkinId(skin.id)}
                    className={`relative rounded-2xl flex flex-col justify-between p-4 border transition-all duration-200 cursor-pointer overflow-hidden ${
                      isEquipped
                        ? 'bg-gradient-to-b from-[#0e2348]/95 to-[#08142c]/95 border-[#00f0ff]/85 shadow-[0_0_24px_rgba(0,240,255,0.2)]'
                        : isPreviewing
                          ? 'bg-[#0b1834]/90 border-white/40'
                          : 'bg-[#081126]/80 border-white/10 hover:border-[#00f0ff]/45 hover:bg-[#0b1732]/90'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-6 top-0 h-[2px] rounded-full bg-gradient-to-r ${rStyle.rim}`}
                    />
                    <div>
                      <div className="flex items-center gap-3.5">
                        <div className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-xl bg-[#050b1a] border border-white/12 overflow-hidden">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-75"
                            style={{ background: rStyle.aura }}
                          />
                          <div className="relative z-10">
                            <CubeSkinPreview
                              skin={skin}
                              size={36}
                              pose={isEquipped ? 'run' : 'idle'}
                              animated={isEquipped}
                            />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-base font-extrabold text-white truncate">
                            {skin.name}
                          </div>
                          <div className="mt-0.5 font-mono-num text-[11px] font-bold text-[#38bdf8] truncate">
                            {skin.subtitle}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-[#cbd5e1]">
                        {skin.description}
                      </p>

                      {skin.skills && (
                        <div className="mt-3 rounded-xl bg-[#050a18]/85 border border-white/10 px-3 py-2 space-y-1 font-mono-num text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#94a3b8]">[F]</span>
                            <span className="font-bold truncate" style={{ color: skin.skills.beamColor }}>
                              {skin.skills.beamName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#94a3b8]">[Q]</span>
                            <span className="font-bold truncate" style={{ color: skin.skills.orbColor }}>
                              {skin.skills.orbName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#94a3b8]">[B]</span>
                            <span className="font-bold truncate" style={{ color: skin.skills.formColor }}>
                              {skin.skills.formName}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className={`font-mono-num text-xs font-bold ${rStyle.text}`}>
                        {skin.price === 0 ? 'Mặc định' : skin.rarity}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewSkinId(skin.id);
                          onSelectSkin(skin.id);
                        }}
                        className={`rounded-xl px-3.5 py-1.5 font-mono-num text-xs font-extrabold whitespace-nowrap transition-all ${
                          isEquipped
                            ? 'bg-emerald-500/15 border border-[#2ceaa3]/75 text-[#6ee7b7] cursor-default'
                            : 'bg-[#00f0ff] hover:bg-[#5ef6ff] text-[#050b18] cursor-pointer'
                        }`}
                      >
                        {isEquipped ? 'Đang dùng' : 'Trang bị'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Hairline Gradient Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

          {/* Bottom Section: 3-Column Frosted-Glass Hero Shop Grid */}
          <section aria-label="Cửa hàng skin">
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="flex items-center gap-2 font-mono-num text-xs font-extrabold uppercase tracking-[0.14em] text-[#fde047]">
                <ShoppingBag className="h-3.5 w-3.5 text-[#facc15]" />
                Cửa hàng skin · Mở khóa bằng xu
              </h3>
              <span className="font-mono-num text-xs text-[#94a3b8] tabular-nums">
                {shopSkins.length > 0 ? `Còn ${shopSkins.length} skin` : 'Đã mở khóa toàn bộ!'}
              </span>
            </div>

            {shopSkins.length === 0 ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-[#2ceaa3]/35 p-6 text-center text-sm text-[#a7f3d0]">
                Bạn đã sưu tầm đủ toàn bộ {CUBE_SKINS.length} skin nhân vật!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {shopSkins.map((skin) => {
                  const canAfford = walletCoins >= skin.price;
                  const missing = Math.max(0, skin.price - walletCoins);
                  const isPreviewing = skin.id === previewSkin.id;
                  const rStyle = RARITY_STYLE[skin.rarity] ?? RARITY_STYLE['Phổ thông'];
                  return (
                    <div
                      key={skin.id}
                      data-testid={`shop-skin-${skin.id}`}
                      onClick={() => setPreviewSkinId(skin.id)}
                      className={`relative rounded-2xl flex flex-col justify-between p-4 border transition-all duration-200 cursor-pointer overflow-hidden ${
                        isPreviewing
                          ? 'bg-[#0d1834]/95 border-[#facc15]/80 shadow-[0_0_22px_rgba(250,204,21,0.18)]'
                          : canAfford
                            ? 'bg-[#081228]/85 border-white/15 hover:border-[#facc15]/65 hover:bg-[#0c1834]/90'
                            : 'bg-[#070f22]/75 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-6 top-0 h-[2px] rounded-full bg-gradient-to-r ${rStyle.rim}`}
                      />
                      <div>
                        <div className="flex items-center gap-3.5">
                          <div className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-xl bg-[#040916] border border-white/12 overflow-hidden">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 opacity-65"
                              style={{ background: rStyle.aura }}
                            />
                            <div className="relative z-10">
                              <CubeSkinPreview
                                skin={skin}
                                size={36}
                                pose={isPreviewing ? 'run' : 'idle'}
                                animated={isPreviewing}
                              />
                            </div>
                            <span
                              aria-hidden="true"
                              className="absolute right-1 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-md bg-[#060b16]/90 border border-[#facc15]/65 text-[#facc15]"
                            >
                              <Lock className="h-2.5 w-2.5" />
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="font-display text-base font-extrabold text-white truncate">
                              {skin.name}
                            </div>
                            <div className="mt-0.5 font-mono-num text-[11px] font-bold text-[#38bdf8] truncate">
                              {skin.subtitle}
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-[#cbd5e1]">
                          {skin.description}
                        </p>

                        {skin.skills && (
                          <div className="mt-3 rounded-xl bg-[#050a18]/85 border border-white/10 px-3 py-2 space-y-1 font-mono-num text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#94a3b8]">[F]</span>
                              <span className="font-bold truncate" style={{ color: skin.skills.beamColor }}>
                                {skin.skills.beamName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#94a3b8]">[Q]</span>
                              <span className="font-bold truncate" style={{ color: skin.skills.orbColor }}>
                                {skin.skills.orbName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#94a3b8]">[B]</span>
                              <span className="font-bold truncate" style={{ color: skin.skills.formColor }}>
                                {skin.skills.formName}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-mono-num text-xs font-extrabold text-[#fde047] tabular-nums whitespace-nowrap">
                          <Coins className="h-3.5 w-3.5 shrink-0 text-[#facc15]" />
                          <span>{skin.price} xu</span>
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePurchase(skin);
                          }}
                          className={`rounded-xl px-3.5 py-1.5 font-mono-num text-xs font-extrabold tabular-nums whitespace-nowrap transition-all ${
                            canAfford
                              ? 'bg-gradient-to-r from-[#fde047] to-[#facc15] hover:brightness-110 text-[#050b18] cursor-pointer'
                              : 'bg-[#0b1326]/90 border border-white/12 text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          {canAfford ? `Mở khóa (${skin.price})` : `Thiếu ${missing} xu`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
