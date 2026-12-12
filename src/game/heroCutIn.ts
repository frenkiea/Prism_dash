import { paintStylizedHeroBust } from './heroCutInPortraits';
import type { CubeSkin, HollowPurpleState } from './types';

type FocalStyle =
  | 'final_flash'
  | 'spirit_bomb'
  | 'haki_punch'
  | 'rasenshuriken'
  | 'mugetsu'
  | 'prism_galaxy'
  | 'excalibur'
  | 'shadow_shuriken'
  | 'orbital_ion'
  | 'fire_burst'
  | 'diamond_quake'
  | 'titan_explosion';

interface HeroPalette {
  /** Deep left-edge translucent ribbon backdrop [r,g,b] */
  deepRgb: readonly [number, number, number];
  /** Mid ribbon tint [r,g,b] */
  midRgb: readonly [number, number, number];
  /** Bright right accent energy [r,g,b] */
  brightRgb: readonly [number, number, number];
  /** Hot pale highlight [r,g,b] */
  paleRgb: readonly [number, number, number];
  /** Dual chromatic ghost split colors during charge & launch snap */
  splitA: string;
  splitB: string;
  /** Release rim-flash tint */
  flashTint: string;
  /** Vietnamese headline vertical gradient bottom stop */
  titleMid: string;
  titleBot: string;
  /** Sub-label mono accent color */
  subColor: string;
  /** Dynamic Vietnamese charge-phase text */
  chargeMain: string;
  chargeSub: string;
  /** Custom fingertip/weapon energy effect style */
  focalStyle: FocalStyle;
  /** Optional subtle colored outer stroke painted behind cutout for dark hair/robes */
  rimOutline?: string;
}

interface ImageHeroConfig {
  src: string;
  /** Normalized crop window [x, y, w, h] on the 16:9 source image */
  crop: readonly [number, number, number, number];
  /** Charge swirling anchor in source [0..1] coords */
  snapSrc: readonly [number, number];
  /** Release energy flare & plaque origin in source [0..1] coords */
  tipSrc: readonly [number, number];
  /** Lower diagonal slash in cropped [0..1] space: [yAtLeft(0), yAtCx(0.88)] */
  lowerSlash: readonly [number, number];
  /** Upper diagonal slash in cropped [0..1] space: [yLeft, yRight] */
  upperSlash: readonly [number, number];
  /** Skip seeding bottom border for x <= this fraction (protects torso cut) */
  bottomSeedMinX: number;
  /** Skip seeding top border inside [minX, maxX] if dark hair touches top edge */
  topSeedSkip?: readonly [number, number];
  /** Adaptive charcoal background knockout (protects pure #000000 black anime hair) */
  adaptiveCharcoalBg?: boolean;
  /** Bright hand zone where slightly looser halo cutoff removes dark JPEG rim */
  handZoneX?: number;
}

const CUTIN_BASE = `${import.meta.env.BASE_URL}src/assets/images/`;

const IMAGE_HERO_CONFIGS: Record<string, ImageHeroConfig> = {
  vegeta: {
    src: `${CUTIN_BASE}vegeta_final_flash_cutin_1796741359392.jpg`,
    crop: [0.02, 0.0, 0.80, 0.94],
    snapSrc: [0.68, 0.60],
    tipSrc: [0.752, 0.585],
    lowerSlash: [0.97, 0.80],
    upperSlash: [0.055, 0.015],
    bottomSeedMinX: 0.40,
    handZoneX: 0.66,
  },
  goku: {
    src: `${CUTIN_BASE}goku_spirit_bomb_cutin_1796741364421.jpg`,
    crop: [0.0, 0.0, 0.92, 0.94],
    snapSrc: [0.818, 0.485],
    tipSrc: [0.872, 0.455],
    lowerSlash: [0.955, 0.655],
    upperSlash: [0.048, 0.015],
    bottomSeedMinX: 0.48,
    topSeedSkip: [0.27, 0.45],
    adaptiveCharcoalBg: true,
    handZoneX: 0.78,
  },
  luffy: {
    src: `${CUTIN_BASE}luffy_haki_punch_cutin_1796741367445.jpg`,
    crop: [0.0, 0.03, 0.94, 0.95],
    snapSrc: [0.83, 0.58],
    tipSrc: [0.898, 0.57],
    lowerSlash: [0.965, 0.755],
    upperSlash: [0.055, 0.018],
    bottomSeedMinX: 0.42,
  },
  naruto: {
    src: `${CUTIN_BASE}naruto_rasenshuriken_cutin_1796741371572.jpg`,
    crop: [0.0, 0.0, 0.98, 0.96],
    snapSrc: [0.88, 0.63],
    tipSrc: [0.942, 0.595],
    lowerSlash: [0.985, 0.825],
    upperSlash: [0.048, 0.015],
    bottomSeedMinX: 0.40,
    handZoneX: 0.78,
  },
  ichigo: {
    src: `${CUTIN_BASE}ichigo_mugetsu_cutin_1796741372159.jpg`,
    crop: [0.0, 0.10, 0.99, 0.82],
    snapSrc: [0.76, 0.485],
    tipSrc: [0.958, 0.39],
    lowerSlash: [0.955, 0.60],
    upperSlash: [0.065, 0.02],
    bottomSeedMinX: 0.36,
  },
  eren: {
    src: `${CUTIN_BASE}eren_s1_bite_blood_cutin_1796746392330.jpg`,
    crop: [0.0, 0.0, 0.96, 0.96],
    snapSrc: [0.65, 0.65],
    tipSrc: [0.76, 0.56],
    lowerSlash: [0.985, 0.78],
    upperSlash: [0.055, 0.018],
    bottomSeedMinX: 0.96,
    topSeedSkip: [0.24, 0.82],
    handZoneX: 0.72,
  },
  armin: {
    src: `${CUTIN_BASE}armin_colossal_bite_cutin_1796746842783.jpg`,
    crop: [0.0, 0.0, 0.96, 0.96],
    snapSrc: [0.55, 0.56],
    tipSrc: [0.68, 0.52],
    lowerSlash: [0.985, 0.78],
    upperSlash: [0.055, 0.018],
    bottomSeedMinX: 0.70,
    topSeedSkip: [0.20, 0.66],
    handZoneX: 0.68,
  },
  'prism-king': {
    src: `${CUTIN_BASE}prism_king_galaxy_cutin_1796741373517.jpg`,
    crop: [0.0, 0.01, 0.99, 0.95],
    snapSrc: [0.895, 0.66],
    tipSrc: [0.962, 0.648],
    lowerSlash: [0.98, 0.805],
    upperSlash: [0.05, 0.015],
    bottomSeedMinX: 0.58,
    handZoneX: 0.78,
  },
};

const HERO_PALETTES: Record<string, HeroPalette> = {
  vegeta: {
    deepRgb: [38, 22, 4],
    midRgb: [146, 84, 8],
    brightRgb: [250, 204, 21],
    paleRgb: [254, 249, 195],
    splitA: '#fde047',
    splitB: '#38bdf8',
    flashTint: '#fef9c3',
    titleMid: '#fef08a',
    titleBot: '#f59e0b',
    subColor: '#fde047',
    chargeMain: 'TỤ KI TỐI ĐA',
    chargeSub: 'HOÀNG TỬ SAIYAN',
    focalStyle: 'final_flash',
  },
  goku: {
    deepRgb: [6, 22, 52],
    midRgb: [12, 82, 162],
    brightRgb: [56, 189, 248],
    paleRgb: [224, 242, 254],
    splitA: '#38bdf8',
    splitB: '#fb923c',
    flashTint: '#e0f2fe',
    titleMid: '#bae6fd',
    titleBot: '#38bdf8',
    subColor: '#7dd3fc',
    chargeMain: 'HỘI TỤ NGUYÊN KHÍ',
    chargeSub: 'SON GOKU · ĐANG TỤ',
    focalStyle: 'spirit_bomb',
    rimOutline: 'rgba(56, 189, 248, 0.92)',
  },
  luffy: {
    deepRgb: [44, 5, 14],
    midRgb: [145, 16, 40],
    brightRgb: [255, 30, 66],
    paleRgb: [254, 205, 211],
    splitA: '#ff1e42',
    splitB: '#facc15',
    flashTint: '#fecdd3',
    titleMid: '#fda4af',
    titleBot: '#ff1e42',
    subColor: '#fb7185',
    chargeMain: 'BỌC HAKI VŨ TRANG',
    chargeSub: 'GEAR 3 · THỔI PHỒNG',
    focalStyle: 'haki_punch',
  },
  naruto: {
    deepRgb: [5, 28, 44],
    midRgb: [10, 108, 138],
    brightRgb: [34, 211, 238],
    paleRgb: [207, 250, 254],
    splitA: '#22d3ee',
    splitB: '#f97316',
    flashTint: '#cffafe',
    titleMid: '#a5f3fc',
    titleBot: '#06b6d4',
    subColor: '#67e8f9',
    chargeMain: 'PHONG ĐỘN · TỤ XOÁY',
    chargeSub: 'CHAKRA LÀNG LÁ',
    focalStyle: 'rasenshuriken',
  },
  ichigo: {
    deepRgb: [28, 3, 12],
    midRgb: [112, 12, 38],
    brightRgb: [255, 30, 86],
    paleRgb: [255, 204, 221],
    splitA: '#ff1e56',
    splitB: '#94a3b8',
    flashTint: '#ffe4e6',
    titleMid: '#fda4af',
    titleBot: '#e11d48',
    subColor: '#fb7185',
    chargeMain: 'NGUYỆT NHA GIẢI PHÓNG',
    chargeSub: 'TỬ THẦN HỒN KIẾM',
    focalStyle: 'mugetsu',
    rimOutline: 'rgba(255, 30, 86, 0.85)',
  },
  eren: {
    deepRgb: [10, 32, 18],
    midRgb: [132, 76, 10],
    brightRgb: [250, 204, 21],
    paleRgb: [254, 249, 195],
    splitA: '#facc15',
    splitB: '#10b981',
    flashTint: '#fef9c3',
    titleMid: '#fef08a',
    titleBot: '#f59e0b',
    subColor: '#4ade80',
    chargeMain: 'CẮN TAY HÓA TITAN',
    chargeSub: 'EREN YEAGER · TRINH SÁT ĐOÀN',
    focalStyle: 'titan_explosion',
  },
  armin: {
    deepRgb: [46, 8, 8],
    midRgb: [168, 42, 12],
    brightRgb: [251, 146, 60],
    paleRgb: [254, 240, 138],
    splitA: '#ef4444',
    splitB: '#facc15',
    flashTint: '#fed7aa',
    titleMid: '#fef08a',
    titleBot: '#ef4444',
    subColor: '#fb923c',
    chargeMain: 'CẮN TAY HÓA ĐẠI HÌNH',
    chargeSub: 'ARMIN ARLERT · TRINH SÁT ĐOÀN',
    focalStyle: 'titan_explosion',
  },
  'prism-king': {
    deepRgb: [14, 14, 52],
    midRgb: [46, 56, 152],
    brightRgb: [56, 189, 248],
    paleRgb: [240, 249, 255],
    splitA: '#38bdf8',
    splitB: '#e879f9',
    flashTint: '#ffffff',
    titleMid: '#bae6fd',
    titleBot: '#e879f9',
    subColor: '#fde047',
    chargeMain: 'KHAI MỞ LĂNG KÍNH',
    chargeSub: 'VUA LĂNG KÍNH · TỐI THƯỢNG',
    focalStyle: 'prism_galaxy',
  },
  'gold-knight': {
    deepRgb: [42, 22, 4],
    midRgb: [152, 88, 10],
    brightRgb: [250, 204, 21],
    paleRgb: [254, 249, 195],
    splitA: '#fde047',
    splitB: '#ef4444',
    flashTint: '#fef9c3',
    titleMid: '#fef08a',
    titleBot: '#eab308',
    subColor: '#fde047',
    chargeMain: 'THÁNH QUANG TỤ KIẾM',
    chargeSub: 'HIỆP SĨ HOÀNG KIM',
    focalStyle: 'excalibur',
  },
  'shadow-ninja': {
    deepRgb: [20, 6, 44],
    midRgb: [88, 28, 135],
    brightRgb: [168, 85, 247],
    paleRgb: [243, 232, 255],
    splitA: '#a855f7',
    splitB: '#38bdf8',
    flashTint: '#f5d0fe',
    titleMid: '#e9d5ff',
    titleBot: '#a855f7',
    subColor: '#e879f9',
    chargeMain: 'ẢNH THUẬT KẾT ẤN',
    chargeSub: 'NINJA BÓNG ĐÊM',
    focalStyle: 'shadow_shuriken',
  },
  'cyber-agent': {
    deepRgb: [4, 24, 42],
    midRgb: [8, 96, 138],
    brightRgb: [0, 240, 255],
    paleRgb: [224, 242, 254],
    splitA: '#00f0ff',
    splitB: '#818cf8',
    flashTint: '#e0f2fe',
    titleMid: '#a5f3fc',
    titleBot: '#00f0ff',
    subColor: '#67e8f9',
    chargeMain: 'KHÓA MỤC TIÊU ION',
    chargeSub: 'ĐẶC VỤ PHA LÊ',
    focalStyle: 'orbital_ion',
  },
  'dan-brawler': {
    deepRgb: [46, 14, 4],
    midRgb: [164, 52, 12],
    brightRgb: [249, 115, 22],
    paleRgb: [255, 237, 213],
    splitA: '#fb923c',
    splitB: '#ef4444',
    flashTint: '#ffedd5',
    titleMid: '#fed7aa',
    titleBot: '#f97316',
    subColor: '#fdba74',
    chargeMain: 'DỒN LỰC LIÊN HOÀN',
    chargeSub: 'VÕ SĨ PHỐ',
    focalStyle: 'fire_burst',
  },
  'steve-miner': {
    deepRgb: [4, 28, 48],
    midRgb: [14, 116, 144],
    brightRgb: [56, 189, 248],
    paleRgb: [224, 242, 254],
    splitA: '#38bdf8',
    splitB: '#2dd4bf',
    flashTint: '#e0f2fe',
    titleMid: '#bae6fd',
    titleBot: '#06b6d4',
    subColor: '#67e8f9',
    chargeMain: 'NẠP TINH THỂ KIM CƯƠNG',
    chargeSub: 'THỢ MỎ KIM CƯƠNG',
    focalStyle: 'diamond_quake',
  },
  'plumber-hero': {
    deepRgb: [48, 12, 8],
    midRgb: [172, 42, 14],
    brightRgb: [249, 115, 22],
    paleRgb: [254, 243, 199],
    splitA: '#facc15',
    splitB: '#ef4444',
    flashTint: '#fef3c7',
    titleMid: '#fde68a',
    titleBot: '#f97316',
    subColor: '#fde047',
    chargeMain: 'BÙNG CHÁY SAO LỬA',
    chargeSub: 'THỢ SỬA ỐNG',
    focalStyle: 'fire_burst',
  },
};

const VECTOR_ANCHORS: Record<
  string,
  { snap: readonly [number, number]; tip: readonly [number, number]; lowerSlash: readonly [number, number] }
> = {
  'gold-knight': { snap: [0.58, 0.50], tip: [0.855, 0.375], lowerSlash: [0.955, 0.62] },
  'shadow-ninja': { snap: [0.74, 0.43], tip: [0.815, 0.41], lowerSlash: [0.955, 0.61] },
  'cyber-agent': { snap: [0.76, 0.45], tip: [0.845, 0.425], lowerSlash: [0.955, 0.62] },
  'dan-brawler': { snap: [0.76, 0.47], tip: [0.835, 0.465], lowerSlash: [0.955, 0.64] },
  'steve-miner': { snap: [0.76, 0.42], tip: [0.835, 0.425], lowerSlash: [0.955, 0.64] },
  'plumber-hero': { snap: [0.76, 0.45], tip: [0.815, 0.435], lowerSlash: [0.955, 0.63] },
};

interface CutoutSpriteCache {
  cutout: HTMLCanvasElement;
  glowTint: HTMLCanvasElement;
  splitATint: HTMLCanvasElement;
  splitBTint: HTMLCanvasElement;
  aspect: number;
  snapCropped: readonly [number, number];
  tipCropped: readonly [number, number];
  lowerLeft: number;
  lowerAt088: number;
  upperLeft: number;
  upperRight: number;
  isVectorFallback?: boolean;
}

function rgba(rgb: readonly [number, number, number], a: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;
}

function makeLowerSlashFn(left: number, at088: number): (cx: number) => number {
  return (cx: number) => left + (at088 - left) * (cx / 0.88);
}

/**
 * Unified Arena-of-Valor (Tulen Gojo Satoru) diagonal sumi-e ink-slash ultimate
 * cut-in renderer for every non-Gojo hero skin.
 *
 * Uses generated high-res cel-shaded anime art for Vegeta, Son Goku, Luffy,
 * Naruto, Ichigo, and Prism King (with adaptive edge-seeded BFS background removal),
 * and bespoke cached cel-shaded anime vector busts for Gold Knight, Shadow Ninja,
 * Cyber Agent, Dan Brawler, Steve Miner, and Plumber Hero (also serving as instant
 * zero-broken-image fallbacks while external images load).
 */
export class HeroCutInEffect {
  private caches = new Map<string, CutoutSpriteCache>();
  private loadingIds = new Set<string>();

  /** Eagerly preloads the portrait cache for a given skin ID (no-op if already queued/ready). */
  public preloadSkin(skinId: string, skin?: CubeSkin): void {
    if (typeof document === 'undefined') return;
    const imgCfg = IMAGE_HERO_CONFIGS[skinId];
    if (imgCfg) {
      if (this.loadingIds.has(skinId)) return;
      if (typeof Image === 'undefined') return;
      this.loadingIds.add(skinId);

      const palette = this.getPalette(skinId, skin);
      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        const runBuild = () => {
          try {
            const built = this.buildImageCutoutCache(img, imgCfg, palette);
            this.caches.set(skinId, built);
          } catch {
            // Keep stylized vector fallback cleanly
          }
        };
        const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
          .requestIdleCallback;
        if (typeof ric === 'function') {
          ric(runBuild, { timeout: 600 });
        } else {
          window.setTimeout(runBuild, 16);
        }
      };
      img.onerror = () => {
        // Vector fallback remains intact
      };
      img.src = imgCfg.src;
      return;
    }

    if (!this.caches.has(skinId)) {
      const palette = this.getPalette(skinId, skin);
      this.caches.set(skinId, this.buildVectorBustCache(skinId, palette, skin));
    }
  }

  private getOrCreateSprite(skin: CubeSkin): CutoutSpriteCache | null {
    if (typeof document === 'undefined') return null;
    const existing = this.caches.get(skin.id);
    if (IMAGE_HERO_CONFIGS[skin.id] && !this.loadingIds.has(skin.id)) {
      this.preloadSkin(skin.id, skin);
    }
    if (existing) return existing;

    const palette = this.getPalette(skin.id, skin);
    const built = this.buildVectorBustCache(skin.id, palette, skin, Boolean(IMAGE_HERO_CONFIGS[skin.id]));
    this.caches.set(skin.id, built);
    return built;
  }

  private getPalette(skinId: string, skin?: CubeSkin): HeroPalette {
    const preset = HERO_PALETTES[skinId];
    if (preset) return preset;
    const accent = skin?.skills?.orbColor ?? '#38bdf8';
    return {
      deepRgb: [12, 18, 42],
      midRgb: [36, 78, 146],
      brightRgb: [56, 189, 248],
      paleRgb: [224, 242, 254],
      splitA: accent,
      splitB: '#ffffff',
      flashTint: '#f0f9ff',
      titleMid: '#e0f2fe',
      titleBot: accent,
      subColor: accent,
      chargeMain: 'ĐANG TỤ LỰC',
      chargeSub: (skin?.name ?? 'ANH HÙNG').toUpperCase(),
      focalStyle: 'orbital_ion',
    };
  }

  private buildVectorBustCache(
    skinId: string,
    palette: HeroPalette,
    skin?: CubeSkin,
    isVectorFallback = false
  ): CutoutSpriteCache {
    const w = 480;
    const h = 246;
    const anchors = VECTOR_ANCHORS[skinId] ?? {
      snap: [0.72, 0.45] as const,
      tip: [0.80, 0.43] as const,
      lowerSlash: [0.955, 0.62] as const,
    };

    const cutout = document.createElement('canvas');
    cutout.width = w;
    cutout.height = h;
    const ctx = cutout.getContext('2d');
    if (ctx) {
      paintStylizedHeroBust(
        ctx,
        w,
        h,
        skinId,
        skin?.skills?.orbColor ?? '#38bdf8',
        palette.titleMid
      );

      // Slice cleanly along exact diagonal lower Tulen Gojo Satoru ink-slash slope
      const lowerCy = makeLowerSlashFn(anchors.lowerSlash[0], anchors.lowerSlash[1]);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * lowerCy(1));
      ctx.lineTo(0, h * lowerCy(0));
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    return {
      cutout,
      glowTint: this.createTintedSilhouette(cutout, palette.flashTint),
      splitATint: this.createTintedSilhouette(cutout, palette.splitA),
      splitBTint: this.createTintedSilhouette(cutout, palette.splitB),
      aspect: w / h,
      snapCropped: anchors.snap,
      tipCropped: anchors.tip,
      lowerLeft: anchors.lowerSlash[0],
      lowerAt088: anchors.lowerSlash[1],
      upperLeft: 0.068,
      upperRight: 0.02,
      isVectorFallback,
    };
  }

  private buildImageCutoutCache(
    img: HTMLImageElement,
    cfg: ImageHeroConfig,
    palette: HeroPalette
  ): CutoutSpriteCache {
    const [cx0, cy0, cw, ch] = cfg.crop;
    const srcX = Math.round(img.naturalWidth * cx0);
    const srcY = Math.round(img.naturalHeight * cy0);
    const srcW = Math.max(1, Math.round(img.naturalWidth * cw));
    const srcH = Math.max(1, Math.round(img.naturalHeight * ch));

    const maxW = 480;
    const scale = srcW > maxW ? maxW / srcW : 1;
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = w;
    rawCanvas.height = h;
    const ctx = rawCanvas.getContext('2d', { willReadFrequently: true });
    const snapCropped: readonly [number, number] = [(cfg.snapSrc[0] - cx0) / cw, (cfg.snapSrc[1] - cy0) / ch];
    const tipCropped: readonly [number, number] = [(cfg.tipSrc[0] - cx0) / cw, (cfg.tipSrc[1] - cy0) / ch];

    if (!ctx) {
      return {
        cutout: rawCanvas,
        glowTint: rawCanvas,
        splitATint: rawCanvas,
        splitBTint: rawCanvas,
        aspect: w / h,
        snapCropped,
        tipCropped,
        lowerLeft: cfg.lowerSlash[0],
        lowerAt088: cfg.lowerSlash[1],
        upperLeft: cfg.upperSlash[0],
        upperRight: cfg.upperSlash[1],
      };
    }

    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;

    // Sample border corners to get true background RGB (handles both pure #000 and dark charcoal #0c0c0d)
    const samplePts = [
      [2, 2],
      [w - 3, 2],
      [w - 3, Math.floor(h * 0.25)],
      [w - 3, h - 3],
      [Math.floor(w * 0.72), 2],
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const [sx, sy] of samplePts) {
      const p = (sy * w + sx) * 4;
      bgR += data[p];
      bgG += data[p + 1];
      bgB += data[p + 2];
    }
    bgR = Math.round(bgR / samplePts.length);
    bgG = Math.round(bgG / samplePts.length);
    bgB = Math.round(bgB / samplePts.length);
    const bgMax = Math.max(bgR, bgG, bgB);
    const useCharcoalMatch = Boolean(cfg.adaptiveCharcoalBg && bgMax >= 7);

    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const handZonePx = cfg.handZoneX ? Math.floor(w * cfg.handZoneX) : w + 1;

    const isBackdropPixel = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (useCharcoalMatch) {
        // Match the uniform flat charcoal backdrop while STOPPING at darker pure-black #000000 anime ink/hair!
        const dr = Math.abs(r - bgR);
        const dg = Math.abs(g - bgG);
        const db = Math.abs(b - bgB);
        const tol = bgMax >= 11 ? 6 : 4;
        if (Math.max(dr, dg, db) <= tol) {
          // Reject near-zero pure black if backdrop itself is notably brighter charcoal
          if (bgMax >= 10 && r + g + b <= 10) return false;
          return true;
        }
        return false;
      }
      const x = idx % w;
      const sum = r + g + b;
      const maxC = Math.max(r, g, b);
      if (x >= handZonePx) {
        return maxC <= 24 && sum <= 60;
      }
      // Strict pure-black outer backdrop test (preserves dark robes, Haki fists, & anime ink outlines)
      return r <= 12 && g <= 11 && b <= 14 && sum <= 28;
    };

    const enqueue = (idx: number) => {
      if (isBg[idx] === 0 && isBackdropPixel(idx)) {
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    const skipTopMin = cfg.topSeedSkip ? Math.floor(w * cfg.topSeedSkip[0]) : -1;
    const skipTopMax = cfg.topSeedSkip ? Math.floor(w * cfg.topSeedSkip[1]) : -1;
    const botMinX = Math.floor(w * cfg.bottomSeedMinX);

    for (let x = 0; x < w; x++) {
      if (x < skipTopMin || x > skipTopMax) {
        enqueue(x);
      }
      if (x > botMinX) {
        enqueue((h - 1) * w + x);
      }
    }
    for (let y = 0; y < h; y++) {
      enqueue(y * w + (w - 1));
      enqueue(y * w);
    }

    while (qHead < qTail) {
      const cur = queue[qHead++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx > 0) enqueue(cur - 1);
      if (cx < w - 1) enqueue(cur + 1);
      if (cy > 0) enqueue(cur - w);
      if (cy < h - 1) enqueue(cur + w);
    }

    // 3-ring outward-to-inward feather distance to eliminate harsh JPEG rim halos
    const bgDist = new Uint8Array(total);
    bgDist.fill(255);
    let dHead = 0;
    let dTail = 0;
    for (let i = 0; i < total; i++) {
      if (isBg[i] === 1) {
        bgDist[i] = 0;
        queue[dTail++] = i;
      }
    }
    while (dHead < dTail) {
      const cur = queue[dHead++];
      const nextD = bgDist[cur] + 1;
      if (nextD > 3) continue;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx > 0 && bgDist[cur - 1] > nextD) {
        bgDist[cur - 1] = nextD;
        queue[dTail++] = cur - 1;
      }
      if (cx < w - 1 && bgDist[cur + 1] > nextD) {
        bgDist[cur + 1] = nextD;
        queue[dTail++] = cur + 1;
      }
      if (cy > 0 && bgDist[cur - w] > nextD) {
        bgDist[cur - w] = nextD;
        queue[dTail++] = cur - w;
      }
      if (cy < h - 1 && bgDist[cur + w] > nextD) {
        bgDist[cur + w] = nextD;
        queue[dTail++] = cur + w;
      }
    }

    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const p = idx * 4;
        const d = bgDist[idx];
        if (d === 0) {
          data[p + 3] = 0;
          continue;
        }
        if (d <= 2 && !useCharcoalMatch) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const maxC = Math.max(r, g, b);
          const inHand = x >= handZonePx;
          const darkCeil = inHand ? (d === 1 ? 66 : 42) : d === 1 ? 34 : 18;
          if (maxC < darkCeil) {
            const floor = inHand ? 16 : 8;
            const t = Math.max(0, Math.min(1, (maxC - floor) / Math.max(1, darkCeil - floor)));
            data[p + 3] = Math.round(t * t * 255);
          }
        } else if (d === 1 && useCharcoalMatch) {
          // Soft 1px AA only on pixels very close to flat charcoal bg (never fade Goku's solid ink lines)
          const diff = Math.max(
            Math.abs(data[p] - bgR),
            Math.abs(data[p + 1] - bgG),
            Math.abs(data[p + 2] - bgB)
          );
          if (diff <= 9 && data[p] + data[p + 1] + data[p + 2] > 14) {
            data[p + 3] = Math.round(((diff - 4) / 6) * 255);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Optional crisp anime colored rim-light outline behind dark-haired/dark-robed silhouettes (Goku / Ichigo)
    let cutout = rawCanvas;
    if (palette.rimOutline) {
      const rimMask = this.createTintedSilhouette(rawCanvas, palette.rimOutline);
      const composed = document.createElement('canvas');
      composed.width = w;
      composed.height = h;
      const g = composed.getContext('2d');
      if (g) {
        const offsets = [
          [2.4, -1.8],
          [2.6, 0.8],
          [-1.6, -2.0],
          [0.4, -2.6],
          [2.0, 2.0],
        ];
        g.save();
        g.globalAlpha = 0.55;
        for (const [ox, oy] of offsets) {
          g.drawImage(rimMask, ox, oy);
        }
        g.restore();
        g.drawImage(rawCanvas, 0, 0);
        cutout = composed;
      }
    }

    // Diagonal bottom slice mask matching the exact lower Tulen Gojo Satoru ink-slash slope
    const cutCtx = cutout.getContext('2d');
    if (cutCtx) {
      const lowerCy = makeLowerSlashFn(cfg.lowerSlash[0], cfg.lowerSlash[1]);
      cutCtx.save();
      cutCtx.globalCompositeOperation = 'destination-in';
      cutCtx.beginPath();
      cutCtx.moveTo(0, 0);
      cutCtx.lineTo(w, 0);
      cutCtx.lineTo(w, h * lowerCy(1));
      cutCtx.lineTo(0, h * lowerCy(0));
      cutCtx.closePath();
      cutCtx.fillStyle = '#ffffff';
      cutCtx.fill();
      cutCtx.restore();
    }

    return {
      cutout,
      glowTint: this.createTintedSilhouette(cutout, palette.flashTint),
      splitATint: this.createTintedSilhouette(cutout, palette.splitA),
      splitBTint: this.createTintedSilhouette(cutout, palette.splitB),
      aspect: w / h,
      snapCropped,
      tipCropped,
      lowerLeft: cfg.lowerSlash[0],
      lowerAt088: cfg.lowerSlash[1],
      upperLeft: cfg.upperSlash[0],
      upperRight: cfg.upperSlash[1],
    };
  }

  private createTintedSilhouette(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = source.width;
    c.height = source.height;
    const g = c.getContext('2d');
    if (!g) return c;
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /**
   * Renders the full Tulen-style diagonal sumi-e ink-slash ultimate cut-in across
   * the upper viewport, themed to the active hero skin & synchronized 1:1 to `sim.hollowPurple`.
   */
  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    hp: HollowPurpleState,
    skin: CubeSkin,
    time: number,
    calloutOverride?: {
      chargeMain?: string;
      chargeSub?: string;
      main?: string;
      sub?: string;
    }
  ): void {
    const sk = skin.skills;
    if (!sk) return;

    const elapsed = hp.elapsed;
    const chargeDur = Math.max(0.01, hp.chargeDuration);
    const totalVisible = Math.min(hp.duration, 1.72);
    if (elapsed < 0 || elapsed > totalVisible) return;

    // Entry (0..0.14s): punchy cubic ease-out slide in from left edge
    const enterT = Math.min(1, elapsed / 0.14);
    const enterEase = 1 - Math.pow(1 - enterT, 3);

    // Exit (1.18..1.72s): swift diagonal dash-out & alpha fade
    const exitStart = Math.max(chargeDur + 0.72, totalVisible - 0.48);
    const exitT = elapsed > exitStart ? Math.min(1, (elapsed - exitStart) / (totalVisible - exitStart)) : 0;
    const exitEase = exitT * exitT;

    const masterAlpha = Math.min(1, enterT * 2.2) * (1 - exitEase);
    if (masterAlpha <= 0.01) return;

    const isCharge = hp.phase === 'charge';
    const chargeT = Math.min(1, elapsed / chargeDur);
    const beamElapsed = Math.max(0, elapsed - chargeDur);

    const snapT = isCharge ? 0 : Math.min(1, beamElapsed / 0.18);
    const snapPulse = isCharge ? 0 : Math.pow(1 - snapT, 2.4);

    const palette = this.getPalette(skin.id, skin);
    const sprite = this.getOrCreateSprite(skin);

    // Responsive top-of-screen framing identical to Gojo Satoru cut-in
    const isCompact = viewW < 640;
    const aspect = sprite?.aspect ?? 1.95;
    let drawH = Math.max(124, Math.min(254, viewH * (isCompact ? 0.25 : 0.345)));
    let drawW = drawH * aspect;
    const maxW = viewW * (isCompact ? 0.80 : 0.51);
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / aspect;
    }

    const topY = Math.max(isCompact ? 58 : 54, Math.min(82, viewH * 0.088));

    // Kinetic horizontal choreography matching Gojo's punchy snap feel
    const slideInX = -(1 - enterEase) * Math.min(240, drawW * 0.48);
    const recoilX = -snapPulse * 12;
    const driftX = isCharge ? chargeT * 8 : 8 + Math.min(1, beamElapsed / 1.2) * 24;
    const exitX = exitEase * -72;
    const jitterX = isCharge
      ? Math.sin(time * 95) * (1.2 + chargeT * 2.4)
      : snapPulse * (Math.sin(time * 130) * 4.5);
    const jitterY = isCharge
      ? Math.cos(time * 82) * (0.9 + chargeT * 1.6)
      : snapPulse * (Math.cos(time * 118) * 3.2);

    const originX = Math.round(slideInX + recoilX + driftX + exitX + jitterX) - 6;
    const originY = Math.round(topY + jitterY);

    // Dramatic diagonal ink slashes streaming right across the upper viewport
    const slashReach = Math.min(viewW * 0.96, drawW * (isCompact ? 1.28 : 1.64));
    const slashExtend = isCharge
      ? 0.55 + enterEase * 0.35 + chargeT * 0.1
      : 1 + Math.min(0.14, beamElapsed * 0.18);
    const activeReach = slashReach * slashExtend;

    const lowerLeft = sprite?.lowerLeft ?? 0.955;
    const lowerAt088 = sprite?.lowerAt088 ?? 0.64;
    const upperLeft = sprite?.upperLeft ?? 0.065;
    const upperRight = sprite?.upperRight ?? 0.018;
    const lowerCy = makeLowerSlashFn(lowerLeft, lowerAt088);

    const reachCx = activeReach / Math.max(1, drawW);
    const upLeftY = originY + drawH * upperLeft;
    const upRightY = originY + drawH * upperRight;
    const lowLeftY = originY + drawH * lowerCy(0);
    const lowRightY = originY + drawH * Math.max(upperRight + 0.24, lowerCy(reachCx));

    const snapAnchor = sprite?.snapCropped ?? ([0.74, 0.48] as const);
    const tipAnchor = sprite?.tipCropped ?? ([0.82, 0.45] as const);
    const snapX = originX + drawW * snapAnchor[0];
    const snapY = originY + drawH * snapAnchor[1];
    const tipX = originX + drawW * tipAnchor[0];
    const tipY = originY + drawH * tipAnchor[1];

    ctx.save();
    ctx.globalAlpha = masterAlpha;

    // 1. Translucent diagonal energy ribbon backdrop (themed per hero, feathers softly right)
    this.drawEnergyRibbonBackdrop(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      palette,
      isCharge,
      chargeT,
      snapPulse,
      time
    );

    // 2. Diagonal anime speedlines sweeping past the hero's hair & extended weapon/arm
    this.drawSpeedlines(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      palette,
      isCharge,
      snapPulse,
      time
    );

    // 3. Soft radial hero energy aura behind silhouette
    ctx.save();
    const auraX = originX + drawW * 0.34;
    const auraY = originY + drawH * 0.48;
    const auraR = drawW * 0.46;
    const auraGrad = ctx.createRadialGradient(auraX, auraY, drawH * 0.08, auraX, auraY, auraR);
    auraGrad.addColorStop(
      0,
      isCharge
        ? rgba(palette.brightRgb, 0.36 + chargeT * 0.24)
        : rgba(palette.brightRgb, 0.48 + snapPulse * 0.32)
    );
    auraGrad.addColorStop(0.55, rgba(palette.midRgb, 0.24));
    auraGrad.addColorStop(1, rgba(palette.deepRgb, 0));
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.ellipse(auraX, auraY, auraR * 1.25, drawH * 0.56, -0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Hero Cut-In Artwork + Chromatic Dual-Color Afterimages + Release Rim Flash
    if (sprite) {
      const spriteScale = 1 + (1 - enterEase) * 0.07 + snapPulse * 0.035;
      const scW = drawW * spriteScale;
      const scH = drawH * spriteScale;
      const scX = originX - (scW - drawW) * 0.14;
      const scY = originY - (scH - drawH) * 0.5;

      const splitMag = isCharge ? 3.5 + chargeT * 5.2 : snapPulse * 10.5;
      if (splitMag > 0.6) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = masterAlpha * (isCharge ? 0.22 + chargeT * 0.18 : snapPulse * 0.42);
        ctx.drawImage(sprite.splitATint, scX - splitMag, scY - splitMag * 0.25, scW, scH);
        ctx.drawImage(sprite.splitBTint, scX + splitMag, scY + splitMag * 0.25, scW, scH);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = masterAlpha * 0.97;
      ctx.drawImage(sprite.cutout, scX, scY, scW, scH);
      ctx.restore();

      if (snapPulse > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = masterAlpha * snapPulse * 0.44;
        ctx.drawImage(sprite.glowTint, scX, scY, scW, scH);
        ctx.restore();
      }
    }

    // 5. Iconic jagged pitch-black sumi-e ink-brush slash borders + floating right ink needles
    this.drawInkSlashBorders(
      ctx,
      originX,
      originY,
      drawW,
      drawH,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      lowerCy,
      palette,
      snapPulse,
      time
    );

    // 6. Signature per-hero focal energy VFX right at hand / palm / fist / blade tip
    this.drawFocalEnergy(
      ctx,
      snapX,
      snapY,
      tipX,
      tipY,
      drawH,
      activeReach,
      originX,
      palette,
      isCharge,
      chargeT,
      beamElapsed,
      snapPulse,
      time
    );

    // 7. Crackling dual-edge lightning filaments hugging the upper & lower ink slashes
    this.drawSlashLightning(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      palette,
      isCharge,
      snapPulse,
      time
    );

    // 8. Crisp Vietnamese technique callout plaque past the hero's extended hand/weapon
    if (viewW >= 540) {
      const compactLabel = viewW < 920;
      const mainText = isCharge
        ? calloutOverride?.chargeMain ?? palette.chargeMain
        : calloutOverride?.main ?? sk.orbName.toUpperCase();
      const subText = isCharge
        ? calloutOverride?.chargeSub ?? palette.chargeSub
        : calloutOverride?.sub ??
          (palette.focalStyle === 'titan_explosion'
            ? skin.variant === 'armin'
              ? `${skin.name.toUpperCase()} · ĐẠI HÌNH`
              : `${skin.name.toUpperCase()} · HÓA TITAN`
            : `${skin.name.toUpperCase()} · 60M`);

      // Auto-fit font size so long Vietnamese names (e.g. "THÁNH KIẾM EXCALIBUR") stay sleek & crisp
      const baseFontSize = compactLabel ? 18 : 24;
      const fontSize =
        mainText.length > 18
          ? Math.max(15, baseFontSize - 4)
          : mainText.length > 14
            ? Math.max(16, baseFontSize - 2)
            : baseFontSize;

      ctx.save();
      ctx.font = `italic 800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
      const measuredW = ctx.measureText(mainText).width;
      const bandW = Math.max(compactLabel ? 176 : 228, measuredW + (compactLabel ? 56 : 74));

      const rawSigilX = tipX + (compactLabel ? 22 : 34) + (isCharge ? 0 : beamElapsed * 12);
      const sigilX = Math.max(originX + drawW * 0.56, Math.min(viewW - bandW - 14, rawSigilX));
      // Keep plaque snugly centered vertically inside the upper slash corridor
      const sigilFrac = Math.max(0, Math.min(1, (sigilX - originX) / Math.max(1, activeReach)));
      const bandTopAtX = upLeftY + (upRightY - upLeftY) * sigilFrac;
      const bandBotAtX = lowLeftY + (lowRightY - lowLeftY) * sigilFrac;
      const safeMidY = Math.max(bandTopAtX + 34, Math.min(bandBotAtX - 30, tipY + 2));
      const sigilY = safeMidY;

      const sigilAlpha = isCharge ? 0.48 + chargeT * 0.52 : Math.min(1, beamElapsed * 9 + 0.74);
      ctx.globalAlpha = masterAlpha * sigilAlpha * (1 - exitEase);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      // Slanted dark ink smear parallelogram backdrop (matches Gojo screenshot 1:1)
      const bgGrad = ctx.createLinearGradient(sigilX - 18, sigilY, sigilX + bandW, sigilY);
      bgGrad.addColorStop(0, 'rgba(6, 4, 14, 0.88)');
      bgGrad.addColorStop(0.72, rgba(palette.midRgb, 0.62));
      bgGrad.addColorStop(1, rgba(palette.midRgb, 0));
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.moveTo(sigilX - 14, sigilY - 23);
      ctx.lineTo(sigilX + bandW, sigilY - 29);
      ctx.lineTo(sigilX + bandW - 18, sigilY + 21);
      ctx.lineTo(sigilX - 22, sigilY + 25);
      ctx.closePath();
      ctx.fill();

      // Subtle glowing top hairline on plaque for extra studio polish
      ctx.strokeStyle = rgba(palette.brightRgb, 0.65);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sigilX - 14, sigilY - 23);
      ctx.lineTo(sigilX + bandW * 0.78, sigilY - 27.6);
      ctx.stroke();

      // Bold italic Vietnamese headline with thick dark ink outline & vertical gradient fill
      ctx.lineWidth = compactLabel ? 4 : 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(4, 2, 10, 0.98)';
      ctx.strokeText(mainText, sigilX, sigilY - 4);

      const textGrad = ctx.createLinearGradient(0, sigilY - 18, 0, sigilY + 11);
      if (isCharge) {
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.55, palette.titleMid);
        textGrad.addColorStop(1, palette.splitB);
      } else {
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.56, palette.titleMid);
        textGrad.addColorStop(1, palette.titleBot);
      }
      ctx.fillStyle = textGrad;
      ctx.fillText(mainText, sigilX, sigilY - 4);

      // Clean monospace Vietnamese subtitle (`HERO NAME · 60M`)
      ctx.font = `800 ${compactLabel ? 9 : 10}px "JetBrains Mono", monospace`;
      ctx.lineWidth = 3;
      ctx.strokeText(subText, sigilX + 2, sigilY + 15);
      ctx.fillStyle = isCharge ? palette.titleMid : palette.subColor;
      ctx.fillText(subText, sigilX + 2, sigilY + 15);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawEnergyRibbonBackdrop(
    ctx: CanvasRenderingContext2D,
    originX: number,
    reach: number,
    upLeftY: number,
    upRightY: number,
    lowLeftY: number,
    lowRightY: number,
    palette: HeroPalette,
    isCharge: boolean,
    chargeT: number,
    snapPulse: number,
    time: number
  ): void {
    const startX = Math.min(0, originX - 20);
    const endX = originX + reach;

    ctx.save();
    const grad = ctx.createLinearGradient(
      startX,
      (upLeftY + lowLeftY) * 0.5,
      endX,
      (upRightY + lowRightY) * 0.5
    );
    grad.addColorStop(0, rgba(palette.deepRgb, isCharge ? 0.88 : 0.91));
    grad.addColorStop(0.3, rgba(palette.midRgb, isCharge ? 0.68 : 0.75));
    grad.addColorStop(
      0.6,
      rgba(palette.brightRgb, isCharge ? 0.24 + chargeT * 0.22 : 0.36 + snapPulse * 0.34)
    );
    grad.addColorStop(0.85, rgba(palette.paleRgb, 0.1));
    grad.addColorStop(1, rgba(palette.paleRgb, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, upLeftY - 4);
    ctx.lineTo(endX, upRightY - 6);
    ctx.lineTo(endX * 0.96, lowRightY + 4);
    ctx.lineTo(startX, lowLeftY + 10);
    ctx.closePath();
    ctx.fill();

    // Pulsing internal luminous shear band shooting through the hero's extended arm
    const shimmer = 0.5 + 0.5 * Math.sin(time * 28);
    const midGrad = ctx.createLinearGradient(startX, 0, endX * 0.92, 0);
    midGrad.addColorStop(0, rgba(palette.midRgb, 0));
    if (palette.focalStyle === 'prism_galaxy') {
      midGrad.addColorStop(0.28, `rgba(56, 189, 248, ${(0.22 + shimmer * 0.1 + snapPulse * 0.24).toFixed(3)})`);
      midGrad.addColorStop(0.52, `rgba(232, 121, 249, ${(0.22 + shimmer * 0.08 + snapPulse * 0.26).toFixed(3)})`);
      midGrad.addColorStop(0.76, `rgba(250, 204, 21, ${(0.18 + snapPulse * 0.26).toFixed(3)})`);
    } else {
      midGrad.addColorStop(0.32, rgba(palette.brightRgb, 0.19 + shimmer * 0.1 + snapPulse * 0.25));
      midGrad.addColorStop(0.7, rgba(palette.paleRgb, 0.16 + snapPulse * 0.3));
    }
    midGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = midGrad;
    ctx.beginPath();
    ctx.moveTo(startX, upLeftY + (lowLeftY - upLeftY) * 0.42);
    ctx.lineTo(endX, upRightY + (lowRightY - upRightY) * 0.36);
    ctx.lineTo(endX, upRightY + (lowRightY - upRightY) * 0.68);
    ctx.lineTo(startX, upLeftY + (lowLeftY - upLeftY) * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawSpeedlines(
    ctx: CanvasRenderingContext2D,
    originX: number,
    reach: number,
    upLeftY: number,
    upRightY: number,
    lowLeftY: number,
    lowRightY: number,
    palette: HeroPalette,
    isCharge: boolean,
    snapPulse: number,
    time: number
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const count = 16;
    for (let i = 0; i < count; i++) {
      const seed = (i * 0.6180339) % 1;
      const laneT = 0.06 + ((i + 0.35) / count) * 0.88;
      const speed = 1.85 + (i % 4) * 0.65;
      const phase = (time * speed + seed * 3.1) % 1;
      const segStart = Math.max(0, phase * 1.1 - 0.32);
      const segLen = 0.18 + (i % 3) * 0.14;
      const segEnd = Math.min(1.04, segStart + segLen);
      if (segEnd <= segStart) continue;

      const x0 = originX - 18 + reach * segStart;
      const x1 = originX - 18 + reach * segEnd;
      const yTop0 = upLeftY + (upRightY - upLeftY) * segStart;
      const yBot0 = lowLeftY + (lowRightY - lowLeftY) * segStart;
      const yTop1 = upLeftY + (upRightY - upLeftY) * segEnd;
      const yBot1 = lowLeftY + (lowRightY - lowLeftY) * segEnd;
      const y0 = yTop0 + (yBot0 - yTop0) * laneT;
      const y1 = yTop1 + (yBot1 - yTop1) * laneT;

      const fadeRight = Math.max(0, 1 - segStart * 0.88);
      const lineAlpha = (0.14 + (i % 3) * 0.09 + snapPulse * 0.25) * fadeRight;
      ctx.strokeStyle =
        isCharge && i % 5 === 0
          ? rgba(palette.brightRgb, lineAlpha * 1.25)
          : i % 3 === 0
            ? `rgba(255, 255, 255, ${lineAlpha.toFixed(3)})`
            : rgba(palette.paleRgb, lineAlpha);
      ctx.lineWidth = i % 4 === 0 ? 2.1 : 1.1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawInkSlashBorders(
    ctx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
    drawW: number,
    drawH: number,
    reach: number,
    upLeftY: number,
    upRightY: number,
    lowLeftY: number,
    lowRightY: number,
    lowerCy: (cx: number) => number,
    palette: HeroPalette,
    snapPulse: number,
    time: number
  ): void {
    const leftX = Math.min(-16, originX - 30);
    const wave = Math.sin(time * 24) * 1.4;

    const drawTaperedInkStroke = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      thickStart: number,
      thickMid: number,
      accentRim = true
    ) => {
      const mx = x0 + (x1 - x0) * 0.45;
      const my = y0 + (y1 - y0) * 0.45;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      if (accentRim) {
        ctx.fillStyle =
          snapPulse > 0.1 ? rgba(palette.paleRgb, 0.78) : rgba(palette.brightRgb, 0.56);
        ctx.beginPath();
        ctx.moveTo(x0 + nx * (thickStart * 0.68), y0 + ny * (thickStart * 0.68));
        ctx.lineTo(mx + nx * (thickMid * 0.76), my + ny * (thickMid * 0.76));
        ctx.lineTo(x1 + dx * 0.03, y1 + dy * 0.03);
        ctx.lineTo(mx - nx * (thickMid * 0.76), my - ny * (thickMid * 0.76));
        ctx.lineTo(x0 - nx * (thickStart * 0.68), y0 - ny * (thickStart * 0.68));
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#05020b';
      ctx.beginPath();
      ctx.moveTo(x0 + nx * (thickStart * 0.5), y0 + ny * (thickStart * 0.5));
      ctx.lineTo(mx + nx * (thickMid * 0.56), my + ny * (thickMid * 0.56));
      ctx.lineTo(x1, y1);
      ctx.lineTo(mx - nx * (thickMid * 0.46), my - ny * (thickMid * 0.46));
      ctx.lineTo(x0 - nx * (thickStart * 0.5), y0 - ny * (thickStart * 0.5));
      ctx.closePath();
      ctx.fill();
    };

    ctx.save();

    // --- UPPER INK SLASH (skims cleanly above hero's hair/crown/hat, tapering into needles) ---
    drawTaperedInkStroke(
      leftX,
      upLeftY + wave * 0.4,
      originX + reach * 0.84,
      upRightY - 2 + wave * 0.3,
      Math.max(7, drawH * 0.042),
      Math.max(5.5, drawH * 0.032)
    );
    drawTaperedInkStroke(
      originX + drawW * 0.44,
      upLeftY + drawH * 0.032,
      originX + reach * 0.76,
      upRightY + drawH * 0.028,
      2.5,
      3.8,
      false
    );
    drawTaperedInkStroke(
      leftX,
      upLeftY - drawH * 0.052,
      originX + drawW * 0.58,
      upLeftY - drawH * 0.08,
      3.1,
      2.4,
      false
    );

    // --- LOWER INK SLASH (locks identically onto the cutout diagonal seam right under extended sleeve/hand!) ---
    const lowStartCx = (leftX - originX) / Math.max(1, drawW);
    const lowEndCx = Math.max(1.06, (reach * 0.78) / Math.max(1, drawW));
    const lowStrokeY0 = originY + drawH * lowerCy(lowStartCx);
    const lowStrokeY1 = originY + drawH * Math.max(0.22, lowerCy(lowEndCx)) - wave * 0.35;
    const lowStrokeX1 = originX + drawW * lowEndCx;
    drawTaperedInkStroke(
      leftX,
      lowStrokeY0,
      lowStrokeX1,
      lowStrokeY1,
      Math.max(13, drawH * 0.072),
      Math.max(8.5, drawH * 0.046)
    );
    // Crisp glowing inner tear line hugging the bottom cutout edge
    const innerEndCx = Math.min(lowEndCx, 0.98);
    ctx.strokeStyle = rgba(palette.paleRgb, 0.62 + snapPulse * 0.35);
    ctx.lineWidth = 1.6 + snapPulse * 1.4;
    ctx.beginPath();
    ctx.moveTo(leftX, lowStrokeY0 - drawH * 0.02);
    ctx.lineTo(originX + drawW * innerEndCx, originY + drawH * (lowerCy(innerEndCx) - 0.015));
    ctx.stroke();

    // Parallel secondary jagged lower scratch slightly below main torso cut
    drawTaperedInkStroke(
      leftX,
      lowStrokeY0 + drawH * 0.072,
      originX + drawW * 0.76,
      originY + drawH * (lowerCy(0.76) + 0.095),
      5.5,
      3.5,
      true
    );

    // --- FLOATING DISCONNECTED BLACK SUMI-E INK NEEDLES ahead right (signature look of Gojo screenshot!) ---
    const drift = (time * 18) % 16;
    const needles: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [0.64, 0.04, 0.24, -6, 4.4],
      [0.72, 0.26, 0.2, -9, 4.8],
      [0.78, 0.48, 0.22, -12, 3.6],
      [0.7, 0.76, 0.18, -11, 4.2],
      [0.84, 0.14, 0.15, -4, 2.8],
      [0.86, 0.64, 0.14, -8, 2.6],
    ];
    for (let i = 0; i < needles.length; i++) {
      const [sf, yb, lf, slope, thick] = needles[i];
      const wobble = (i % 2 === 0 ? 1 : -1) * drift * 0.45;
      const nx0 = originX + reach * sf + wobble;
      const nx1 = nx0 + reach * lf;
      const yTop = upLeftY + (upRightY - upLeftY) * sf;
      const yBot = lowLeftY + (lowRightY - lowLeftY) * sf;
      const ny0 = yTop + (yBot - yTop) * yb;
      drawTaperedInkStroke(nx0, ny0, nx1, ny0 + slope, thick * 0.4, thick, i % 2 === 0);
    }

    ctx.restore();
  }

  private drawFocalEnergy(
    ctx: CanvasRenderingContext2D,
    snapX: number,
    snapY: number,
    tipX: number,
    tipY: number,
    drawH: number,
    reach: number,
    originX: number,
    palette: HeroPalette,
    isCharge: boolean,
    chargeT: number,
    beamElapsed: number,
    snapPulse: number,
    time: number
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (isCharge) {
      // Twin swirling themed energy orbs converging cleanly into hand / weapon tip
      const orbitR = (1 - chargeT * chargeT) * (drawH * 0.19);
      const ang = time * 17 + chargeT * Math.PI * 3.5;
      const orbR = drawH * (0.042 + chargeT * 0.032);

      const drawOrb = (ox: number, oy: number, color: string) => {
        const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, orbR * 2.4);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.32, color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, orbR * 2.4, 0, Math.PI * 2);
        ctx.fill();
      };
      drawOrb(snapX + Math.cos(ang) * orbitR, snapY + Math.sin(ang) * orbitR * 0.72, palette.splitA);
      drawOrb(snapX - Math.cos(ang) * orbitR, snapY - Math.sin(ang) * orbitR * 0.72, palette.splitB);

      if (chargeT > 0.3) {
        const pt = (chargeT - 0.3) / 0.7;
        const pr = drawH * (0.05 + pt * 0.13);
        const pg = ctx.createRadialGradient(snapX, snapY, 1, snapX, snapY, pr);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.38, rgba(palette.brightRgb, 0.92));
        pg.addColorStop(1, rgba(palette.midRgb, 0));
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(snapX, snapY, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const sustain = Math.max(0.28, 1 - beamElapsed * 0.52);
    const streamEnd = originX + reach * 1.06;

    // Sustained luminous forward energy stream off fingertips / blade / fist (skip for Eren's vertical Titan blast)
    if (palette.focalStyle !== 'titan_explosion') {
      const streamGrad = ctx.createLinearGradient(tipX - 10, tipY, streamEnd, tipY - 12);
      streamGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.62 * sustain + snapPulse * 0.38).toFixed(3)})`);
      streamGrad.addColorStop(0.24, rgba(palette.brightRgb, 0.48 * sustain + snapPulse * 0.35));
      streamGrad.addColorStop(0.66, rgba(palette.midRgb, 0.2 * sustain));
      streamGrad.addColorStop(1, rgba(palette.midRgb, 0));

      ctx.fillStyle = streamGrad;
      const isStraightBeamHero =
        palette.focalStyle === 'final_flash' ||
        palette.focalStyle === 'excalibur' ||
        palette.focalStyle === 'orbital_ion' ||
        palette.focalStyle === 'prism_galaxy';
      const spreadH = drawH * (isStraightBeamHero ? 0.095 + snapPulse * 0.16 : 0.075 + snapPulse * 0.17);
      ctx.beginPath();
      if (isStraightBeamHero) {
        // Parallel crisp high-intensity beam jet off Vegeta / Excalibur / Ion / Prism King!
        ctx.moveTo(tipX - 6, tipY - spreadH * 0.42);
        ctx.lineTo(streamEnd, tipY - spreadH * 0.52);
        ctx.lineTo(streamEnd, tipY + spreadH * 0.52);
        ctx.lineTo(tipX - 6, tipY + spreadH * 0.42);
      } else {
        ctx.moveTo(tipX - 8, tipY - 3);
        ctx.lineTo(streamEnd, tipY - 14 - spreadH);
        ctx.lineTo(streamEnd, tipY - 14 + spreadH);
        ctx.lineTo(tipX - 8, tipY + 3);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Signature per-hero micro-emblem right at tipX, tipY
    if (palette.focalStyle === 'rasenshuriken' || palette.focalStyle === 'shadow_shuriken') {
      // Spinning miniature glowing 4-blade chakra shuriken
      ctx.save();
      ctx.translate(tipX + 4, tipY);
      ctx.rotate(time * 24);
      const bladeLen = drawH * (0.16 + snapPulse * 0.08);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.fillStyle = rgba(palette.paleRgb, 0.72 * sustain);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(bladeLen * 0.55, -bladeLen * 0.28, bladeLen, 0);
        ctx.quadraticCurveTo(bladeLen * 0.55, bladeLen * 0.14, 0, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (palette.focalStyle === 'spirit_bomb') {
      // Luminous concentric cyan Genki sphere rings
      const orbR = drawH * (0.11 + Math.sin(time * 32) * 0.012);
      ctx.strokeStyle = rgba(palette.paleRgb, 0.85 * sustain);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(tipX + 6, tipY, orbR, 0, Math.PI * 2);
      ctx.stroke();
    } else if (palette.focalStyle === 'haki_punch') {
      // Black-crimson Conqueror's Haki lightning forks bursting off Luffy's fist
      ctx.strokeStyle = rgba(palette.brightRgb, 0.9 * sustain);
      ctx.lineWidth = 2.6;
      const tick = Math.floor(time * 26);
      for (let k = 0; k < 5; k++) {
        const a = -0.9 + k * 0.45 + Math.sin(tick + k * 3.1) * 0.14;
        const len = drawH * (0.18 + (k % 2) * 0.1);
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX + Math.cos(a) * len * 0.52, tipY + Math.sin(a) * len * 0.52 + (k % 2 === 0 ? -7 : 7));
        ctx.lineTo(tipX + Math.cos(a) * len, tipY + Math.sin(a) * len);
        ctx.stroke();
      }
    } else if (palette.focalStyle === 'orbital_ion') {
      // Precision glowing cyan crosshair lock ring
      const rr = drawH * (0.12 + snapPulse * 0.08);
      ctx.strokeStyle = rgba(palette.paleRgb, 0.82 * sustain);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(tipX, tipY, rr, 0, Math.PI * 2);
      ctx.stroke();
    } else if (palette.focalStyle === 'diamond_quake') {
      // Faceted diamond rhombus burst
      const dr = drawH * (0.14 + snapPulse * 0.1);
      ctx.strokeStyle = rgba(palette.paleRgb, 0.9 * sustain);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY - dr);
      ctx.lineTo(tipX + dr * 0.9, tipY);
      ctx.lineTo(tipX, tipY + dr);
      ctx.lineTo(tipX - dr * 0.9, tipY);
      ctx.closePath();
      ctx.stroke();
    } else if (palette.focalStyle === 'titan_explosion') {
      // Iconic vertical golden-amber Attack on Titan transformation lightning pillar crashing through bitten hand!
      const boltTick = Math.floor(time * 28);
      const boltH = drawH * 0.72;
      const colW = drawH * (0.06 + snapPulse * 0.08);
      const vGrad = ctx.createLinearGradient(snapX - colW, 0, snapX + colW, 0);
      vGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      vGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.55 * sustain + snapPulse * 0.35).toFixed(3)})`);
      vGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(snapX - colW, snapY - boltH, colW * 2, boltH * 1.9);

      for (let b = 0; b < 2; b++) {
        ctx.strokeStyle = b === 0 ? `rgba(255, 255, 255, ${(0.95 * sustain + snapPulse * 0.25).toFixed(3)})` : `rgba(250, 204, 21, ${(0.88 * sustain).toFixed(3)})`;
        ctx.lineWidth = b === 0 ? 3.2 + snapPulse * 2.4 : 2.2;
        ctx.beginPath();
        ctx.moveTo(snapX + (b - 0.5) * 10, snapY - boltH);
        for (let s = 1; s <= 7; s++) {
          const u = s / 8;
          const jx = Math.sin(boltTick * 11.3 + s * 5.2 + b * 4.1) * (9 + snapPulse * 9);
          ctx.lineTo(snapX + jx, snapY - boltH + boltH * 1.9 * u);
        }
        ctx.lineTo(snapX - (b - 0.5) * 10, snapY + boltH * 0.9);
        ctx.stroke();
      }

      // Tight hand-bite spark cross & emerald Coordinate ring
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.82 * sustain).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(snapX, snapY, drawH * (0.12 + snapPulse * 0.14), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Core incandescent glow right at the hand / weapon focal tip
    const focusX = palette.focalStyle === 'titan_explosion' ? snapX : tipX;
    const focusY = palette.focalStyle === 'titan_explosion' ? snapY : tipY;
    const coreR = drawH * (0.115 + snapPulse * 0.22);
    const cg = ctx.createRadialGradient(focusX, focusY, 2, focusX, focusY, coreR);
    cg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    cg.addColorStop(0.32, rgba(palette.paleRgb, 0.8));
    cg.addColorStop(0.66, rgba(palette.brightRgb, 0.36));
    cg.addColorStop(1, rgba(palette.deepRgb, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(focusX, focusY, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding elliptical shockwave ring + crisp 4-point anime launch star flare (0..0.38s)
    if (beamElapsed < 0.38) {
      const rt = beamElapsed / 0.38;
      const rAlpha = (1 - rt) * 0.94;
      const isVerticalHero = palette.focalStyle === 'titan_explosion';
      ctx.strokeStyle = rgba(palette.paleRgb, rAlpha);
      ctx.lineWidth = (1 - rt) * 4 + 1;
      ctx.beginPath();
      ctx.ellipse(
        focusX + (isVerticalHero ? 0 : rt * 26),
        focusY - (isVerticalHero ? rt * 10 : rt * 4),
        isVerticalHero ? 16 + rt * drawH * 0.36 : 8 + rt * drawH * 0.19,
        isVerticalHero ? 12 + rt * drawH * 0.26 : 16 + rt * drawH * 0.42,
        isVerticalHero ? 0 : -0.12,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      const fw = drawH * (0.5 * (1 - rt) + 0.08);
      const fh = drawH * (isVerticalHero ? 0.68 * (1 - rt) + 0.14 : 0.3 * (1 - rt) + 0.04);
      ctx.fillStyle = `rgba(255, 255, 255, ${(rAlpha * 0.96).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(focusX - fw * (isVerticalHero ? 0.55 : 0.65), focusY);
      ctx.lineTo(focusX - 3, focusY - 3);
      ctx.lineTo(focusX, focusY - fh);
      ctx.lineTo(focusX + 3, focusY - 3);
      ctx.lineTo(focusX + fw * (isVerticalHero ? 0.55 : 1.48), focusY - (isVerticalHero ? 0 : 4));
      ctx.lineTo(focusX + 3, focusY + 3);
      ctx.lineTo(focusX, focusY + fh);
      ctx.lineTo(focusX - 3, focusY + 3);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSlashLightning(
    ctx: CanvasRenderingContext2D,
    originX: number,
    reach: number,
    upLeftY: number,
    upRightY: number,
    lowLeftY: number,
    lowRightY: number,
    palette: HeroPalette,
    isCharge: boolean,
    snapPulse: number,
    time: number
  ): void {
    const tick = Math.floor(time * 24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let edge = 0; edge < 2; edge++) {
      const isTop = edge === 0;
      const startFrac = isTop ? 0.14 : 0.08;
      const endFrac = isTop ? 0.85 : 0.78;
      const steps = 10;

      ctx.strokeStyle =
        isCharge && isTop
          ? palette.splitA
          : isCharge
            ? palette.splitB
            : snapPulse > 0.15
              ? 'rgba(255, 255, 255, 0.92)'
              : rgba(palette.paleRgb, 0.72);
      ctx.lineWidth = 1.3 + snapPulse * 1.6;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const frac = startFrac + (endFrac - startFrac) * u;
        const x = originX + reach * frac;
        const baseY = isTop
          ? upLeftY + (upRightY - upLeftY) * frac
          : lowLeftY + (lowRightY - lowLeftY) * frac;
        const jitter =
          i === 0 || i === steps
            ? 0
            : Math.sin(tick * 12.7 + i * 4.3 + edge * 9.1) * (5.5 + snapPulse * 8);
        if (i === 0) ctx.moveTo(x, baseY + jitter);
        else ctx.lineTo(x, baseY + jitter);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}
