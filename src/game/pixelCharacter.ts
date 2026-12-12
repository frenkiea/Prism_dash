import type { CubeSkin } from './types';

export type PixelAnimState =
  | 'idle'
  | 'run'
  | 'jump_up'
  | 'double_jump'
  | 'fall'
  | 'duck'
  | 'cast';

export interface PixelCharacterOptions {
  anim?: PixelAnimState;
  time?: number;
  flashWhite?: boolean;
  invincible?: boolean;
  invincibleTimeLeft?: number;
  castStyle?: 'kamehameha' | 'purple';
  /** Solid color override for crisp speed/afterimage silhouettes */
  silhouetteColor?: string;
}

/**
 * Chunky, iconic 3/4 side-profile cartoon pixel-art humanoid renderer
 * modeled directly after crisp arcade pixel heroes (bold square-chibi head,
 * unmistakable silhouettes, rich 2-tone shading, expressive 2-pixel eyes,
 * flowing capes/scarves/weapons, and real anime 10s transformation forms).
 *
 * Grid is 24x24 integer pixels so every single pixel is bold, crisp, and
 * readable both at 44px in-game AND inside 64x64 inventory thumbnails.
 * Zero per-frame heap allocations (reuses fixed flat scratch buffers).
 */
const GRID_W = 24;
const GRID_H = 24;
const FLOOR_ROW = 21; // Bottom row of boots/feet inside 24x24 grid
const OUTLINE_COLOR = '#050812';

const mainBuf: Array<string | null> = new Array(GRID_W * GRID_H).fill(null);
const outBuf: Uint8Array = new Uint8Array(GRID_W * GRID_H);
const fxBuf: Array<string | null> = new Array(GRID_W * GRID_H).fill(null);

function clearBuffers(): void {
  mainBuf.fill(null);
  outBuf.fill(0);
  fxBuf.fill(null);
}

function px(x: number, y: number, color: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) return;
  mainBuf[iy * GRID_W + ix] = color;
}

function rect(x: number, y: number, w: number, h: number, color: string): void {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = x0 + Math.round(w);
  const y1 = y0 + Math.round(h);
  for (let row = Math.max(0, y0); row < Math.min(GRID_H, y1); row++) {
    const base = row * GRID_W;
    for (let col = Math.max(0, x0); col < Math.min(GRID_W, x1); col++) {
      mainBuf[base + col] = color;
    }
  }
}

function fxPx(x: number, y: number, color: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) return;
  fxBuf[iy * GRID_W + ix] = color;
}

interface EffectivePalette {
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  top: string;
  topShade: string;
  accent: string;
  bottom: string;
  bottomShade: string;
  shoes: string;
  eye: string;
  prop: string;
  prop2: string;
}

/**
 * Resolves live palette overrides for authentic anime 10s invincibility forms:
 * - Son Goku -> Bản Năng Vô Cực (silver-white hair, glowing silver-cyan eyes)
 * - Vegeta -> Super Saiyan Blue Tiến Hóa (vibrant cyan-cobalt hair & eyes)
 * - Luffy Mũ Rơm -> Gear 5: Nika (cloud-white hair, vest, shorts & ruby eyes)
 * - Naruto Làng Lá -> Lục Đạo Hoàng Kim (blazing golden chakra cloak)
 * - Tử Thần Hồn Kiếm (Ichigo) -> Bankai: Tensa Zangetsu (black-crimson coat & gold eye)
 * - Gojo Satoru -> Vô Lượng Không Xứ (dazzling crystal-cyan Lục Nhãn)
 */
function resolvePalette(skin: CubeSkin, transformed: boolean): EffectivePalette {
  const base = skin.palette;
  const p: EffectivePalette = {
    skin: base.skin,
    skinShade: base.skinShade,
    hair: base.hair,
    hairShade: base.hairShade,
    top: base.top,
    topShade: base.topShade,
    accent: base.accent,
    bottom: base.bottom,
    bottomShade: base.bottomShade,
    shoes: base.shoes,
    eye: base.eye,
    prop: base.prop ?? base.accent,
    prop2: base.prop2 ?? '#ffffff',
  };

  if (!transformed) return p;

  switch (skin.variant) {
    case 'goku':
      // Bản Năng Vô Cực (Mastered Ultra Instinct)
      p.hair = '#f1f5f9';
      p.hairShade = '#94a3b8';
      p.eye = '#38bdf8';
      p.prop2 = '#e0f2fe';
      break;
    case 'vegeta':
      // Super Saiyan Blue Tiến Hóa
      p.hair = '#38bdf8';
      p.hairShade = '#0369a1';
      p.eye = '#00f0ff';
      p.prop2 = '#7dd3fc';
      break;
    case 'luffy':
      // Gear 5: Nika
      p.hair = '#f8fafc';
      p.hairShade = '#cbd5e1';
      p.top = '#f8fafc';
      p.topShade = '#cbd5e1';
      p.bottom = '#e2e8f0';
      p.bottomShade = '#94a3b8';
      p.accent = '#c084fc';
      p.eye = '#ef4444';
      p.prop = '#fde047';
      break;
    case 'naruto':
      // Trạng Thái Hiền Nhân Áo Đỏ (Pain Arc Sage Mode: Crimson Cloak + Black Flame Hem + Golden Sage Eyes)
      p.hair = '#facc15';
      p.hairShade = '#ca8a04';
      p.top = '#dc2626';
      p.topShade = '#991b1b';
      p.bottom = '#ea580c';
      p.bottomShade = '#9a3412';
      p.accent = '#09090b';
      p.eye = '#facc15';
      p.prop = '#f8fafc';
      p.prop2 = '#b91c1c';
      break;
    case 'ichigo':
      // Bankai: Tensa Zangetsu
      p.top = '#09090f';
      p.topShade = '#020206';
      p.accent = '#ff1e56';
      p.prop = '#181825';
      p.prop2 = '#ff1e56';
      p.eye = '#fde047';
      break;
    case 'gojo':
      // Vô Lượng Không Xứ
      p.hair = '#ffffff';
      p.hairShade = '#bae6fd';
      p.eye = '#00f0ff';
      p.accent = '#e879f9';
      break;
    case 'eren':
      // Titan Thủy Tổ glow accents (used in small previews; in-game renders colossal Founding Titan!)
      p.hair = '#1c120d';
      p.hairShade = '#090605';
      p.eye = '#4ade80';
      p.accent = '#facc15';
      break;
    case 'armin':
      // Titan Đại Hình glow accents (used in small previews; in-game renders 2.5x Colossal Titan!)
      p.top = '#b91c1c';
      p.topShade = '#7f1d1d';
      p.eye = '#fef08a';
      p.accent = '#fb923c';
      break;
    default:
      break;
  }

  return p;
}

/** 6-frame smooth arcade run pose data (matching crisp side-runner leg/arm cadence) */
const RUN_POSES = [
  { bob: 0, backLegX: -2, backLegY: 0, frontLegX: 2, frontLegY: -1, backArmX: 2, frontArmX: -2, capeLift: 0 },
  { bob: -1, backLegX: -1, backLegY: -1, frontLegX: 2, frontLegY: 0, backArmX: 1, frontArmX: -1, capeLift: -1 },
  { bob: 0, backLegX: 0, backLegY: 0, frontLegX: 0, frontLegY: 0, backArmX: 0, frontArmX: 0, capeLift: 0 },
  { bob: 0, backLegX: 2, backLegY: -1, frontLegX: -2, frontLegY: 0, backArmX: -2, frontArmX: 2, capeLift: 1 },
  { bob: -1, backLegX: 2, backLegY: 0, frontLegX: -1, frontLegY: -1, backArmX: -1, frontArmX: 1, capeLift: 0 },
  { bob: 0, backLegX: 0, backLegY: 0, frontLegX: 0, frontLegY: 0, backArmX: 0, frontArmX: 0, capeLift: -1 },
] as const;

interface CachedPixelSprite {
  canvas: HTMLCanvasElement;
  /** Packed 576-bit occupancy mask of mainBuf (72 bytes) for exact invincibility spark clipping */
  occ: Uint32Array | null;
}

const SPRITE_CACHE_MAX = 220;
const spriteCache = new Map<string, CachedPixelSprite>();
const STAR_TINT_COLORS = ['#fef08a', '#ffffff', '#fde047', '#a7f3d0'] as const;
const CAN_USE_OFFSCREEN_CACHE = typeof document !== 'undefined';

function getOrBuildCachedSprite(
  key: string,
  needOcc: boolean,
  skin: CubeSkin,
  anim: PixelAnimState,
  time: number,
  wave: number,
  wave2: number,
  isTransformed: boolean,
  castStyle: 'kamehameha' | 'purple',
  flashWhite: boolean,
  silhouetteColor: string | undefined
): CachedPixelSprite | null {
  const existing = spriteCache.get(key);
  if (existing && (!needOcc || existing.occ !== null)) {
    if (spriteCache.size > 160) {
      spriteCache.delete(key);
      spriteCache.set(key, existing);
    }
    return existing;
  }

  const off = existing?.canvas ?? document.createElement('canvas');
  if (!existing) {
    off.width = GRID_W;
    off.height = GRID_H;
  }
  const octx = off.getContext('2d');
  if (!octx) return null;

  clearBuffers();
  const variant = skin.variant;
  const p = resolvePalette(skin, isTransformed);
  if (anim === 'duck') {
    buildDuckSprite(variant, p, wave, isTransformed);
  } else {
    buildStandingSprite(variant, p, anim, time, wave, wave2, isTransformed, castStyle, skin);
  }

  if (!silhouetteColor) {
    for (let y = 0; y < GRID_H; y++) {
      const row = y * GRID_W;
      for (let x = 0; x < GRID_W; x++) {
        if (mainBuf[row + x] !== null) continue;
        const hasNeighbor =
          (x > 0 && mainBuf[row + x - 1] !== null) ||
          (x < GRID_W - 1 && mainBuf[row + x + 1] !== null) ||
          (y > 0 && mainBuf[row - GRID_W + x] !== null) ||
          (y < GRID_H - 1 && mainBuf[row + GRID_W + x] !== null);
        if (hasNeighbor) {
          outBuf[row + x] = 1;
        }
      }
    }

    // Naruto Sage Mode Senjutsu nature-chakra sparks (crimson-orange-gold)
    if (variant === 'naruto' && isTransformed && anim !== 'duck') {
      const sageYOff = wave > 0 ? 0 : -1;
      fxPx(4, 7 + sageYOff, '#fb923c');
      fxPx(3, 13 + sageYOff, '#ef4444');
      fxPx(19, 9 + sageYOff, '#fde047');
      fxPx(18, 16 + sageYOff, '#fb923c');
    }
    // Luffy Gear 5 floating white cloud ribbon behind shoulders
    if (variant === 'luffy' && isTransformed && anim !== 'duck') {
      fxPx(6, 10 + wave, '#ffffff');
      fxPx(7, 9 + wave, '#f1f5f9');
      fxPx(17, 10 - wave, '#ffffff');
      fxPx(18, 11 - wave, '#e2e8f0');
    }
  }

  let occ: Uint32Array | null = existing?.occ ?? null;
  if (needOcc && !occ) {
    occ = new Uint32Array(18); // 18 * 32 = 576 bits
    for (let i = 0; i < GRID_W * GRID_H; i++) {
      if (mainBuf[i] !== null) {
        occ[i >>> 5] |= 1 << (i & 31);
      }
    }
  }

  if (!existing) {
    // 1. Outline pass
    if (!silhouetteColor) {
      octx.fillStyle = flashWhite
        ? '#ffffff'
        : isTransformed && skin.skills
          ? getTransformedOutline(skin)
          : OUTLINE_COLOR;
      for (let y = 0; y < GRID_H; y++) {
        const row = y * GRID_W;
        let x = 0;
        while (x < GRID_W) {
          if (outBuf[row + x] === 0) {
            x++;
            continue;
          }
          const start = x;
          while (x < GRID_W && outBuf[row + x] === 1) x++;
          octx.fillRect(start, y, x - start, 1);
        }
      }
    }

    // 2. Main pixel body pass
    for (let y = 0; y < GRID_H; y++) {
      const row = y * GRID_W;
      let x = 0;
      while (x < GRID_W) {
        const c = mainBuf[row + x];
        if (c === null) {
          x++;
          continue;
        }
        const start = x;
        if (silhouetteColor || flashWhite) {
          while (x < GRID_W && mainBuf[row + x] !== null) x++;
          octx.fillStyle = silhouetteColor ?? '#ffffff';
        } else {
          while (x < GRID_W && mainBuf[row + x] === c) x++;
          octx.fillStyle = c;
        }
        octx.fillRect(start, y, x - start, 1);
      }
    }

    // 3. Outer FX pixel pass (static per pose/wave: charge glow, sage sparks, Nika clouds)
    if (!silhouetteColor) {
      for (let y = 0; y < GRID_H; y++) {
        const row = y * GRID_W;
        for (let x = 0; x < GRID_W; x++) {
          const c = fxBuf[row + x];
          if (!c) continue;
          octx.fillStyle = c;
          octx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  const entry: CachedPixelSprite = { canvas: off, occ };
  if (!existing && spriteCache.size >= SPRITE_CACHE_MAX) {
    const oldest = spriteCache.keys().next().value;
    if (oldest !== undefined) spriteCache.delete(oldest);
  }
  spriteCache.set(key, entry);
  return entry;
}

export function drawPixelCharacter(
  ctx: CanvasRenderingContext2D,
  skin: CubeSkin,
  size: number,
  options: PixelCharacterOptions = {}
): void {
  const {
    anim = 'idle',
    time: rawTime = 0,
    flashWhite = false,
    invincible = false,
    invincibleTimeLeft = 10,
    castStyle = 'kamehameha',
    silhouetteColor,
  } = options;
  const time = Number.isFinite(rawTime) && rawTime > 0 ? rawTime : 0;

  const isWarning = invincible && invincibleTimeLeft < 2.5;
  const warningBlink = isWarning && Math.floor(time * 16) % 2 === 0;
  const isTransformed = invincible && !warningBlink;
  const wave = Math.round(Math.sin(time * (anim === 'run' ? 18 : 6.5)));
  const wave2 = Math.round(Math.cos(time * (anim === 'run' ? 14 : 5)));
  const poseIdx =
    anim === 'run'
      ? ((Math.floor(time * 13) % RUN_POSES.length) + RUN_POSES.length) % RUN_POSES.length
      : anim === 'idle'
        ? Math.sin(time * 4.2) > 0.45
          ? 1
          : 0
        : 0;

  // Map 17 body rows (y=5..21) cleanly onto `size` (44px) so feet sit flush at +size*0.5
  const cell = size / 16.5;
  const originX = -12 * cell;
  const originY = size * 0.5 - (FLOOR_ROW + 1) * cell;

  if (CAN_USE_OFFSCREEN_CACHE) {
    const castKey = anim === 'cast' ? castStyle : '';
    const key = silhouetteColor
      ? `${skin.id}|${anim}|${poseIdx}|${wave}|${wave2}|${isTransformed ? 1 : 0}|${castKey}|S|${silhouetteColor}`
      : `${skin.id}|${anim}|${poseIdx}|${wave}|${wave2}|${isTransformed ? 1 : 0}|${castKey}|${flashWhite ? 1 : 0}`;
    const needOcc = invincible && !silhouetteColor;
    const cached = getOrBuildCachedSprite(
      key,
      needOcc,
      skin,
      anim,
      time,
      wave,
      wave2,
      isTransformed,
      castStyle,
      flashWhite,
      silhouetteColor
    );
    if (cached) {
      const drawW = GRID_W * cell;
      const drawH = GRID_H * cell;
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cached.canvas, originX, originY, drawW, drawH);

      // Subtle golden-white sheen across generic skins during Star-Power invincibility
      if (
        invincible &&
        !skin.skills &&
        !warningBlink &&
        !silhouetteColor &&
        !flashWhite &&
        Math.floor(time * 12) % 3 === 0
      ) {
        const starTint = STAR_TINT_COLORS[Math.floor(time * 16) % STAR_TINT_COLORS.length];
        const tintKey = `${skin.id}|${anim}|${poseIdx}|${wave}|${wave2}|${isTransformed ? 1 : 0}|${castKey}|S|${starTint}`;
        const tintSprite = getOrBuildCachedSprite(
          tintKey,
          false,
          skin,
          anim,
          time,
          wave,
          wave2,
          isTransformed,
          castStyle,
          false,
          starTint
        );
        if (tintSprite) {
          const prevAlpha = ctx.globalAlpha;
          ctx.globalAlpha = prevAlpha * 0.24;
          ctx.drawImage(tintSprite.canvas, originX, originY, drawW, drawH);
          ctx.globalAlpha = prevAlpha;
        }
      }
      ctx.imageSmoothingEnabled = prevSmooth;

      // Dynamic orbiting pixel sparks during invincibility
      if (invincible && !silhouetteColor) {
        const auraColors = getInvincibleSparkColors(skin);
        const phase = Math.floor(time * 14);
        const occ = cached.occ;
        const cy = anim === 'duck' ? 16 : 12;
        const ry = anim === 'duck' ? 5 : 9;
        for (let i = 0; i < 6; i++) {
          const ang = time * 4.8 + (Math.PI * 2 * i) / 6;
          const sx = 12 + Math.round(Math.cos(ang) * 9.5);
          const sy = cy + Math.round(Math.sin(ang) * ry);
          if (sx < 0 || sx >= GRID_W || sy < 0 || sy >= GRID_H) continue;
          const bitIdx = sy * GRID_W + sx;
          if (occ && (occ[bitIdx >>> 5] & (1 << (bitIdx & 31))) !== 0) continue;
          ctx.fillStyle = auraColors[(phase + i) % auraColors.length];
          ctx.fillRect(originX + sx * cell, originY + sy * cell, cell, cell);
        }
      }
      return;
    }
  }

  // Fallback direct rasterization (non-DOM environments)
  clearBuffers();
  const variant = skin.variant;
  const p = resolvePalette(skin, isTransformed);
  if (anim === 'duck') {
    buildDuckSprite(variant, p, wave, isTransformed);
  } else {
    buildStandingSprite(variant, p, anim, time, wave, wave2, isTransformed, castStyle, skin);
  }

  if (!silhouetteColor) {
    for (let y = 0; y < GRID_H; y++) {
      const row = y * GRID_W;
      for (let x = 0; x < GRID_W; x++) {
        if (mainBuf[row + x] !== null) continue;
        const hasNeighbor =
          (x > 0 && mainBuf[row + x - 1] !== null) ||
          (x < GRID_W - 1 && mainBuf[row + x + 1] !== null) ||
          (y > 0 && mainBuf[row - GRID_W + x] !== null) ||
          (y < GRID_H - 1 && mainBuf[row + GRID_W + x] !== null);
        if (hasNeighbor) outBuf[row + x] = 1;
      }
    }
  }

  const pad = 0.08;
  if (!silhouetteColor) {
    ctx.fillStyle = flashWhite
      ? '#ffffff'
      : isTransformed && skin.skills
        ? getTransformedOutline(skin)
        : OUTLINE_COLOR;
    for (let y = 0; y < GRID_H; y++) {
      const row = y * GRID_W;
      let x = 0;
      while (x < GRID_W) {
        if (outBuf[row + x] === 0) {
          x++;
          continue;
        }
        const start = x;
        while (x < GRID_W && outBuf[row + x] === 1) x++;
        ctx.fillRect(
          originX + start * cell - pad,
          originY + y * cell - pad,
          (x - start) * cell + pad * 2,
          cell + pad * 2
        );
      }
    }
  }

  for (let y = 0; y < GRID_H; y++) {
    const row = y * GRID_W;
    let x = 0;
    while (x < GRID_W) {
      const c = mainBuf[row + x];
      if (c === null) {
        x++;
        continue;
      }
      const start = x;
      if (silhouetteColor || flashWhite) {
        while (x < GRID_W && mainBuf[row + x] !== null) x++;
        ctx.fillStyle = silhouetteColor ?? '#ffffff';
      } else {
        while (x < GRID_W && mainBuf[row + x] === c) x++;
        ctx.fillStyle = c;
      }
      ctx.fillRect(
        originX + start * cell - pad,
        originY + y * cell - pad,
        (x - start) * cell + pad * 2,
        cell + pad * 2
      );
    }
  }
}

function getTransformedOutline(skin: CubeSkin): string {
  switch (skin.variant) {
    case 'goku':
      return '#1e293b';
    case 'vegeta':
      return '#082f49';
    case 'luffy':
      return '#3b0764';
    case 'naruto':
      return '#450a0a';
    case 'ichigo':
      return '#4c0519';
    case 'gojo':
      return '#2e1065';
    case 'eren':
      return '#14532d';
    case 'armin':
      return '#7f1d1d';
    default:
      return OUTLINE_COLOR;
  }
}

function getInvincibleSparkColors(skin: CubeSkin): string[] {
  switch (skin.variant) {
    case 'goku':
      return ['#ffffff', '#e0f2fe', '#7dd3fc', '#cbd5e1'];
    case 'vegeta':
      return ['#38bdf8', '#00f0ff', '#e0f2fe', '#60a5fa'];
    case 'luffy':
      return ['#ffffff', '#fef08a', '#f5d0fe', '#e2e8f0'];
    case 'naruto':
      return ['#ef4444', '#fb923c', '#facc15', '#ffffff'];
    case 'ichigo':
      return ['#ff1e56', '#f43f5e', '#fde047', '#09090f'];
    case 'gojo':
      return ['#38bdf8', '#c084fc', '#e879f9', '#ffffff'];
    case 'eren':
      return ['#4ade80', '#facc15', '#fef9c3', '#10b981'];
    case 'armin':
      return ['#ef4444', '#fb923c', '#fde047', '#ffffff'];
    default:
      return ['#fef08a', '#facc15', '#34d399', '#38bdf8', '#ffffff'];
  }
}

/**
 * Standing, Idle, Run (6-frame), Jump, Double Jump, Fall, and Cast poses.
 * Bold chunky 3/4 proportions matching the user's reference sprites:
 * - Head: x = 8..15 (8px wide), y = 4..10 (7px tall)
 * - Torso: x = 9..14 (6px wide), y = 11..16 (6px tall)
 * - Legs: y = 17..21 (5px tall, crisp boots at bottom)
 */
function buildStandingSprite(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  anim: PixelAnimState,
  time: number,
  wave: number,
  wave2: number,
  isTransformed: boolean,
  castStyle: 'kamehameha' | 'purple',
  skin: CubeSkin
): void {
  let bob = 0;
  let backLegX = 0;
  let backLegY = 0;
  let frontLegX = 0;
  let frontLegY = 0;
  let backArmX = 0;
  let frontArmX = 0;
  let capeLift = 0;
  let headX = 8;

  if (anim === 'run') {
    const rawIdx = Number.isFinite(time) ? Math.floor(time * 13) : 0;
    const idx = ((rawIdx % RUN_POSES.length) + RUN_POSES.length) % RUN_POSES.length;
    const pose = RUN_POSES[idx];
    bob = pose.bob;
    backLegX = pose.backLegX;
    backLegY = pose.backLegY;
    frontLegX = pose.frontLegX;
    frontLegY = pose.frontLegY;
    backArmX = pose.backArmX;
    frontArmX = pose.frontArmX;
    capeLift = pose.capeLift;
  } else if (anim === 'idle') {
    bob = Math.sin(time * 4.2) > 0.45 ? -1 : 0;
    capeLift = wave > 0 ? 0 : 1;
  } else if (anim === 'jump_up') {
    bob = -1;
    backLegX = -2;
    backLegY = 0;
    frontLegX = 2;
    frontLegY = -2;
    backArmX = -1;
    frontArmX = 2;
    capeLift = 2;
  } else if (anim === 'fall') {
    bob = 0;
    backLegX = -1;
    backLegY = -1;
    frontLegX = 2;
    frontLegY = 0;
    backArmX = -2;
    frontArmX = 2;
    capeLift = -2;
  } else if (anim === 'double_jump') {
    // Tucked somersault pose
    bob = 0;
    backLegX = -1;
    backLegY = -2;
    frontLegX = 1;
    frontLegY = -2;
    backArmX = 1;
    frontArmX = 1;
    capeLift = -1;
  } else if (anim === 'cast') {
    bob = 0;
    headX = 9;
    backLegX = -2;
    frontLegX = 2;
    backArmX = 3;
    frontArmX = 3;
    capeLift = -1;
  }

  const hy = 4 + bob; // head top (rows 4..10)
  const ty = 11 + bob; // torso top (rows 11..16)
  const ly = 17; // leg hip row (rows 17..21)

  // === 1. BACK PROPS (Capes, Scarves, Zangetsu Sword, Diamond Pickaxe, Long Hair) ===
  drawBackAccessories(variant, p, ty, hy, wave, capeLift, isTransformed);

  // === 2. BACK ARM (shaded for clear depth) ===
  const armColor = getSleeveColor(variant, p, true);
  const handColor = getHandColor(variant, p, true);
  if (anim === 'jump_up') {
    rect(14, ty - 2, 2, 3, armColor);
    rect(15, ty - 3, 2, 2, handColor);
  } else if (anim === 'cast') {
    rect(14, ty + 1, 3, 2, armColor);
    rect(17, ty + 1, 2, 2, handColor);
  } else {
    const bax = 13 + backArmX;
    rect(bax, ty + 1, 2, 3, armColor);
    px(bax, ty + 4, handColor);
    px(bax + 1, ty + 4, handColor);
  }

  // === 3. BACK LEG ===
  drawLeg(variant, p, 10 + backLegX, ly + backLegY, true);

  // === 4. FRONT LEG ===
  drawLeg(variant, p, 12 + frontLegX, ly + frontLegY, false);

  // === 5. TORSO ===
  drawTorso(variant, p, 9, ty, isTransformed);

  // === 6. HEAD, FACE & ICONIC HAIR / HAT / HELMET ===
  drawHead(variant, p, headX, hy, wave, wave2, isTransformed, anim);

  // === 7. FRONT ARM ===
  const fArmColor = getSleeveColor(variant, p, false);
  const fHandColor = getHandColor(variant, p, false);
  if (anim === 'cast') {
    rect(12, ty + 2, 5, 2, fArmColor);
    if (variant === 'goku' || variant === 'brawler') {
      px(16, ty + 2, p.accent);
      px(16, ty + 3, p.accent);
    }
    rect(17, ty + 2, 2, 2, fHandColor);
    // Crisp glowing ki sphere right at cast hands (uses skin signature skill colors!)
    const skillColor =
      castStyle === 'purple'
        ? (skin.skills?.orbColor ?? '#c084fc')
        : (skin.skills?.beamColor ?? '#00f0ff');
    const skillOuter =
      castStyle === 'purple'
        ? (skin.skills?.orbOuter ?? '#7c3aed')
        : (skin.skills?.beamOuter ?? '#0284c7');
    fxPx(20, ty + 1, skillOuter);
    fxPx(21, ty + 1, skillColor);
    fxPx(20, ty + 2, '#ffffff');
    fxPx(21, ty + 2, '#ffffff');
    fxPx(22, ty + 2, skillColor);
    fxPx(20, ty + 3, skillColor);
    fxPx(21, ty + 3, skillOuter);
  } else if (anim === 'jump_up') {
    // Classic Mario / anime uppercut fist lift!
    rect(10, ty, 2, 3, fArmColor);
    rect(9, ty + 2, 2, 2, fHandColor);
  } else if (anim === 'fall') {
    rect(8, ty - 1, 2, 3, fArmColor);
    rect(7, ty - 2, 2, 2, fHandColor);
  } else {
    const fax = 9 + frontArmX;
    rect(fax, ty + 1, 2, 3, fArmColor);
    // Iconic wristband detail for Goku, Vegeta, Brawler
    if (variant === 'goku') {
      rect(fax, ty + 3, 2, 1, '#1d4ed8');
    } else if (variant === 'vegeta') {
      rect(fax, ty + 3, 2, 2, '#f8fafc');
    } else if (variant === 'brawler') {
      rect(fax, ty + 3, 2, 2, '#ef4444');
    } else if (variant === 'plumber') {
      rect(fax, ty + 4, 2, 1, '#ffffff');
    }
    if (variant !== 'vegeta' && variant !== 'brawler') {
      rect(fax, ty + 4, 2, 1, fHandColor);
    }
  }
}

function getSleeveColor(variant: CubeSkin['variant'], p: EffectivePalette, back: boolean): string {
  if (variant === 'adam' || variant === 'eva') return back ? p.skinShade : p.skin;
  if (variant === 'luffy') return back ? p.skinShade : p.skin;
  if (variant === 'goku') return back ? p.topShade : p.top;
  if (variant === 'vegeta') return back ? '#172554' : '#1d4ed8';
  return back ? p.topShade : p.top;
}

function getHandColor(variant: CubeSkin['variant'], p: EffectivePalette, back: boolean): string {
  if (variant === 'vegeta' || variant === 'plumber') return back ? '#cbd5e1' : '#f8fafc';
  if (variant === 'brawler') return back ? '#b91c1c' : '#ef4444';
  if (variant === 'gold_knight') return back ? '#a16207' : '#facc15';
  if (variant === 'ninja') return back ? '#1e1b4b' : '#312e81';
  if (variant === 'cyber_agent') return back ? '#0f172a' : '#38bdf8';
  return back ? p.skinShade : p.skin;
}

function drawBackAccessories(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  ty: number,
  hy: number,
  wave: number,
  capeLift: number,
  isTransformed: boolean
): void {
  const cOff = Math.max(-2, Math.min(2, wave + capeLift));

  if (variant === 'eva') {
    // Flowing long chestnut-brown hair down Eva's back
    rect(5, hy + 2, 3, 7, p.hairShade);
    rect(6, hy + 1, 2, 6, p.hair);
    px(4, hy + 7 + (wave > 0 ? 1 : 0), p.hairShade);
    px(5, hy + 9 + (wave > 0 ? 1 : 0), p.hair);
  } else if (variant === 'brawler') {
    // Dan the Man twin fluttering red headband tails
    rect(5, hy + 2, 3, 1, '#ef4444');
    rect(3, hy + 2 + (wave > 0 ? 1 : 0), 2, 1, '#dc2626');
    rect(4, hy + 4 + (wave < 0 ? -1 : 0), 3, 1, '#b91c1c');
  } else if (variant === 'miner') {
    // Iconic diagonal Diamond Pickaxe strapped behind back (matches screenshot 2!)
    for (let i = 0; i < 6; i++) {
      px(4 + i, ty + 4 - i, '#78350f'); // wooden handle
    }
    // Diamond pick head at upper-left
    px(3, hy + 1, '#22d3ee');
    px(4, hy, '#67e8f9');
    px(5, hy, '#06b6d4');
    px(6, hy + 1, '#67e8f9');
    px(7, hy + 2, '#0891b2');
    px(3, hy + 2, '#0891b2');
  } else if (variant === 'cyber_agent') {
    // Sleek holographic cyan-dark tactical cape (matches Đặc Vụ Pha Lê screenshot!)
    rect(6, ty + 1, 3, 5, '#0e7490');
    rect(4, ty + 2 + Math.min(1, cOff), 3, 4, '#22d3ee');
    rect(3, ty + 3 + Math.min(1, cOff), 2, 2, '#06b6d4');
  } else if (variant === 'ninja') {
    // Flowing purple-magenta neon silk scarf (matches Ninja Bóng Đêm screenshot!)
    rect(6, ty, 3, 2, '#9333ea');
    rect(3, ty + 1 + (wave > 0 ? 1 : 0), 4, 2, '#a855f7');
    rect(1, ty + 2 + cOff, 3, 1, '#c084fc');
    px(1, ty + 3 + cOff, '#7e22ce');
  } else if (variant === 'ichigo') {
    // Massive Zangetsu cleaver sword strapped vertically behind back (matches Tử Thần Hồn Kiếm screenshot!)
    const bladeEdge = isTransformed ? '#ff1e56' : '#e2e8f0';
    const bladeBody = isTransformed ? '#09090f' : '#cbd5e1';
    const bladeDark = isTransformed ? '#881337' : '#64748b';
    // Giant upright blade on the left edge (iconic vertical silhouette from reference!)
    rect(4, hy - 1, 2, 12, bladeBody);
    rect(4, hy, 1, 11, bladeEdge);
    px(5, hy - 2, bladeEdge);
    rect(5, hy + 3, 1, 7, bladeDark);
    // White cloth hilt wrap & crimson tassel at bottom
    rect(4, ty + 5, 2, 2, '#ef4444');
    px(4, ty + 7, '#f8fafc');
    px(3, ty + 6 + (wave > 0 ? 1 : 0), '#dc2626');
    if (isTransformed) {
      // Bankai flowing black-crimson coat tail
      rect(6, ty + 3, 3, 5, '#09090f');
      px(6, ty + 7, '#ff1e56');
    }
  } else if (variant === 'gold_knight') {
    // Flowing royal crimson warrior cape (matches Hiệp Sĩ Hoàng Kim screenshot!)
    rect(6, ty + 1, 3, 6, '#b91c1c');
    rect(4, ty + 2 + Math.min(1, cOff), 3, 5, '#dc2626');
    rect(2, ty + 3 + Math.min(1, cOff), 2, 3, '#ef4444');
  } else if (variant === 'prism_king') {
    // Billowing royal violet sovereign cape (matches Vua Lăng Kính screenshot!)
    rect(6, ty + 1, 3, 6, '#5b21b6');
    rect(3, ty + 1 + Math.min(1, cOff), 4, 5, '#7c3aed');
    rect(1, ty + 2 + Math.min(1, cOff), 3, 3, '#a855f7');
    px(2, ty + 5 + Math.min(1, cOff), '#facc15');
  } else if (variant === 'goku') {
    // Small fluttering blue obi sash tie behind waist
    px(8, ty + 4, '#1d4ed8');
    px(7, ty + 5 + (wave > 0 ? 1 : 0), '#2563eb');
  } else if (variant === 'naruto') {
    // Blue Leaf headband knot tails fluttering behind head
    px(7, hy + 2, '#1e3a8a');
    px(6, hy + 3 + (wave > 0 ? 1 : 0), '#1d4ed8');
    if (isTransformed) {
      // Flowing Crimson Red Sage Cloak tail with black flame hem + giant Mount Myoboku Scroll on back!
      rect(6, ty, 3, 6, '#dc2626');
      rect(3, ty + 1 + Math.min(1, cOff), 4, 5, '#b91c1c');
      rect(1, ty + 2 + Math.min(1, cOff), 3, 4, '#991b1b');
      // Black flame pattern motifs along cloak tail hem
      px(2, ty + 5 + Math.min(1, cOff), '#09090b');
      px(4, ty + 5 + Math.min(1, cOff), '#09090b');
      px(6, ty + 5, '#09090b');
      // Giant white-and-red Summoning Scroll strapped diagonally across back
      rect(4, hy + 3, 2, 4, '#f8fafc');
      px(4, hy + 2, '#b91c1c');
      px(5, hy + 2, '#09090b');
      px(4, ty + 1, '#b91c1c');
      px(5, ty, '#09090b');
    }
  } else if (variant === 'luffy' && isTransformed) {
    // White Gear 5 flowing sash tails
    rect(6, ty + 3, 3, 2, '#f8fafc');
    px(5, ty + 4 + (wave > 0 ? 1 : 0), '#e2e8f0');
  } else if (variant === 'eren' || variant === 'armin') {
    // Iconic dark emerald-green Survey Corps cloak fluttering left with Wings of Freedom crest!
    rect(6, ty, 3, 5, '#14532d');
    rect(3, ty + 1 + Math.min(1, cOff), 4, 4, '#15803d');
    rect(1, ty + 2 + Math.min(1, cOff), 3, 3, '#166534');
    // Tiny white & blue Wings of Freedom emblem pixels on cloak back
    px(4, ty + 2 + Math.min(1, cOff), '#f8fafc');
    px(5, ty + 3 + Math.min(1, cOff), '#38bdf8');
    // Metallic ODM gear hip scabbard canister & angled gleaming Ultrahard Steel blade!
    rect(6, ty + 5, 3, 2, '#64748b');
    px(7, ty + 5, '#cbd5e1');
    px(5, ty + 6, '#e2e8f0');
    px(4, ty + 7, '#f8fafc');
    px(3, ty + 8, '#cbd5e1');
  }
}

function drawLeg(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  x: number,
  y: number,
  isBack: boolean
): void {
  const pant = isBack ? p.bottomShade : p.bottom;
  const boot = isBack ? shadeBoot(p.shoes) : p.shoes;

  if (variant === 'adam' || variant === 'eva') {
    // Barefoot primitive legs
    const legSkin = isBack ? p.skinShade : p.skin;
    rect(x, y, 2, 4, legSkin);
    rect(x, y + 4, 3, 1, legSkin);
    return;
  }

  if (variant === 'luffy') {
    // Blue cuffed shorts -> bare shin -> brown sandals
    rect(x, y, 2, 2, pant);
    rect(x, y + 2, 2, 1, '#f8fafc'); // white fluff cuff
    rect(x, y + 3, 2, 1, isBack ? p.skinShade : p.skin);
    rect(x, y + 4, 3, 1, boot);
    return;
  }

  if (variant === 'goku') {
    // Orange gi pants -> tall royal blue boots with red band & gold trim!
    rect(x, y, 2, 2, pant);
    rect(x, y + 2, 2, 1, '#ef4444'); // iconic red boot lace top
    rect(x, y + 3, 2, 1, isBack ? '#1e3a8a' : '#1d4ed8');
    rect(x, y + 4, 3, 1, isBack ? '#172554' : '#1e40af');
    px(x + 2, y + 4, '#facc15');
    return;
  }

  if (variant === 'vegeta') {
    // Royal blue Saiyan bodysuit -> iconic white boots with gold toe tip!
    rect(x, y, 2, 2, pant);
    rect(x, y + 2, 2, 2, isBack ? '#cbd5e1' : '#f8fafc');
    rect(x, y + 4, 3, 1, isBack ? '#cbd5e1' : '#f8fafc');
    px(x + 2, y + 4, '#facc15');
    return;
  }

  if (variant === 'ichigo') {
    // Wide black hakama pants -> white tabi socks & straw waraji sandals
    rect(x, y, 2, 3, pant);
    rect(x, y + 3, 2, 1, '#f8fafc');
    rect(x, y + 4, 3, 1, boot);
    return;
  }

  if (variant === 'eren' || variant === 'armin') {
    // Crisp white Survey Corps trousers with brown ODM thigh strap -> tall brown riding boots!
    rect(x, y, 2, 2, pant);
    px(x + 1, y + 1, '#78350f'); // leather ODM thigh harness strap
    rect(x, y + 2, 2, 2, boot);
    rect(x, y + 4, 3, 1, boot);
    return;
  }

  // Standard crisp chunky trousers + 2px-wide/3px-toe arcade boot
  rect(x, y, 2, 3, pant);
  rect(x, y + 3, 2, 2, boot);
  px(x + 2, y + 4, boot);
}

function shadeBoot(hex: string): string {
  if (hex === '#f8fafc' || hex === '#ffffff') return '#94a3b8';
  if (hex === '#facc15') return '#a16207';
  if (hex === '#22d3ee' || hex === '#06b6d4') return '#0e7490';
  return '#111827';
}

function drawTorso(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  x: number,
  y: number,
  isTransformed: boolean
): void {
  // Base 6x6 torso block with crisp left-side depth shading
  rect(x, y, 6, 6, p.top);
  rect(x, y, 2, 6, p.topShade);

  switch (variant) {
    case 'adam': {
      // Bare primitive chest + diagonal woven vine strap + ragged green leaf loincloth
      px(x + 2, y, p.accent);
      px(x + 3, y + 1, p.accent);
      px(x + 4, y + 2, p.accent);
      px(x + 2, y + 2, '#65a30d');
      rect(x, y + 4, 6, 2, p.bottom);
      rect(x, y + 4, 2, 2, p.bottomShade);
      px(x + 1, y + 6, p.bottomShade);
      px(x + 3, y + 6, p.bottom);
      px(x + 5, y + 6, p.bottom);
      break;
    }
    case 'eva': {
      // Primitive green leaf bandeau top, midriff skin strip, ragged leaf skirt
      rect(x, y, 6, 3, p.top);
      rect(x, y, 2, 3, p.topShade);
      rect(x, y + 3, 6, 1, p.skin);
      rect(x, y + 3, 2, 1, p.skinShade);
      rect(x - 1, y + 4, 8, 2, p.bottom);
      rect(x - 1, y + 4, 2, 2, p.bottomShade);
      px(x, y + 6, p.bottomShade);
      px(x + 2, y + 6, p.bottom);
      px(x + 4, y + 6, p.bottom);
      px(x + 5, y + 6, p.bottom);
      break;
    }
    case 'brawler': {
      // Crisp white street-fighter tee with dark blue waist belt & red buckle
      rect(x + 2, y, 2, 1, p.skin); // V-neck
      rect(x, y + 4, 6, 1, '#1e293b');
      rect(x + 3, y + 4, 2, 1, '#ef4444');
      rect(x, y + 5, 6, 1, p.bottom);
      break;
    }
    case 'miner': {
      // Classic Steve cyan tunic tucked asymmetrically over blue jeans
      rect(x + 2, y, 2, 1, p.skin);
      rect(x, y + 4, 2, 2, p.bottomShade);
      rect(x + 2, y + 5, 4, 1, p.bottom);
      break;
    }
    case 'plumber': {
      // Red shirt + iconic blue overalls with twin bright yellow buttons
      rect(x + 1, y + 1, 1, 3, p.bottomShade);
      rect(x + 4, y + 1, 1, 3, p.bottom);
      rect(x, y + 3, 6, 3, p.bottom);
      rect(x, y + 3, 2, 3, p.bottomShade);
      px(x + 1, y + 3, '#facc15');
      px(x + 4, y + 3, '#facc15');
      break;
    }
    case 'luffy': {
      // Iconic open red vest showing bare chest (with subtle X-scar!) + golden waist sash
      rect(x + 2, y, 2, 4, p.skin);
      px(x + 3, y + 1, '#d97757'); // X-scar hint
      px(x + 2, y + 2, '#d97757');
      px(x + 1, y + 2, '#facc15'); // gold vest button
      px(x + 4, y + 2, '#facc15');
      rect(x, y + 4, 6, 1, isTransformed ? '#c084fc' : '#facc15'); // waist sash
      rect(x, y + 5, 6, 1, p.bottom);
      break;
    }
    case 'cyber_agent': {
      // Dark spec-ops coat with glowing cyan prism chest core & waist belt
      rect(x + 2, y + 1, 3, 2, '#06b6d4');
      px(x + 3, y + 1, '#a5f3fc');
      rect(x, y + 4, 6, 1, '#22d3ee');
      rect(x + 2, y + 5, 2, 1, '#0891b2');
      break;
    }
    case 'naruto': {
      if (isTransformed) {
        // Iconic Sage Mode Crimson Red Cloak with high collar, orange shirt peek & black flame hem!
        rect(x - 1, y, 8, 5, '#dc2626');
        rect(x - 1, y, 2, 5, '#991b1b');
        // High upturned crimson collar
        rect(x, y - 1, 2, 1, '#b91c1c');
        px(x + 5, y - 1, '#dc2626');
        // Subtle peek of Naruto's black/orange jacket at upper chest
        px(x + 3, y, '#f97316');
        px(x + 3, y + 1, '#18181b');
        // Iconic black flame hem along the lower edge of the red cloak
        px(x - 1, y + 5, '#09090b');
        px(x, y + 4, '#09090b');
        px(x + 2, y + 5, '#09090b');
        px(x + 3, y + 4, '#09090b');
        px(x + 5, y + 5, '#09090b');
        px(x + 6, y + 4, '#09090b');
        rect(x, y + 5, 6, 1, '#ea580c'); // orange pants waist under cloak
        // Re-apply black flame tooth tips overlapping orange pants
        px(x, y + 5, '#09090b');
        px(x + 2, y + 5, '#09090b');
        px(x + 5, y + 5, '#09090b');
      } else {
        // Iconic Naruto Shippuden black upper shoulders + orange jacket + white/blue center zip
        rect(x, y, 6, 2, '#18181b');
        px(x + 3, y, '#f8fafc');
        rect(x + 3, y + 1, 1, 4, '#e2e8f0'); // center zipper
        px(x + 1, y + 2, '#ef4444'); // Uzumaki swirl spot
        rect(x, y + 4, 6, 1, '#18181b');
      }
      break;
    }
    case 'ninja': {
      // Purple-black shinobi armor with neon violet X-harness & belt
      px(x + 1, y + 1, '#a855f7');
      px(x + 2, y + 2, '#c084fc');
      px(x + 3, y + 1, '#a855f7');
      px(x + 4, y + 2, '#a855f7');
      rect(x, y + 4, 6, 1, '#7c3aed');
      px(x + 3, y + 4, '#e879f9');
      break;
    }
    case 'ichigo': {
      // Black Shihakusho robe with crisp white V-collar & diagonal white/red Zanpakuto strap
      px(x + 2, y, '#f8fafc');
      px(x + 3, y + 1, '#f8fafc');
      px(x + 4, y, '#f8fafc');
      px(x + 1, y + 1, isTransformed ? '#ff1e56' : '#f8fafc');
      px(x + 2, y + 2, isTransformed ? '#ff1e56' : '#ef4444');
      px(x + 3, y + 3, isTransformed ? '#ff1e56' : '#f8fafc');
      rect(x, y + 4, 6, 1, isTransformed ? '#ff1e56' : '#f8fafc'); // white obi sash
      break;
    }
    case 'gold_knight': {
      // Gleaming gold breastplate with bright highlight & crimson belt crest
      rect(x + 2, y + 1, 3, 2, '#fef08a');
      px(x + 3, y + 2, '#dc2626'); // ruby chest jewel
      rect(x, y + 4, 6, 1, '#b91c1c');
      rect(x + 3, y + 4, 2, 1, '#fde047');
      break;
    }
    case 'gojo': {
      // High-collar midnight Jujutsu uniform with metallic gold swirl button & subtle violet trim
      rect(x, y, 6, 1, '#312e81');
      px(x + 4, y + 1, '#facc15'); // uniform collar button
      rect(x + 3, y + 2, 1, 3, '#312e81');
      rect(x, y + 5, 6, 1, isTransformed ? '#a855f7' : '#1e1b4b');
      break;
    }
    case 'goku': {
      // Iconic Orange Kame Gi + royal blue undershirt V-neck + white kanji badge + blue obi sash!
      rect(x + 2, y, 3, 2, '#1d4ed8'); // blue undershirt
      px(x + 3, y, p.skin); // neck
      px(x + 4, y + 2, '#f8fafc'); // tiny white Kame kanji emblem!
      rect(x, y + 4, 6, 1, '#1d4ed8'); // blue obi waist sash
      px(x + 3, y + 4, '#2563eb');
      rect(x, y + 5, 6, 1, '#ea580c'); // gi skirt flap
      break;
    }
    case 'vegeta': {
      // Iconic White & Gold ribbed Saiyan battle armor over royal blue bodysuit!
      rect(x, y, 6, 5, '#f8fafc'); // white chestplate
      rect(x, y, 2, 5, '#cbd5e1'); // left shade
      rect(x, y, 2, 1, '#facc15'); // gold left shoulder strap
      rect(x + 4, y, 2, 1, '#facc15'); // gold right shoulder strap
      rect(x + 1, y + 2, 4, 1, '#eab308'); // horizontal Saiyan rib band
      rect(x + 1, y + 4, 4, 1, '#cbd5e1'); // bottom rim
      rect(x, y + 5, 6, 1, '#1d4ed8'); // blue bodysuit waist
      break;
    }
    case 'eren':
    case 'armin': {
      // Cropped tan Survey Corps leather jacket over white undershirt + emerald cloak collar + ODM harness!
      rect(x, y, 6, 1, '#15803d'); // emerald green cloak mantle draped across shoulders
      px(x + 3, y, '#166534');
      rect(x + 2, y + 1, 2, 3, '#f8fafc'); // white inner shirt V
      px(x + 1, y + 2, '#451a03'); // dark leather ODM chest harness
      px(x + 4, y + 2, '#451a03');
      rect(x, y + 4, 6, 1, '#451a03'); // leather ODM waist belt
      px(x + 3, y + 4, '#cbd5e1'); // steel gear buckle
      rect(x, y + 5, 6, 1, '#5c3317'); // brown waist leather skirt flap
      px(x + 5, y + 5, '#94a3b8'); // front steel ODM blade canister glint
      break;
    }
    case 'prism_king': {
      // Royal navy-and-gold sovereign tunic with radiant cyan prism emblem!
      rect(x, y, 6, 1, '#facc15'); // gold shoulder mantle
      rect(x + 2, y + 1, 2, 2, '#38bdf8'); // cyan prism gem
      px(x + 3, y + 1, '#e0f2fe');
      rect(x, y + 4, 6, 1, '#facc15'); // royal gold belt
      px(x + 3, y + 4, '#00f0ff');
      break;
    }
  }
}

function drawHead(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  x: number,
  y: number,
  wave: number,
  wave2: number,
  isTransformed: boolean,
  anim: PixelAnimState
): void {
  // Gold Knight has a full gleaming helmet instead of exposed skin
  if (variant === 'gold_knight') {
    rect(x, y + 1, 8, 6, '#facc15');
    rect(x, y + 1, 2, 6, '#ca8a04');
    rect(x + 2, y + 1, 4, 1, '#fef08a'); // helmet shine
    // T-shaped dark visor slit with fierce glowing eye pixels
    rect(x + 2, y + 3, 6, 2, '#0f172a');
    px(x + 3, y + 3, '#fde047');
    px(x + 6, y + 3, '#fde047');
    rect(x + 4, y + 5, 2, 2, '#1e293b');
    // Iconic tall crimson crest plume on top!
    rect(x + 1, y - 1, 5, 2, '#dc2626');
    rect(x + 2, y - 2, 4, 1, '#ef4444');
    px(x, y - 1 + (wave > 0 ? 1 : 0), '#b91c1c');
    return;
  }

  // Ninja has full dark-violet hooded cowl with crisp eye slit
  if (variant === 'ninja') {
    rect(x, y, 8, 7, '#1e1b4b');
    rect(x, y, 2, 7, '#0f0d24');
    rect(x + 1, y, 6, 1, '#4c1d95'); // hood highlight
    // Exposed eye slit band
    rect(x + 2, y + 3, 6, 2, p.skin);
    px(x + 2, y + 3, p.skinShade);
    px(x + 3, y + 3, '#e879f9'); // crisp glowing magenta-violet eyes
    px(x + 6, y + 3, '#e879f9');
    px(x + 3, y + 4, '#ffffff');
    px(x + 6, y + 4, '#ffffff');
    // Headband accent stripe
    rect(x, y + 2, 8, 1, '#7c3aed');
    px(x + 5, y + 2, '#c084fc');
    return;
  }

  // Standard crisp square-chibi head (8px wide x 7px tall) facing right in 3/4 profile!
  rect(x, y + 1, 8, 6, p.skin);
  rect(x, y + 1, 2, 6, p.skinShade); // left cheek shading for strong 3D pixel feel

  // Crisp expressive eyes (2px tall in 3/4 right-facing profile)
  const eyeY = y + 3;
  if (variant === 'cyber_agent') {
    // Glowing cyan prism visor across eyes (matches Đặc Vụ Pha Lê screenshot!)
    rect(x + 2, eyeY, 6, 2, '#00f0ff');
    rect(x + 3, eyeY, 2, 1, '#ffffff');
    px(x + 7, eyeY + 1, '#0284c7');
  } else {
    // Left eye & Right eye with sclera shine pixel for classic anime/arcade charm!
    px(x + 3, eyeY, p.eye);
    px(x + 3, eyeY + 1, p.eye);
    px(x + 2, eyeY, '#ffffff');
    px(x + 6, eyeY, p.eye);
    px(x + 6, eyeY + 1, p.eye);
    px(x + 5, eyeY, '#ffffff');

    // Crisp confident brow line for heroic anime fighters
    if (
      variant === 'goku' ||
      variant === 'vegeta' ||
      variant === 'ichigo' ||
      variant === 'naruto' ||
      variant === 'brawler'
    ) {
      px(x + 2, eyeY - 1, p.hairShade);
      px(x + 3, eyeY - 1, p.hairShade);
      px(x + 5, eyeY - 1, p.hairShade);
      px(x + 6, eyeY - 1, p.hairShade);
    }

    // Subtle facial signature details
    if (variant === 'luffy') {
      // Iconic tiny scar stitch beneath eye + cheerful grin
      px(x + 3, eyeY + 2, '#b91c1c');
      rect(x + 4, y + 6, 2, 1, '#f8fafc');
    } else if (variant === 'naruto') {
      // Iconic fox whisker marks on cheek + orange-crimson Sage Mode eye pigmentation!
      px(x + 2, eyeY + 2, '#b45309');
      px(x + 7, eyeY + 2, '#b45309');
      if (isTransformed) {
        // Distinct orange-crimson Sage Mode eye makeup & horizontal toad-sage pupil accent
        px(x + 1, eyeY, '#ea580c');
        px(x + 2, eyeY - 1, '#ea580c');
        px(x + 3, eyeY - 1, '#dc2626');
        px(x + 5, eyeY - 1, '#dc2626');
        px(x + 6, eyeY - 1, '#ea580c');
        px(x + 7, eyeY, '#ea580c');
        px(x + 3, eyeY + 1, '#facc15');
        px(x + 6, eyeY + 1, '#facc15');
      }
    } else if (variant === 'plumber') {
      // Iconic Super Mario brown mustache!
      rect(x + 3, y + 5, 5, 1, '#3b1d0a');
      px(x + 4, y + 6, '#3b1d0a');
      px(x + 6, y + 6, '#3b1d0a');
    } else if (variant === 'eva') {
      // Soft rosy cheek pixel
      px(x + 2, eyeY + 2, '#f9a8d4');
      px(x + 7, eyeY + 2, '#f9a8d4');
    } else if (variant === 'gojo') {
      // Un-flared crisp crystal-cyan Lục Nhãn (Six Eyes) with white-lash accent!
      px(x + 2, eyeY - 1, '#e2e8f0');
      px(x + 6, eyeY - 1, '#e2e8f0');
      px(x + 3, eyeY, '#38bdf8');
      px(x + 3, eyeY + 1, '#0284c7');
      px(x + 6, eyeY, '#38bdf8');
      px(x + 6, eyeY + 1, '#0284c7');
      if (isTransformed) {
        px(x + 2, eyeY, '#bae6fd');
        px(x + 5, eyeY, '#bae6fd');
      }
    } else if (anim === 'cast') {
      // Battle shout mouth while unleashing skill
      px(x + 5, y + 6, '#7f1d1d');
    }
  }

  // === ICONIC HAIR / HATS / CROWNS ===
  switch (variant) {
    case 'adam': {
      // Wild messy primitive brown hair + tiny green leaf sprout on top
      rect(x - 1, y, 9, 2, p.hair);
      rect(x - 1, y + 1, 2, 4, p.hairShade);
      px(x + 1, y - 1, p.hair);
      px(x + 4, y - 1, p.hair);
      px(x + 6, y - 1, p.hairShade);
      px(x + 2, y + 2, p.hair);
      px(x + 5, y + 2, p.hair);
      // Cute tiny leaf on hair
      px(x + 3, y - 2, '#4ade80');
      px(x + 4, y - 2, '#22c55e');
      break;
    }
    case 'eva': {
      // Soft wavy chestnut hair + pink wildflower with yellow center behind ear
      rect(x - 1, y, 9, 2, p.hair);
      rect(x - 1, y + 1, 2, 5, p.hairShade);
      px(x + 2, y + 2, p.hair);
      px(x + 5, y + 2, p.hair);
      // Pink flower
      px(x + 1, y + 1, '#f472b6');
      px(x + 2, y, '#f472b6');
      px(x + 1, y, '#fde047');
      break;
    }
    case 'brawler': {
      // Spiky dark hair + iconic Dan the Man red headband!
      rect(x, y - 1, 8, 2, p.hair);
      px(x + 1, y - 2, p.hair);
      px(x + 4, y - 2, p.hair);
      px(x + 6, y - 2, p.hairShade);
      rect(x, y + 1, 2, 3, p.hairShade);
      rect(x, y + 1, 8, 1, '#ef4444'); // red headband across forehead!
      px(x + 2, y + 1, '#f87171');
      break;
    }
    case 'miner': {
      // Clean blocky Minecraft Steve brown hair
      rect(x, y, 8, 2, p.hair);
      rect(x, y, 2, 4, p.hairShade);
      px(x + 7, y + 2, p.hairShade);
      break;
    }
    case 'plumber': {
      // Classic Super Mario red cap with forward brim & crisp white M-circle!
      rect(x, y - 1, 8, 3, '#e11d2e');
      rect(x, y, 2, 2, '#9f1220');
      rect(x + 2, y + 1, 8, 1, '#e11d2e'); // forward cap visor brim
      rect(x + 4, y - 1, 2, 2, '#ffffff'); // white cap emblem
      rect(x, y + 2, 2, 3, p.hair); // brown sideburns
      break;
    }
    case 'luffy': {
      // Iconic wide golden-yellow Straw Hat with red ribbon band (matches screenshot 2!)
      rect(x, y + 1, 8, 2, p.hair); // messy black hair underneath
      rect(x, y + 2, 2, 3, p.hairShade);
      px(x + 3, y + 2, p.hair);
      // Wide straw hat brim sticking out cleanly left & right
      rect(x - 2, y, 12, 1, '#facc15');
      px(x - 2, y, '#eab308');
      px(x + 9, y, '#fef08a');
      // Red hat ribbon band
      rect(x, y - 1, 8, 1, isTransformed ? '#c084fc' : '#dc2626');
      // Straw hat crown dome
      rect(x, y - 3, 8, 2, '#facc15');
      rect(x + 1, y - 3, 6, 1, '#fef08a');
      rect(x, y - 2, 2, 1, '#ca8a04');
      break;
    }
    case 'cyber_agent': {
      // Sleek swept-back silver-white hair (matches Đặc Vụ Pha Lê screenshot!)
      rect(x - 1, y - 1, 9, 3, '#f1f5f9');
      rect(x - 1, y, 2, 3, '#94a3b8');
      rect(x + 1, y - 2, 5, 1, '#ffffff');
      px(x - 2, y + (wave > 0 ? 1 : 0), '#cbd5e1');
      break;
    }
    case 'naruto': {
      // Iconic Naruto spiky golden hair + Leaf Village forehead protector headband!
      rect(x, y - 1, 8, 2, p.hair);
      rect(x, y - 2, 2, 2, p.hairShade);
      px(x + 1, y - 3, p.hair);
      px(x + 3, y - 3, p.hair);
      px(x + 4, y - 2, '#fef9c3');
      px(x + 6, y - 3, p.hair);
      px(x + 8, y - 1, p.hair);
      px(x - 1, y, p.hairShade);
      // Leaf headband (navy cloth + gleaming silver forehead metal plate)
      rect(x, y + 1, 8, 1, '#1e3a8a');
      rect(x + 3, y + 1, 4, 1, '#e2e8f0');
      px(x + 5, y + 1, '#64748b'); // leaf symbol notch
      break;
    }
    case 'ichigo': {
      // Iconic spiky bright-orange Ichigo hair (matches Tử Thần Hồn Kiếm screenshot!)
      rect(x - 1, y - 1, 9, 3, p.hair);
      rect(x - 1, y + 1, 2, 3, p.hairShade);
      px(x, y - 2, p.hairShade);
      px(x + 2, y - 3, p.hair);
      px(x + 3, y - 2, '#fdba74');
      px(x + 5, y - 3, p.hair);
      px(x + 7, y - 2, p.hair);
      px(x + 2, y + 2, p.hair);
      px(x + 5, y + 2, p.hair);
      break;
    }
    case 'gojo': {
      // Tall spiky snow-white Gojo Satoru hair!
      rect(x - 1, y - 1, 9, 3, p.hair);
      rect(x - 1, y + 1, 2, 2, p.hairShade);
      rect(x, y - 2, 8, 1, p.hair);
      px(x, y - 3, p.hairShade);
      px(x + 2, y - 4, '#ffffff');
      px(x + 3, y - 3, p.hair);
      px(x + 5, y - 4, '#ffffff');
      px(x + 6, y - 3, p.hair);
      px(x + 8, y - 2, p.hair);
      px(x + 4, y + 1, p.hair); // slight center hair strand
      break;
    }
    case 'eren': {
      // Windswept shaggy dark-brown Eren Yeager hair with parted anime bangs framing emerald eyes!
      rect(x - 1, y - 1, 9, 3, p.hair);
      rect(x - 1, y + 1, 2, 4, p.hairShade); // shaggy nape strands
      rect(x, y - 2, 7, 1, p.hair);
      px(x + 2, y - 3, '#5c3a21'); // warm brown top hair highlight
      px(x + 5, y - 2, '#5c3a21');
      px(x - 2, y + 1, p.hairShade); // wind-swept back tuft
      px(x + 2, y + 2, p.hair); // parted left bang
      px(x + 4, y + 2, p.hair); // parted center bang
      px(x + 7, y + 2, p.hairShade); // right temple framing lock
      break;
    }
    case 'armin': {
      // Iconic golden-blond Armin Arlert bob / bowl cut framing bright blue eyes!
      rect(x - 1, y - 1, 9, 3, p.hair);
      rect(x - 1, y + 1, 2, 5, p.hairShade); // smooth bob side curtain
      rect(x, y - 2, 7, 1, p.hair);
      rect(x + 2, y - 2, 3, 1, '#fef08a'); // sunny blond top crown sheen
      px(x + 2, y + 2, p.hair); // soft parted blond bangs
      px(x + 4, y + 2, '#fef08a');
      px(x + 6, y + 2, p.hair);
      rect(x + 7, y + 1, 1, 3, p.hairShade); // right cheek bob lock
      break;
    }
    case 'goku': {
      // Unmistakable jagged Saiyan Goku hair flaring left (3 iconic spikes) & right!
      rect(x, y - 1, 8, 3, p.hair);
      rect(x, y + 1, 2, 3, p.hairShade);
      // 3 iconic left-flaring spikes
      rect(x - 3, y - 1, 3, 2, p.hair);
      px(x - 4, y, p.hairShade);
      rect(x - 2, y - 3, 3, 2, p.hair);
      px(x - 3, y - 3, p.hair);
      rect(x - 2, y + 2, 2, 1, p.hairShade);
      // Tall top crown & right spikes
      rect(x + 2, y - 3, 4, 2, p.hair);
      px(x + 3, y - 4, isTransformed ? '#ffffff' : p.hair);
      px(x + 6, y - 3, p.hair);
      rect(x + 7, y - 1, 3, 1, p.hair);
      px(x + 8, y - 2, p.hair);
      // Subtle specular hair shine
      px(x + 3, y - 2, isTransformed ? '#ffffff' : '#334155');
      px(x + 5, y - 1, isTransformed ? '#e0f2fe' : '#334155');
      // Signature bangs dropping between eyebrows
      px(x + 4, y + 2, p.hair);
      if (wave2 > 0 && isTransformed) {
        fxPx(x + 3, y - 5, '#e0f2fe');
      }
      break;
    }
    case 'vegeta': {
      // Unmistakable tall flame-shaped Vegeta hair + sharp widow's peak!
      rect(x, y - 1, 8, 2, p.hair);
      rect(x, y + 1, 2, 3, p.hairShade);
      // Tall rising flame silhouette narrowing toward apex
      rect(x, y - 3, 8, 2, p.hair);
      rect(x + 1, y - 4, 6, 1, p.hair);
      rect(x + 2, y - 5, 4, 1, isTransformed ? '#7dd3fc' : p.hair);
      px(x + 3, y - 6, isTransformed ? '#e0f2fe' : p.hair);
      px(x - 1, y - 2, p.hairShade);
      px(x + 8, y - 2, p.hair);
      // Iconic sharp center V widow's peak!
      px(x + 4, y + 1, p.hair);
      px(x + 4, y + 2, p.hair);
      // High-contrast hair sheen
      px(x + 2, y - 3, isTransformed ? '#bae6fd' : '#334155');
      px(x + 5, y - 2, isTransformed ? '#7dd3fc' : '#334155');
      break;
    }
    case 'prism_king': {
      // Silver-white sovereign hair + gleaming golden-cyan Crown of Light (matches screenshot 1!)
      rect(x, y, 8, 2, p.hair);
      rect(x, y + 1, 2, 3, p.hairShade);
      // Royal Gold Crown with 3 jagged points & cyan center jewel!
      rect(x, y - 2, 8, 2, '#facc15');
      px(x, y - 3, '#fde047');
      px(x + 3, y - 4, '#fef08a');
      px(x + 4, y - 4, '#fef08a');
      px(x + 7, y - 3, '#fde047');
      rect(x + 3, y - 2, 2, 1, '#00f0ff'); // glowing prism crown gem
      px(x + 1, y - 1, '#eab308');
      break;
    }
  }
}

/**
 * Low aerodynamic crouch-slide sprite for Ducking (`Lép xuống` — fits cleanly inside 22px hitbox!).
 * Anchored flush at FLOOR_ROW (y = 21).
 */
function buildDuckSprite(
  variant: CubeSkin['variant'],
  p: EffectivePalette,
  wave: number,
  isTransformed: boolean
): void {
  const hy = 12; // compact low head top (y=12..18 -> total height only ~10px!)
  const ty = 17;

  // Flowing back scarf/cape/hair streaming horizontally behind the slide!
  if (variant === 'gold_knight') {
    rect(1, ty + (wave > 0 ? 0 : 1), 6, 3, '#dc2626');
  } else if (variant === 'prism_king') {
    rect(1, ty + (wave > 0 ? 0 : 1), 6, 3, '#7c3aed');
  } else if (variant === 'ninja') {
    rect(1, ty - 1 + (wave > 0 ? 1 : 0), 6, 2, '#a855f7');
  } else if (variant === 'cyber_agent') {
    rect(2, ty + (wave > 0 ? 0 : 1), 5, 2, '#22d3ee');
  } else if (variant === 'ichigo') {
    rect(1, hy + 2, 7, 2, isTransformed ? '#09090f' : '#e2e8f0');
    px(1, hy + 2, isTransformed ? '#ff1e56' : '#ffffff');
  } else if (variant === 'brawler') {
    rect(2, hy + 1 + (wave > 0 ? 1 : 0), 5, 1, '#ef4444');
  } else if (variant === 'eva') {
    rect(3, hy + 2, 4, 4, p.hairShade);
  } else if (variant === 'naruto' && isTransformed) {
    // Flowing red Sage cloak & summoning scroll trailing cleanly while sliding!
    rect(1, ty, 6, 3, '#dc2626');
    px(2, ty + 2 + (wave > 0 ? 1 : 0), '#09090b');
    px(4, ty + 2, '#09090b');
    rect(3, hy + 3, 3, 2, '#f8fafc');
    px(3, hy + 3, '#b91c1c');
  }

  // Sliding extended torso & bent legs flush along FLOOR_ROW (21)
  rect(6, ty, 8, 4, p.top);
  rect(6, ty, 3, 4, p.topShade);
  if (variant === 'vegeta') {
    rect(7, ty, 6, 3, '#f8fafc');
    rect(7, ty + 1, 6, 1, '#facc15');
  } else if (variant === 'goku') {
    rect(11, ty, 2, 4, '#1d4ed8');
  } else if (variant === 'luffy') {
    rect(10, ty, 2, 4, isTransformed ? '#c084fc' : '#facc15');
  } else if (variant === 'adam' || variant === 'eva') {
    rect(6, ty + 1, 5, 3, p.bottom);
  }

  // Forward extended sliding boots at rows 19..21
  rect(13, 19, 5, 3, p.bottom);
  rect(17, 19, 3, 3, p.shoes);
  rect(4, 20, 4, 2, p.shoes);

  // Tucked head right above hips so the player stays unmistakably recognizable while sliding!
  drawHead(variant, p, 8, hy, wave, 0, isTransformed, 'duck');
}
