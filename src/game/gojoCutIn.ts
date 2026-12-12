import type { HollowPurpleState } from './types';

const GOJO_CUTIN_SRC = `${import.meta.env.BASE_URL}src/assets/images/gojo_hollow_purple_cutin_1796689469014.jpg`;

// Normalized crop window on the 1376x768 source artwork (removes empty top & right black margins)
const CROP_X = 0.0;
const CROP_Y = 0.10;
const CROP_W = 0.84;
const CROP_H = 0.76;

function toCropped(nx: number, ny: number): readonly [number, number] {
  return [(nx - CROP_X) / CROP_W, (ny - CROP_Y) / CROP_H];
}

// Anatomical anchors mapped into cropped [0..1] sprite coordinates
const SNAP_ANCHOR = toCropped(0.732, 0.408); // Palm / snapping finger center
const TIP_ANCHOR = toCropped(0.793, 0.376); // Extended index/middle fingertip

// Lower diagonal slash line in cropped [0..1] space (slices Gojo's torso cleanly under his sleeve & kisses wrist/palm)
const LOWER_SLASH_Y_LEFT = 0.947;
const LOWER_SLASH_Y_AT_PALM = 0.595; // at cropped x = 0.88 (just beneath illuminated palm)
function lowerSlashCy(cx: number): number {
  return LOWER_SLASH_Y_LEFT + (LOWER_SLASH_Y_AT_PALM - LOWER_SLASH_Y_LEFT) * (cx / 0.88);
}

// Upper diagonal slash line in cropped [0..1] space (skims cleanly ABOVE Gojo's spiky hair tips)
const UPPER_SLASH_Y_LEFT = (0.155 - CROP_Y) / CROP_H; // ~0.072 at left edge
const UPPER_SLASH_Y_RIGHT = (0.115 - CROP_Y) / CROP_H; // ~0.020 far right

interface GojoSpriteCache {
  cutout: HTMLCanvasElement;
  glowTint: HTMLCanvasElement;
  cyanTint: HTMLCanvasElement;
  redTint: HTMLCanvasElement;
  aspect: number;
}

/**
 * Self-contained Arena of Valor (Tulen Gojo Satoru) ultimate cut-in renderer.
 * Preloads the artwork once, removes the pure-black outer backdrop via an edge-seeded
 * BFS flood-fill (preserving Gojo's dark indigo coat interior & black anime linework),
 * and draws dynamic sumi-e ink slashes, speedlines, Six Eyes glint, and fingertip sparks.
 */
export class GojoCutInEffect {
  private cache: GojoSpriteCache | null = null;
  private loadingStarted = false;

  public preload(): void {
    if (this.loadingStarted) return;
    if (typeof Image === 'undefined' || typeof document === 'undefined') return;
    this.loadingStarted = true;

    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      const runBuild = () => {
        try {
          this.cache = this.buildCutoutCache(img);
        } catch {
          // Fallback: procedural ink slashes & energy still render cleanly
          this.cache = null;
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
      this.cache = null;
    };
    img.src = GOJO_CUTIN_SRC;
  }

  private buildCutoutCache(img: HTMLImageElement): GojoSpriteCache {
    const srcX = Math.round(img.naturalWidth * CROP_X);
    const srcY = Math.round(img.naturalHeight * CROP_Y);
    const srcW = Math.max(1, Math.round(img.naturalWidth * CROP_W));
    const srcH = Math.max(1, Math.round(img.naturalHeight * CROP_H));

    // Cap offscreen processing resolution for crisp HUD cut-in quality & fast one-time BFS
    const maxW = 480;
    const scale = srcW > maxW ? maxW / srcW : 1;
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const cutout = document.createElement('canvas');
    cutout.width = w;
    cutout.height = h;
    const ctx = cutout.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        cutout,
        glowTint: cutout,
        cyanTint: cutout,
        redTint: cutout,
        aspect: w / h,
      };
    }

    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;

    // 4-connected edge BFS to knock out ONLY the exterior pure-black backdrop
    // (preserves solid dark-indigo uniform folds & crisp black anime ink lines inside Gojo)
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const handZoneX = Math.floor(w * 0.66); // Bright outstretched pale hand (no dark coat here)
    const isPureBlackBg = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = Math.max(r, g, b);
      const x = idx % w;
      if (x >= handZoneX) {
        // Slightly broader cutoff around the glowing pale hand to eliminate JPEG dark outer halo
        return maxC <= 28 && r + g + b <= 74;
      }
      // Strict outer-black test over hair/face/coat: purple rim & indigo folds always carry noticeable blue/red
      return r <= 14 && g <= 12 && b <= 16 && r + g + b <= 32;
    };

    const enqueue = (idx: number) => {
      if (isBg[idx] === 0 && isPureBlackBg(idx)) {
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    // Seed top border, right border, left border above lower shoulder, and bottom border to the right of his coat
    for (let x = 0; x < w; x++) {
      enqueue(x); // top row
      if (x > Math.floor(w * 0.4)) {
        enqueue((h - 1) * w + x); // bottom row strictly right of torso/jacket
      }
    }
    for (let y = 0; y < h; y++) {
      enqueue(y * w + (w - 1)); // right edge
      enqueue(y * w); // left edge (pure black margin exists outside left coat rim)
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

    // 3-ring outward-to-inward distance field so dark JPEG halo rims feather smoothly around hair & fingers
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

    // Apply alpha: transparent outside, soft anti-aliased feather on immediate dark halo rings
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

        if (d <= 3) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const maxC = Math.max(r, g, b);
          const inHand = x >= handZoneX;
          const darkCeiling = inHand ? (d === 1 ? 82 : d === 2 ? 56 : 38) : d === 1 ? 48 : d === 2 ? 28 : 0;
          if (darkCeiling > 0 && maxC < darkCeiling) {
            const floor = inHand ? 20 : 10;
            const t = Math.max(0, Math.min(1, (maxC - floor) / Math.max(1, darkCeiling - floor)));
            data[p + 3] = Math.round(t * t * 255);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Diagonal bottom slice mask matching the exact lower Tulen Gojo Satoru ink-slash slope
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * lowerSlashCy(1));
    ctx.lineTo(0, h * lowerSlashCy(0));
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Soft lavender-white edge boost on the glowing outer sleeve/hand silhouette for crisp flash frames
    const glowTint = this.createTintedSilhouette(cutout, '#f5d0fe');
    const cyanTint = this.createTintedSilhouette(cutout, '#38bdf8');
    const redTint = this.createTintedSilhouette(cutout, '#ff2e63');

    return {
      cutout,
      glowTint,
      cyanTint,
      redTint,
      aspect: w / h,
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
   * Renders the dramatic top-of-screen Tulen Gojo Satoru Hollow Purple cut-in.
   * Synchronized 1:1 to `sim.hollowPurple` phases:
   *   - charge (0..0.36s): snaps in from left, Blue/Red chromatic jitter, swirling fingertip orbs, Six Eyes flare
   *   - beam (0.36..1.48s): finger-snap burst, recoil flash, black sumi-e ink tears whipping right, kanji sigil
   *   - exit (1.16..1.68s): swift diagonal slash wipe & fade out before the sphere completes its implosion
   */
  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    hp: HollowPurpleState,
    time: number
  ): void {
    const elapsed = hp.elapsed;
    const chargeDur = Math.max(0.01, hp.chargeDuration);
    const totalVisible = Math.min(hp.duration, 1.72);
    if (elapsed < 0 || elapsed > totalVisible) return;

    // Entry (0..0.14s): punchy cubic ease-out slide in from left edge
    const enterT = Math.min(1, elapsed / 0.14);
    const enterEase = 1 - Math.pow(1 - enterT, 3);

    // Exit (1.18..1.72s): crisp horizontal-diagonal dash-out & alpha fade
    const exitStart = Math.max(chargeDur + 0.72, totalVisible - 0.48);
    const exitT = elapsed > exitStart ? Math.min(1, (elapsed - exitStart) / (totalVisible - exitStart)) : 0;
    const exitEase = exitT * exitT;

    const masterAlpha = Math.min(1, enterT * 2.2) * (1 - exitEase);
    if (masterAlpha <= 0.01) return;

    const isCharge = hp.phase === 'charge';
    const chargeT = Math.min(1, elapsed / chargeDur);
    const beamElapsed = Math.max(0, elapsed - chargeDur);

    // Launch recoil snap pulse right when Gojo flicks Hollow Purple (beamElapsed = 0..0.18s)
    const snapT = isCharge ? 0 : Math.min(1, beamElapsed / 0.18);
    const snapPulse = isCharge ? 0 : Math.pow(1 - snapT, 2.4);

    // Responsive top-of-screen framing (clears top HUD bar and stays strictly in the upper sky)
    const isCompact = viewW < 640;
    const aspect = this.cache?.aspect ?? 1.98;
    let drawH = Math.max(122, Math.min(252, viewH * (isCompact ? 0.25 : 0.345)));
    let drawW = drawH * aspect;
    const maxW = viewW * (isCompact ? 0.84 : 0.56);
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / aspect;
    }

    // Anchored flush to left viewport edge just below top HUD controls
    const topY = Math.max(isCompact ? 58 : 54, Math.min(82, viewH * 0.088));

    // Kinetic horizontal slide: slams in from left, tiny recoil kick on snap, slow heroic drift right, then zips out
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

    // Reach of the dramatic diagonal ink slashes & speedlines streaming right across the upper sky
    const slashReach = Math.min(viewW * 0.96, drawW * (isCompact ? 1.24 : 1.56));
    const slashExtend = isCharge
      ? 0.55 + enterEase * 0.35 + chargeT * 0.1
      : 1 + Math.min(0.14, beamElapsed * 0.18);
    const activeReach = slashReach * slashExtend;

    const reachCx = activeReach / Math.max(1, drawW);
    const upLeftY = originY + drawH * UPPER_SLASH_Y_LEFT;
    const upRightY = originY + drawH * UPPER_SLASH_Y_RIGHT;
    const lowLeftY = originY + drawH * lowerSlashCy(0);
    const lowRightY = originY + drawH * Math.max(UPPER_SLASH_Y_RIGHT + 0.24, lowerSlashCy(reachCx));

    // Exact screen coordinates for Gojo's snapping fingertips (eye stays untouched crisp Six Eyes!)
    const snapX = originX + drawW * SNAP_ANCHOR[0];
    const snapY = originY + drawH * SNAP_ANCHOR[1];
    const tipX = originX + drawW * TIP_ANCHOR[0];
    const tipY = originY + drawH * TIP_ANCHOR[1];

    ctx.save();
    ctx.globalAlpha = masterAlpha;

    // 1. Translucent diagonal void-purple energy ribbon behind Gojo (feathers cleanly to the right)
    this.drawEnergyRibbonBackdrop(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      isCharge,
      chargeT,
      snapPulse,
      time
    );

    // 2. Diagonal anime speedlines / white-violet motion rays sweeping past Gojo's hair & arm
    this.drawSpeedlines(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      isCharge,
      snapPulse,
      time
    );

    // 3. Soft purple cursed-energy aura behind Gojo's silhouette
    ctx.save();
    const auraX = originX + drawW * 0.34;
    const auraY = originY + drawH * 0.47;
    const auraR = drawW * 0.44;
    const auraGrad = ctx.createRadialGradient(auraX, auraY, drawH * 0.08, auraX, auraY, auraR);
    auraGrad.addColorStop(
      0,
      isCharge
        ? `rgba(147, 51, 234, ${(0.42 + chargeT * 0.25).toFixed(3)})`
        : `rgba(168, 85, 247, ${(0.52 + snapPulse * 0.35).toFixed(3)})`
    );
    auraGrad.addColorStop(0.55, 'rgba(88, 28, 135, 0.24)');
    auraGrad.addColorStop(1, 'rgba(59, 7, 100, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.ellipse(auraX, auraY, auraR * 1.25, drawH * 0.56, -0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Gojo Satoru Cut-In Artwork + Chromatic Blue/Red Afterimages + Snap Rim Flash
    if (this.cache) {
      const spriteScale = 1 + (1 - enterEase) * 0.07 + snapPulse * 0.035;
      const scW = drawW * spriteScale;
      const scH = drawH * spriteScale;
      const scX = originX - (scW - drawW) * 0.15;
      const scY = originY - (scH - drawH) * 0.5;

      // Chromatic Blue (Thương) & Red (Hách) split ghost during charge & initial snap
      const splitMag = isCharge ? 3.5 + chargeT * 5.5 : snapPulse * 11;
      if (splitMag > 0.6) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = masterAlpha * (isCharge ? 0.22 + chargeT * 0.2 : snapPulse * 0.42);
        ctx.drawImage(this.cache.cyanTint, scX - splitMag, scY - splitMag * 0.25, scW, scH);
        ctx.drawImage(this.cache.redTint, scX + splitMag, scY + splitMag * 0.25, scW, scH);
        ctx.restore();
      }

      // Main crisp opaque anime silhouette
      ctx.save();
      ctx.globalAlpha = masterAlpha * 0.96;
      ctx.drawImage(this.cache.cutout, scX, scY, scW, scH);
      ctx.restore();

      // Brief luminous lavender-white silhouette flash on the finger-snap frame
      if (snapPulse > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = masterAlpha * snapPulse * 0.48;
        ctx.drawImage(this.cache.glowTint, scX, scY, scW, scH);
        ctx.restore();
      }
    }

    // 5. Iconic jagged pitch-black sumi-e ink-brush slash borders (signature of Tulen Gojo Satoru ulti!)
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
      snapPulse,
      time
    );

    // 6. Fingertip Energy VFX: swirling Blue & Red during charge -> Hollow Purple snap eruption on launch!
    // (Note: Gojo's eye stays completely un-flared so his crisp anime Six Eyes / Lục Nhãn shows cleanly.)
    this.drawFingertipEnergy(
      ctx,
      snapX,
      snapY,
      tipX,
      tipY,
      drawH,
      activeReach,
      originX,
      isCharge,
      chargeT,
      beamElapsed,
      snapPulse,
      time
    );

    // 7. Crackling violet lightning filaments along the upper & lower ink tears
    this.drawSlashLightning(
      ctx,
      originX,
      activeReach,
      upLeftY,
      upRightY,
      lowLeftY,
      lowRightY,
      isCharge,
      snapPulse,
      time
    );

    // 8. Crisp Vietnamese technique callout past Gojo's extended fingers (no Chinese/Kanji characters)
    if (viewW >= 620) {
      const compactLabel = viewW < 900;
      const sigilX = Math.min(
        viewW - (compactLabel ? 168 : 228),
        tipX + (compactLabel ? 26 : 42) + (isCharge ? 0 : beamElapsed * 14)
      );
      const sigilY = tipY + 4;
      const sigilAlpha = isCharge ? 0.45 + chargeT * 0.55 : Math.min(1, beamElapsed * 9 + 0.72);
      ctx.save();
      ctx.globalAlpha = masterAlpha * sigilAlpha * (1 - exitEase);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const mainText = isCharge ? 'THƯƠNG · HÁCH' : 'HƯ THỨC TỬ';
      const subText = isCharge ? 'ĐANG HỢP NHẤT' : 'GOJO SATORU · 60M';
      const bandW = compactLabel ? 176 : 232;

      // Slanted dark ink smear backdrop behind Vietnamese title for crisp contrast
      const bgGrad = ctx.createLinearGradient(sigilX - 18, sigilY, sigilX + bandW, sigilY);
      bgGrad.addColorStop(0, 'rgba(10, 3, 24, 0.84)');
      bgGrad.addColorStop(0.72, 'rgba(59, 7, 100, 0.56)');
      bgGrad.addColorStop(1, 'rgba(59, 7, 100, 0)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.moveTo(sigilX - 14, sigilY - 22);
      ctx.lineTo(sigilX + bandW, sigilY - 28);
      ctx.lineTo(sigilX + bandW - 18, sigilY + 20);
      ctx.lineTo(sigilX - 22, sigilY + 24);
      ctx.closePath();
      ctx.fill();

      // Main Vietnamese headline with luminous violet-white gradient fill
      ctx.font = `italic 800 ${compactLabel ? 19 : 25}px "Bricolage Grotesque", sans-serif`;
      ctx.lineWidth = compactLabel ? 4 : 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(5, 2, 14, 0.98)';
      ctx.strokeText(mainText, sigilX, sigilY - 4);

      const textGrad = ctx.createLinearGradient(0, sigilY - 18, 0, sigilY + 10);
      if (isCharge) {
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.55, '#bae6fd');
        textGrad.addColorStop(1, '#fda4af');
      } else {
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.55, '#f5d0fe');
        textGrad.addColorStop(1, '#c084fc');
      }
      ctx.fillStyle = textGrad;
      ctx.fillText(mainText, sigilX, sigilY - 4);

      // Subtle Vietnamese mono sub-label
      ctx.font = `800 ${compactLabel ? 9 : 10}px "JetBrains Mono", monospace`;
      ctx.lineWidth = 3;
      ctx.strokeText(subText, sigilX + 2, sigilY + 15);
      ctx.fillStyle = isCharge ? '#d8b4fe' : '#e879f9';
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
    isCharge: boolean,
    chargeT: number,
    snapPulse: number,
    time: number
  ): void {
    const startX = Math.min(0, originX - 20);
    const endX = originX + reach;

    ctx.save();
    const grad = ctx.createLinearGradient(startX, (upLeftY + lowLeftY) * 0.5, endX, (upRightY + lowRightY) * 0.5);
    grad.addColorStop(0, isCharge ? 'rgba(20, 6, 44, 0.86)' : 'rgba(26, 6, 56, 0.88)');
    grad.addColorStop(0.28, isCharge ? 'rgba(62, 16, 118, 0.66)' : 'rgba(88, 28, 135, 0.72)');
    grad.addColorStop(
      0.58,
      isCharge
        ? `rgba(126, 34, 206, ${(0.24 + chargeT * 0.22).toFixed(3)})`
        : `rgba(168, 85, 247, ${(0.36 + snapPulse * 0.34).toFixed(3)})`
    );
    grad.addColorStop(0.84, 'rgba(192, 132, 252, 0.09)');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, upLeftY - 4);
    ctx.lineTo(endX, upRightY - 6);
    ctx.lineTo(endX * 0.96, lowRightY + 4);
    ctx.lineTo(startX, lowLeftY + 10);
    ctx.closePath();
    ctx.fill();

    // Subtle pulsing internal magenta-violet shear band shooting through Gojo's extended sleeve
    const shimmer = 0.5 + 0.5 * Math.sin(time * 28);
    const midGrad = ctx.createLinearGradient(startX, 0, endX * 0.92, 0);
    midGrad.addColorStop(0, 'rgba(147, 51, 234, 0.0)');
    midGrad.addColorStop(0.32, `rgba(217, 70, 239, ${(0.18 + shimmer * 0.1 + snapPulse * 0.26).toFixed(3)})`);
    midGrad.addColorStop(0.7, `rgba(245, 208, 254, ${(0.16 + snapPulse * 0.32).toFixed(3)})`);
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
      const speed = 1.8 + (i % 4) * 0.65;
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
          ? `rgba(56, 189, 248, ${lineAlpha.toFixed(3)})`
          : isCharge && i % 5 === 2
            ? `rgba(255, 77, 109, ${lineAlpha.toFixed(3)})`
            : i % 3 === 0
              ? `rgba(255, 255, 255, ${lineAlpha.toFixed(3)})`
              : `rgba(216, 180, 254, ${lineAlpha.toFixed(3)})`;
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
      violetRim = true
    ) => {
      const mx = x0 + (x1 - x0) * 0.45;
      const my = y0 + (y1 - y0) * 0.45;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      // Subtle glowing violet edge bleed just behind the pure-black sumi-e stroke
      if (violetRim) {
        ctx.fillStyle = snapPulse > 0.1 ? 'rgba(232, 121, 249, 0.72)' : 'rgba(139, 92, 246, 0.5)';
        ctx.beginPath();
        ctx.moveTo(x0 + nx * (thickStart * 0.68), y0 + ny * (thickStart * 0.68));
        ctx.lineTo(mx + nx * (thickMid * 0.76), my + ny * (thickMid * 0.76));
        ctx.lineTo(x1 + dx * 0.03, y1 + dy * 0.03);
        ctx.lineTo(mx - nx * (thickMid * 0.76), my - ny * (thickMid * 0.76));
        ctx.lineTo(x0 - nx * (thickStart * 0.68), y0 - ny * (thickStart * 0.68));
        ctx.closePath();
        ctx.fill();
      }

      // Razor-sharp pitch-black manga ink needle
      ctx.fillStyle = '#05020d';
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

    // --- UPPER INK SLASH (above Gojo's spiky hair, shooting straight right into sharp splinters) ---
    drawTaperedInkStroke(
      leftX,
      upLeftY + wave * 0.4,
      originX + reach * 0.82,
      upRightY - 2 + wave * 0.3,
      Math.max(7, drawH * 0.042),
      Math.max(5.5, drawH * 0.032)
    );
    // Secondary razor splinter cleanly to the right of Gojo's spiky hair (never crosses his bangs)
    drawTaperedInkStroke(
      originX + drawW * 0.34,
      upLeftY + drawH * 0.036,
      originX + reach * 0.74,
      upRightY + drawH * 0.032,
      2.5,
      3.8,
      false
    );
    drawTaperedInkStroke(
      leftX,
      upLeftY - drawH * 0.055,
      originX + drawW * 0.58,
      upLeftY - drawH * 0.085,
      3.2,
      2.4,
      false
    );

    // --- LOWER INK SLASH (locks identically onto the cutout diagonal seam right under his extended sleeve & palm!) ---
    const lowStartCx = (leftX - originX) / Math.max(1, drawW);
    const lowEndCx = Math.max(1.06, (reach * 0.76) / Math.max(1, drawW));
    const lowStrokeY0 = originY + drawH * lowerSlashCy(lowStartCx);
    const lowStrokeY1 = originY + drawH * lowerSlashCy(lowEndCx) - wave * 0.35;
    const lowStrokeX1 = originX + drawW * lowEndCx;
    drawTaperedInkStroke(
      leftX,
      lowStrokeY0,
      lowStrokeX1,
      lowStrokeY1,
      Math.max(13, drawH * 0.072),
      Math.max(8.5, drawH * 0.046)
    );
    // Crisp glowing lavender-white inner tear line hugging the bottom sleeve cut
    ctx.strokeStyle = `rgba(240, 171, 252, ${(0.58 + snapPulse * 0.38).toFixed(3)})`;
    ctx.lineWidth = 1.6 + snapPulse * 1.4;
    ctx.beginPath();
    ctx.moveTo(leftX, lowStrokeY0 - drawH * 0.022);
    ctx.lineTo(originX + drawW * Math.min(lowEndCx, 0.96), originY + drawH * (lowerSlashCy(Math.min(lowEndCx, 0.96)) - 0.015));
    ctx.stroke();

    // Parallel secondary jagged lower scratch slightly below main torso cut
    drawTaperedInkStroke(
      leftX,
      lowStrokeY0 + drawH * 0.072,
      originX + drawW * 0.72,
      originY + drawH * (lowerSlashCy(0.72) + 0.095),
      5.5,
      3.5,
      true
    );

    // --- FLOATING DISCONNECTED BLACK INK NEEDLES ahead of Gojo's snapping fingers (signature look of reference image!) ---
    const drift = (time * 18) % 16;
    const needles: ReadonlyArray<readonly [number, number, number, number, number]> = [
      // [startFracReach, yBlend(0=up,1=low), lenFracReach, slopePx, thickness]
      [0.64, 0.04, 0.24, -6, 4.4],
      [0.72, 0.28, 0.19, -9, 4.8],
      [0.77, 0.48, 0.22, -12, 3.6],
      [0.69, 0.78, 0.18, -11, 4.2],
      [0.83, 0.14, 0.15, -4, 2.8],
      [0.86, 0.64, 0.14, -8, 2.6],
    ];
    for (let i = 0; i < needles.length; i++) {
      const [sf, yb, lf, slope, thick] = needles[i];
      const wobble = ((i % 2 === 0 ? 1 : -1) * drift) * 0.45;
      const nx0 = originX + reach * sf + wobble;
      const nx1 = nx0 + reach * lf;
      const yTop = upLeftY + (upRightY - upLeftY) * sf;
      const yBot = lowLeftY + (lowRightY - lowLeftY) * sf;
      const ny0 = yTop + (yBot - yTop) * yb;
      drawTaperedInkStroke(nx0, ny0, nx1, ny0 + slope, thick * 0.4, thick, i % 2 === 0);
    }

    ctx.restore();
  }

  private drawFingertipEnergy(
    ctx: CanvasRenderingContext2D,
    snapX: number,
    snapY: number,
    tipX: number,
    tipY: number,
    drawH: number,
    reach: number,
    originX: number,
    isCharge: boolean,
    chargeT: number,
    beamElapsed: number,
    snapPulse: number,
    time: number
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (isCharge) {
      // Mini swirling BLUE (蒼) & RED (赫) orbs converging straight into Gojo's poised fingers!
      const orbitR = (1 - chargeT * chargeT) * (drawH * 0.19);
      const ang = time * 17 + chargeT * Math.PI * 3.5;
      const orbR = drawH * (0.042 + chargeT * 0.032);

      const bx = snapX + Math.cos(ang) * orbitR;
      const by = snapY + Math.sin(ang) * orbitR * 0.72;
      const bg = ctx.createRadialGradient(bx, by, 1, bx, by, orbR * 2.4);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.32, '#38bdf8');
      bg.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, orbR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      const rx = snapX - Math.cos(ang) * orbitR;
      const ry = snapY - Math.sin(ang) * orbitR * 0.72;
      const rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, orbR * 2.4);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.32, '#ff4d6d');
      rg.addColorStop(1, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(rx, ry, orbR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Nascent violet spark fusing right at the fingertips before release
      if (chargeT > 0.35) {
        const pt = (chargeT - 0.35) / 0.65;
        const pr = drawH * (0.05 + pt * 0.12);
        const pg = ctx.createRadialGradient(snapX, snapY, 1, snapX, snapY, pr);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.4, '#e879f9');
        pg.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(snapX, snapY, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Sustained luminous Hollow Purple aura streaming forward off Gojo's flicked fingers
      const sustain = Math.max(0.25, 1 - beamElapsed * 0.55);
      const streamEnd = originX + reach * 1.06;
      const streamGrad = ctx.createLinearGradient(tipX - 10, tipY, streamEnd, tipY - 14);
      streamGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.58 * sustain + snapPulse * 0.4).toFixed(3)})`);
      streamGrad.addColorStop(0.25, `rgba(232, 121, 249, ${(0.45 * sustain + snapPulse * 0.35).toFixed(3)})`);
      streamGrad.addColorStop(0.65, `rgba(147, 51, 234, ${(0.18 * sustain).toFixed(3)})`);
      streamGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');

      ctx.fillStyle = streamGrad;
      const spreadH = drawH * (0.08 + snapPulse * 0.18);
      ctx.beginPath();
      ctx.moveTo(tipX - 8, tipY - 3);
      ctx.lineTo(streamEnd, tipY - 14 - spreadH);
      ctx.lineTo(streamEnd, tipY - 14 + spreadH);
      ctx.lineTo(tipX - 8, tipY + 3);
      ctx.closePath();
      ctx.fill();

      // Core glow at snapping fingertips
      const coreR = drawH * (0.11 + snapPulse * 0.22);
      const cg = ctx.createRadialGradient(tipX, tipY, 2, tipX, tipY, coreR);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      cg.addColorStop(0.3, 'rgba(240, 171, 252, 0.78)');
      cg.addColorStop(0.65, 'rgba(147, 51, 234, 0.34)');
      cg.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(tipX, tipY, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Expanding elliptical snap shockwave ring (0..0.38s after release)
      if (beamElapsed < 0.38) {
        const rt = beamElapsed / 0.38;
        const rAlpha = (1 - rt) * 0.92;
        ctx.strokeStyle = `rgba(245, 208, 254, ${rAlpha.toFixed(3)})`;
        ctx.lineWidth = (1 - rt) * 4 + 1;
        ctx.beginPath();
        ctx.ellipse(
          tipX + rt * 26,
          tipY - rt * 5,
          8 + rt * drawH * 0.19,
          16 + rt * drawH * 0.42,
          -0.12,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Crisp 4-point launch star flare on the exact finger-flick!
        const fw = drawH * (0.48 * (1 - rt) + 0.08);
        const fh = drawH * (0.3 * (1 - rt) + 0.04);
        ctx.fillStyle = `rgba(255, 255, 255, ${(rAlpha * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(tipX - fw * 0.65, tipY);
        ctx.lineTo(tipX - 3, tipY - 3);
        ctx.lineTo(tipX, tipY - fh);
        ctx.lineTo(tipX + 3, tipY - 3);
        ctx.lineTo(tipX + fw * 1.45, tipY - 5);
        ctx.lineTo(tipX + 3, tipY + 3);
        ctx.lineTo(tipX, tipY + fh);
        ctx.lineTo(tipX - 3, tipY + 3);
        ctx.closePath();
        ctx.fill();
      }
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
    isCharge: boolean,
    snapPulse: number,
    time: number
  ): void {
    // Deterministic high-frequency flicker so arcs crackle smoothly without ugly random blobs
    const tick = Math.floor(time * 24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let edge = 0; edge < 2; edge++) {
      const isTop = edge === 0;
      const startFrac = isTop ? 0.14 : 0.08;
      const endFrac = isTop ? 0.84 : 0.78;
      const steps = 10;

      ctx.strokeStyle =
        isCharge && isTop
          ? 'rgba(125, 211, 252, 0.75)'
          : isCharge
            ? 'rgba(251, 113, 133, 0.75)'
            : snapPulse > 0.15
              ? 'rgba(255, 255, 255, 0.9)'
              : 'rgba(216, 180, 254, 0.68)';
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
