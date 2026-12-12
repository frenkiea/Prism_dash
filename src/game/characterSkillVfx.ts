import {
  drawArminColossalStomp,
  drawErenOdmSlash,
  drawErenTitanExplosion,
  drawErenWarHammerSpikes,
  drawFoundingPureTitanStampede,
} from './erenVfx';
import { getHollowPurpleSphere, getKamehamehaCapsule } from './physics';
import type {
  CubeSkin,
  HollowPurpleState,
  KamehamehaState,
  Obstacle,
  UltVfxStyle,
} from './types';

export interface ThemedUltWakePath {
  startX: number;
  endX: number;
  expectedEndX: number;
  startTopY: number;
  endTopY: number;
  coolAge: number;
  active: boolean;
  style: UltVfxStyle;
  color: string;
  outer: string;
  core: string;
}

function getBeamFade(beam: KamehamehaState): { fadeScale: number; alpha: number; fadeT: number } {
  if (beam.elapsed <= beam.activeDuration) {
    return { fadeScale: 1, alpha: 1, fadeT: 0 };
  }
  const fadeT = Math.min(
    1,
    (beam.elapsed - beam.activeDuration) / Math.max(0.01, beam.duration - beam.activeDuration)
  );
  return {
    fadeScale: Math.max(0.06, (1 - fadeT) * (1 - fadeT)),
    alpha: Math.max(0, 1 - fadeT),
    fadeT,
  };
}

/**
 * Draws canon-accurate [F] (3-bullet, 20m capsule) signature visuals matching exact 1:1 hitbox bounds.
 * Returns true if a custom visual was rendered; returns false to fall back to the default Kamehameha beam.
 */
export function drawCustomBeamSkill(
  ctx: CanvasRenderingContext2D,
  beam: KamehamehaState,
  cameraX: number,
  time: number,
  skin: CubeSkin,
  isGiantTitanActive = false
): boolean {
  const style = skin.skills?.beamStyle ?? 'beam';
  if (style === 'beam') return false;

  const cap = getKamehamehaCapsule(beam);
  const startX = cap.startX - cameraX;
  const endX = cap.endX - cameraX;
  const centerY = -cap.centerY;
  const originY = -(beam.y >= 0 ? Math.max(beam.y, 38) : beam.y);
  const { fadeScale, alpha, fadeT } = getBeamFade(beam);
  const halfH = cap.halfH * fadeScale;
  const len = Math.max(cap.halfH, endX - startX);
  const midArcX = Math.max(startX, endX - halfH);
  const sk = skin.skills!;

  ctx.save();
  ctx.globalAlpha = alpha;

  switch (style) {
    case 'ki_blast_volley':
      drawKiBlastVolley(ctx, startX, endX, originY, centerY, halfH, len, time, sk.beamColor, sk.beamOuter, sk.beamGlowRgba, fadeScale, false);
      break;
    case 'plasma_bolts':
      drawKiBlastVolley(ctx, startX, endX, originY, centerY, halfH, len, time, sk.beamColor, sk.beamOuter, sk.beamGlowRgba, fadeScale, true);
      break;
    case 'fireball_volley':
      drawFireballVolley(ctx, startX, endX, centerY, halfH, len, time, fadeScale);
      break;
    case 'rubber_punch':
      drawLuffyRubberPunch(ctx, startX, endX, originY, centerY, halfH, midArcX, time, fadeT, fadeScale, skin);
      break;
    case 'brawler_flurry':
      drawBrawlerPunchFlurry(ctx, startX, endX, centerY, halfH, len, time, fadeScale);
      break;
    case 'rasengan_stream':
      drawRasenganStream(ctx, startX, endX, centerY, halfH, midArcX, len, time, fadeScale);
      break;
    case 'crescent_slash':
      drawCrescentSlash(ctx, startX, endX, centerY, halfH, midArcX, len, time, fadeScale, skin.variant === 'ichigo', sk.beamColor, sk.beamOuter, sk.beamGlowRgba);
      break;
    case 'pickaxe_spin':
      drawSpinningPickaxeWave(ctx, startX, endX, centerY, halfH, midArcX, len, time, fadeScale);
      break;
    case 'shuriken_volley':
      drawShurikenVolley(ctx, startX, endX, centerY, halfH, len, time, fadeScale);
      break;
    case 'red_reversal':
      drawGojoRedReversal(ctx, startX, endX, originY, centerY, halfH, midArcX, len, time, fadeScale);
      break;
    case 'prism_beam':
      drawPrismRainbowBeam(ctx, startX, endX, originY, centerY, halfH, midArcX, len, time, fadeScale);
      break;
    case 'odm_slash':
      if (beam.titanSkillMode === 'colossal_stomp') {
        drawArminColossalStomp(ctx, beam, startX, endX, centerY, halfH, time, fadeScale);
      } else if (beam.titanSkillMode === 'warhammer_spikes') {
        drawErenWarHammerSpikes(ctx, beam, startX, endX, centerY, halfH, time, fadeScale);
      } else if (beam.titanSkillMode === 'founding_stampede') {
        drawFoundingPureTitanStampede(ctx, beam, startX, endX, centerY, halfH, time, fadeScale);
      } else {
        drawErenOdmSlash(ctx, beam, startX, endX, originY, centerY, halfH, time, fadeScale, skin, isGiantTitanActive);
      }
      break;
    default:
      ctx.restore();
      return false;
  }

  ctx.restore();
  return true;
}

/**
 * Draws Vegeta's rapid-fire Ki Blast Attack (Liên Hoàn Ki Blast) or Cyber Agent's Railgun Plasma Bolts.
 */
function drawKiBlastVolley(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  originY: number,
  centerY: number,
  halfH: number,
  len: number,
  time: number,
  color: string,
  outer: string,
  glowRgba: string,
  fadeScale: number,
  isRailgun: boolean
): void {
  // Subtle plasma corridor haze so player can always read the exact 20m hitbox width
  const laneGrad = ctx.createLinearGradient(startX, centerY, endX, centerY);
  laneGrad.addColorStop(0, `rgba(${glowRgba}, 0.28)`);
  laneGrad.addColorStop(0.75, `rgba(${glowRgba}, 0.14)`);
  laneGrad.addColorStop(1, `rgba(${glowRgba}, 0)`);
  ctx.fillStyle = laneGrad;
  ctx.beginPath();
  ctx.moveTo(startX, centerY - halfH * 0.88);
  ctx.lineTo(Math.max(startX, endX - halfH * 0.7), centerY - halfH * 0.88);
  ctx.arc(Math.max(startX, endX - halfH * 0.7), centerY, halfH * 0.88, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(startX, centerY + halfH * 0.88);
  ctx.closePath();
  ctx.fill();

  // Rapid palm muzzle flash starbursts alternating at Vegeta's hands
  const flashR = (38 + Math.sin(time * 75) * 14) * fadeScale;
  const fg = ctx.createRadialGradient(startX + 4, originY, 3, startX + 4, originY, flashR * 1.4);
  fg.addColorStop(0, '#ffffff');
  fg.addColorStop(0.45, color);
  fg.addColorStop(1, `rgba(${glowRgba}, 0)`);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(startX + 4, originY, flashR * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Streaming barrage of 11 staggered Ki blast orbs / plasma bolts across exact [startX, endX]
  const count = 11;
  const laneOffsets = [-0.54, 0.42, -0.14, 0.56, -0.44, 0.16, -0.6, 0.34, 0.0, -0.32, 0.5];
  for (let i = 0; i < count; i++) {
    const speed = isRailgun ? 6.4 : 5.2 + (i % 3) * 0.65;
    const p = (time * speed + i / count) % 1;
    const r = (isRailgun ? 13 : 17 + (i % 3) * 5.5) * fadeScale;
    const bx = startX + r + p * Math.max(8, len - r * 2);
    const by =
      centerY +
      laneOffsets[i % laneOffsets.length] * halfH * (0.28 + Math.min(1, p * 2.2) * 0.72) +
      Math.sin(p * 12 + i * 2.1) * (isRailgun ? 2 : 5) * fadeScale;

    // Blazing teardrop plasma tail streaking backward
    const tailLen = Math.min(bx - startX, (isRailgun ? 96 : 74) * fadeScale);
    if (tailLen > 4) {
      const tg = ctx.createLinearGradient(bx - tailLen, by, bx, by);
      tg.addColorStop(0, `rgba(${glowRgba}, 0)`);
      tg.addColorStop(0.55, `rgba(${glowRgba}, 0.58)`);
      tg.addColorStop(1, '#ffffff');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(bx - tailLen, by);
      ctx.lineTo(bx, by - r * (isRailgun ? 0.55 : 0.78));
      ctx.lineTo(bx, by + r * (isRailgun ? 0.55 : 0.78));
      ctx.closePath();
      ctx.fill();
    }

    if (isRailgun) {
      // Sleek hexagonal cyber railgun bolt
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(bx + r * 1.45, by);
      ctx.lineTo(bx + r * 0.35, by - r * 0.62);
      ctx.lineTo(bx - r * 1.1, by - r * 0.42);
      ctx.lineTo(bx - r * 1.1, by + r * 0.42);
      ctx.lineTo(bx + r * 0.35, by + r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - r * 0.65, by - r * 0.24, r * 1.65, r * 0.48);
    } else {
      // Iconic Dragon Ball golden-yellow Ki Blast sphere with bright corona
      const og = ctx.createRadialGradient(bx, by, r * 0.12, bx, by, r * 1.65);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.38, color);
      og.addColorStop(0.7, outer);
      og.addColorStop(1, `rgba(${glowRgba}, 0)`);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(bx, by, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(bx + r * 0.14, by, r * 0.62, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pop mini impact burst ring right as each blast reaches the 20m nosecone
    if (p > 0.84) {
      const popT = (p - 0.84) / 0.16;
      ctx.strokeStyle = popT < 0.5 ? '#ffffff' : color;
      ctx.lineWidth = (1 - popT) * 3.5 + 1;
      ctx.beginPath();
      ctx.arc(Math.min(endX - 8, bx), by, r * (0.9 + popT * 1.8), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Forward barrage leading explosion flashes & crisp speed streaks
  const leadX = Math.max(startX + 16, endX - halfH * 0.48);
  const boomR = halfH * (0.76 + Math.sin(time * 48) * 0.12);
  const bg = ctx.createRadialGradient(leadX, centerY, 4, leadX, centerY, boomR);
  bg.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  bg.addColorStop(0.5, `rgba(${glowRgba}, 0.34)`);
  bg.addColorStop(1, `rgba(${glowRgba}, 0)`);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(leadX, centerY, boomR, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal kinetic streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  for (let s = 0; s < 6; s++) {
    const sp = (time * 11 + s * 0.19) % 1;
    const sx = startX + sp * Math.max(10, len - 54);
    const sy = centerY + ((s - 2.5) / 2.5) * halfH * 0.72;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.min(endX - 6, sx + 44 + (s % 2) * 26), sy);
    ctx.stroke();
  }
}

/** Classic bouncing arcade Fireball stream for Thợ Sửa Ống. */
function drawFireballVolley(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  const count = 8;
  for (let i = 0; i < count; i++) {
    const p = (time * 4.4 + i / count) % 1;
    const r = (18 + (i % 2) * 5) * fadeScale;
    const bx = startX + r + p * Math.max(8, len - r * 2);
    const bounce = Math.abs(Math.sin(p * Math.PI * 3.5 + i * 0.9));
    const laneShift = (i % 2 === 0 ? 1 : -1) * halfH * 0.25;
    const by = centerY + halfH * 0.45 - bounce * halfH * 0.9 + laneShift * 0.4;

    // Fiery trail
    const tail = Math.min(bx - startX, 58 * fadeScale);
    const tg = ctx.createLinearGradient(bx - tail, by, bx, by);
    tg.addColorStop(0, 'rgba(239, 68, 68, 0)');
    tg.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
    tg.addColorStop(1, '#fef08a');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(bx - tail * 0.4, by + 3, r * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Spinning pixel-styled fireball
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(time * 18 + i);
    const fg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.35, '#fef08a');
    fg.addColorStop(0.68, '#f97316');
    fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Flame petals
    ctx.fillStyle = '#ef4444';
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.35);
      ctx.lineTo(r * 1.15, 0);
      ctx.lineTo(r * 0.4, r * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws Luffy's iconic stretched rubber arm punch (Gomu Gomu no Jet Pistol) shooting straight forward!
 */
function drawLuffyRubberPunch(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  originY: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  time: number,
  fadeT: number,
  fadeScale: number,
  skin: CubeSkin
): void {
  // Snap rubber arm back smoothly during fade-out like elastic recoil!
  const recoil = 1 - Math.pow(fadeT, 1.45) * 0.88;
  const fistR = Math.max(22, halfH * 0.78);
  const reachEndX = startX + Math.max(fistR * 1.4, (endX - startX) * recoil);
  const fistCX = Math.min(midArcX + halfH * 0.16, reachEndX - fistR * 0.85);
  const armThick = Math.max(11, halfH * 0.31);
  const armY = centerY;

  // Soft Gear 2 crimson-pink steam & shockwave slipstream filling exact capsule bounds
  const wakeGrad = ctx.createLinearGradient(startX, armY - halfH, startX, armY + halfH);
  wakeGrad.addColorStop(0, 'rgba(251, 113, 133, 0)');
  wakeGrad.addColorStop(0.28, 'rgba(251, 113, 133, 0.22)');
  wakeGrad.addColorStop(0.5, 'rgba(255, 228, 230, 0.36)');
  wakeGrad.addColorStop(0.72, 'rgba(251, 113, 133, 0.22)');
  wakeGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = wakeGrad;
  ctx.fillRect(startX, armY - halfH * 0.95, Math.max(12, reachEndX - startX), halfH * 1.9);

  // Fast Gear 2 crimson & white air-slice speed lines along the punch corridor
  for (let i = 0; i < 9; i++) {
    const sp = (time * 14 + i * 0.21) % 1;
    const lx = startX + sp * Math.max(16, fistCX - startX);
    const ly = armY + ((i - 4) / 4) * halfH * 0.85;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.82)' : 'rgba(251, 113, 133, 0.75)';
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(Math.min(reachEndX, lx + 48 + (i % 3) * 24), ly);
    ctx.stroke();
  }

  // Stretched elastic rubber arm shaft (peach skin with warm Gear 2 pink tint & bold dark cartoon outline)
  const segs = 18;
  const armLen = Math.max(10, fistCX - startX);
  const topPts: Array<[number, number]> = [];
  const botPts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = startX + armLen * t;
    // Slight elastic whip vibration in the middle of the stretched rubber arm
    const vib = Math.sin(t * Math.PI) * Math.sin(t * 14 - time * 46) * 4.5 * fadeScale;
    const yMid = originY + (armY - originY) * Math.min(1, t * 2.4) + vib;
    // Taper slightly thinner mid-stretch, flare thicker into the oversized fist!
    const pinch = 1 - Math.sin(t * Math.PI) * 0.24 + Math.pow(t, 3) * 0.28;
    const h = armThick * pinch;
    topPts.push([x, yMid - h]);
    botPts.push([x, yMid + h]);
  }

  const armGrad = ctx.createLinearGradient(0, armY - armThick * 1.4, 0, armY + armThick * 1.4);
  armGrad.addColorStop(0, '#ffd8be');
  armGrad.addColorStop(0.45, skin.palette.skin);
  armGrad.addColorStop(0.82, '#e89578');
  armGrad.addColorStop(1, skin.palette.skinShade);

  ctx.fillStyle = armGrad;
  ctx.beginPath();
  ctx.moveTo(topPts[0][0], topPts[0][1]);
  for (let i = 1; i <= segs; i++) ctx.lineTo(topPts[i][0], topPts[i][1]);
  for (let i = segs; i >= 0; i--) ctx.lineTo(botPts[i][0], botPts[i][1]);
  ctx.closePath();
  ctx.fill();

  // Crisp glossy specular streak running along the top of the rubber arm
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(2, armThick * 0.2);
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const x = topPts[i][0];
    const y = topPts[i][1] + armThick * 0.34;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Dark anime ink outline on rubber arm
  ctx.strokeStyle = '#1f0d0a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(topPts[0][0], topPts[0][1]);
  for (let i = 1; i <= segs; i++) ctx.lineTo(topPts[i][0], topPts[i][1]);
  ctx.moveTo(botPts[0][0], botPts[0][1]);
  for (let i = 1; i <= segs; i++) ctx.lineTo(botPts[i][0], botPts[i][1]);
  ctx.stroke();

  // Red sleeve cuff & billowing Gear 2 steam puffs at shoulder origin
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#1f0d0a';
  ctx.lineWidth = 2.5;
  ctx.fillRect(startX - 6, originY - armThick * 1.18, 16, armThick * 2.36);
  ctx.strokeRect(startX - 6, originY - armThick * 1.18, 16, armThick * 2.36);

  for (let c = 0; c < 4; c++) {
    const sp = (time * 4 + c * 0.25) % 1;
    const sx = startX + 8 - sp * 22 + Math.sin(c * 4) * 8;
    const sy = originY + (c - 1.5) * 14 - sp * 16;
    ctx.fillStyle = `rgba(255, 241, 242, ${(1 - sp) * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, (8 + sp * 12) * fadeScale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Concentric white Mach sonic-boom rings sliding backward along the stretched arm
  for (let r = 0; r < 3; r++) {
    const rp = (time * 6.5 + r / 3) % 1;
    const rx = fistCX - fistR * 0.55 - rp * Math.max(12, armLen * 0.62);
    const ry = fistR * (0.85 + rp * 0.42);
    ctx.strokeStyle = r === 0 ? '#ffffff' : 'rgba(255, 228, 230, 0.85)';
    ctx.lineWidth = (1 - rp * 0.5) * 3.2;
    ctx.beginPath();
    ctx.ellipse(rx, armY, 8 + rp * 6, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ghost Jet Pistol afterimage fist slightly behind main fist
  ctx.save();
  ctx.globalAlpha *= 0.28;
  drawCartoonFist(ctx, fistCX - 28 * fadeScale, armY, fistR * 0.94, false, false, 0);
  ctx.restore();

  // Main oversized sculpted cartoon Luffy rubber fist!
  drawCartoonFist(ctx, fistCX, armY, fistR, false, true, 0);

  // Blazing white-pink Mach impact crescent right across the front knuckles
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5 * fadeScale;
  ctx.beginPath();
  ctx.arc(fistCX + fistR * 0.14, armY, fistR * 1.06, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
  ctx.lineWidth = 2.6 * fadeScale;
  ctx.beginPath();
  ctx.arc(fistCX + fistR * 0.24, armY, fistR * 1.18, -Math.PI * 0.36, Math.PI * 0.36);
  ctx.stroke();
}

/**
 * Reusable crisp sculpted cartoon/anime clenched fist (supports normal skin, Gear 2 glossy steam,
 * Busoshoku Haki metallic obsidian-black w/ crimson Gear 4 flames, and red arcade boxing glove!).
 */
function drawCartoonFist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  isHaki: boolean,
  gear2Tint: boolean,
  hakiRatio: number,
  isBoxingGlove = false
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer impact aura glow for Haki or Gear 2
  if (isHaki && hakiRatio > 0.15) {
    const aura = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.38);
    aura.addColorStop(0, `rgba(220, 38, 38, ${(0.52 * hakiRatio).toFixed(3)})`);
    aura.addColorStop(0.65, `rgba(127, 29, 29, ${(0.28 * hakiRatio).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.fill();
  } else if (gear2Tint) {
    const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.28);
    aura.addColorStop(0, 'rgba(251, 113, 133, 0.42)');
    aura.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Base gradient (Skin -> Busoshoku Haki metallic black-violet -> Red Boxing Glove)
  const mainGrad = ctx.createRadialGradient(-r * 0.18, -r * 0.34, r * 0.1, 0, 0, r * 1.15);
  if (isBoxingGlove) {
    mainGrad.addColorStop(0, '#ff8a8a');
    mainGrad.addColorStop(0.32, '#ef4444');
    mainGrad.addColorStop(0.75, '#b91c1c');
    mainGrad.addColorStop(1, '#450a0a');
  } else if (isHaki && hakiRatio >= 0.5) {
    mainGrad.addColorStop(0, '#5b4b7a'); // glossy Busoshoku steel-violet shine
    mainGrad.addColorStop(0.24, '#241738');
    mainGrad.addColorStop(0.58, '#0d0914');
    mainGrad.addColorStop(0.88, '#1e0812'); // crimson Haki rim undertone
    mainGrad.addColorStop(1, '#450a18');
  } else {
    mainGrad.addColorStop(0, '#ffe0c8');
    mainGrad.addColorStop(0.48, gear2Tint ? '#f9b79c' : '#f7c59f');
    mainGrad.addColorStop(0.84, '#d98967');
    mainGrad.addColorStop(1, '#9c5a3e');
  }

  const outlineColor = isHaki && hakiRatio >= 0.5 ? '#ff1e42' : '#1a0c08';
  const outlineW = Math.max(2.6, r * (isHaki ? 0.055 : 0.075));

  // Main clenched palm & back-of-hand silhouette
  ctx.fillStyle = mainGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.88, -r * 0.56);
  ctx.quadraticCurveTo(-r * 0.25, -r * 0.96, r * 0.45, -r * 0.86);
  ctx.quadraticCurveTo(r * 0.96, -r * 0.72, r * 0.96, -r * 0.2);
  ctx.lineTo(r * 0.96, r * 0.28);
  ctx.quadraticCurveTo(r * 0.92, r * 0.82, r * 0.36, r * 0.86);
  ctx.quadraticCurveTo(-r * 0.35, r * 0.92, -r * 0.88, r * 0.56);
  ctx.closePath();
  ctx.fill();

  // Inner black ink silhouette + bright crimson Haki edge rim
  if (isHaki && hakiRatio >= 0.5) {
    ctx.strokeStyle = '#ff2e54';
    ctx.lineWidth = outlineW * 1.45;
    ctx.stroke();
    ctx.strokeStyle = '#050208';
    ctx.lineWidth = outlineW * 0.7;
    ctx.stroke();
  } else {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineW;
    ctx.stroke();
  }

  // Gear 4 fiery crimson flame pattern hugging the back wrist of the Haki fist
  if (isHaki && hakiRatio > 0.2) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, hakiRatio);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.54);
    ctx.quadraticCurveTo(-r * 0.48, -r * 0.42, -r * 0.36, -r * 0.26);
    ctx.quadraticCurveTo(-r * 0.62, -r * 0.16, -r * 0.26, 0);
    ctx.quadraticCurveTo(-r * 0.6, r * 0.18, -r * 0.34, r * 0.3);
    ctx.quadraticCurveTo(-r * 0.52, r * 0.46, -r * 0.9, r * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = Math.max(1.5, r * 0.02);
    ctx.stroke();
    ctx.restore();
  }

  // 4 sculpted clenched finger knuckles across the striking right front face!
  if (!isBoxingGlove) {
    const knuckleYs = [-0.54, -0.18, 0.18, 0.52];
    const knuckleRx = r * 0.32;
    const knuckleRy = r * 0.19;
    for (let i = 0; i < 4; i++) {
      const ky = knuckleYs[i] * r;
      const kx = r * (i === 1 || i === 2 ? 0.72 : 0.64);
      ctx.fillStyle =
        isHaki && hakiRatio >= 0.5
          ? i % 2 === 0
            ? '#1c122b'
            : '#140c21'
          : gear2Tint
            ? '#f8b99e'
            : '#f7c59f';
      ctx.beginPath();
      ctx.ellipse(kx, ky, knuckleRx, knuckleRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHaki && hakiRatio >= 0.5 ? '#ef4444' : '#2a120a';
      ctx.lineWidth = Math.max(1.6, r * 0.032);
      ctx.stroke();

      // Glossy metallic Haki or skin knuckle highlight crescent
      ctx.fillStyle =
        isHaki && hakiRatio >= 0.5
          ? 'rgba(248, 250, 252, 0.68)'
          : 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(kx + knuckleRx * 0.14, ky - knuckleRy * 0.34, knuckleRx * 0.52, knuckleRy * 0.26, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Folded armored thumb tucked across the lower palm
    ctx.fillStyle = isHaki && hakiRatio >= 0.5 ? '#201533' : '#f2b892';
    ctx.beginPath();
    ctx.ellipse(r * 0.08, r * 0.54, r * 0.46, r * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isHaki && hakiRatio >= 0.5 ? '#ff2e54' : '#2a120a';
    ctx.lineWidth = Math.max(1.8, r * 0.036);
    ctx.stroke();
  } else {
    // Classic arcade boxing glove thumb & white specular sheen
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(r * 0.12, r * 0.56, r * 0.46, r * 0.28, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a0808';
    ctx.lineWidth = outlineW * 0.85;
    ctx.stroke();

    // Wrist tape wrap
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-r * 0.96, -r * 0.56, r * 0.26, r * 1.12);
    ctx.strokeRect(-r * 0.96, -r * 0.56, r * 0.26, r * 1.12);
  }

  // Broad upper metallic/glossy specular shine band
  ctx.fillStyle =
    isHaki && hakiRatio >= 0.5
      ? 'rgba(233, 213, 255, 0.42)'
      : 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.08, -r * 0.46, r * 0.42, r * 0.17, -0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Fast flurry of red-gloved street brawler punches for Võ Sĩ Phố. */
function drawBrawlerPunchFlurry(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  const count = 6;
  const lanes = [-0.48, 0.44, -0.12, 0.52, -0.36, 0.16];
  for (let i = 0; i < count; i++) {
    const p = (time * 6.8 + i / count) % 1;
    const r = (22 + (i % 2) * 5) * fadeScale;
    const px = startX + r + p * Math.max(12, len - r * 2);
    const py = centerY + lanes[i] * halfH * 0.8;

    // Fiery punch shock-streak
    const tail = Math.min(px - startX, 90 * fadeScale);
    const tg = ctx.createLinearGradient(px - tail, py, px, py);
    tg.addColorStop(0, 'rgba(239, 68, 68, 0)');
    tg.addColorStop(0.6, 'rgba(250, 204, 21, 0.55)');
    tg.addColorStop(1, '#ffffff');
    ctx.fillStyle = tg;
    ctx.fillRect(px - tail, py - r * 0.4, tail, r * 0.8);

    ctx.save();
    ctx.globalAlpha *= 0.45 + p * 0.55;
    drawCartoonFist(ctx, px, py, r, false, false, 0, true);
    ctx.restore();
  }
}

/** Naruto's spinning Oodama Rasengan surging forward down a spiral turquoise wind tunnel! */
function drawRasenganStream(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  // Swirling wind-tunnel corridor behind the Rasengan
  const wg = ctx.createLinearGradient(startX, centerY, endX, centerY);
  wg.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  wg.addColorStop(0.7, 'rgba(34, 211, 238, 0.44)');
  wg.addColorStop(1, 'rgba(224, 242, 254, 0.65)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(startX, centerY - halfH * 0.55);
  ctx.lineTo(midArcX, centerY - halfH * 0.96);
  ctx.arc(midArcX, centerY, halfH * 0.96, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(startX, centerY + halfH * 0.55);
  ctx.closePath();
  ctx.fill();

  // Spiraling wind ribbons funneling into the Rasengan
  for (let s = 0; s < 3; s++) {
    ctx.strokeStyle = s === 0 ? '#ffffff' : s === 1 ? '#bae6fd' : '#0ea5e9';
    ctx.lineWidth = (s === 0 ? 3.2 : 2.2) * fadeScale;
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const x = startX + Math.max(8, midArcX - startX) * t;
      const amp = halfH * (0.35 + t * 0.58);
      const y = centerY + Math.sin(t * Math.PI * 6 - time * 38 + (s * Math.PI * 2) / 3) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Elliptical chakra air-shear rings peeling back
  for (let r = 0; r < 4; r++) {
    const rp = (time * 6 + r / 4) % 1;
    const rx = midArcX - rp * Math.max(12, len * 0.72);
    const ry = halfH * (0.94 - rp * 0.32);
    ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rp) * 0.75})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(rx, centerY, 9, Math.max(8, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main furiously spinning Rasengan sphere right at the nosecone (midArcX)
  const orbR = Math.max(20, halfH * 0.96);
  ctx.save();
  ctx.translate(midArcX, centerY);

  const og = ctx.createRadialGradient(0, 0, orbR * 0.08, 0, 0, orbR * 1.28);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.32, '#e0f2fe');
  og.addColorStop(0.62, '#38bdf8');
  og.addColorStop(0.84, 'rgba(2, 132, 199, 0.85)');
  og.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(0, 0, orbR * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // Iconic crisscrossing elliptical spinning chakra filaments inside the Rasengan!
  for (let k = 0; k < 5; k++) {
    ctx.save();
    ctx.rotate(time * (k % 2 === 0 ? 18 : -15) + (k * Math.PI) / 5);
    ctx.strokeStyle = k % 2 === 0 ? '#ffffff' : '#bae6fd';
    ctx.lineWidth = 2.6 * fadeScale;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbR * 0.86, orbR * (0.28 + (k % 3) * 0.14), 0, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp glowing outer chakra shell
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, orbR * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Giant curved crescent-moon sword slash wave!
 * Used by Ichigo (Bankai Getsuga Tensho: pitch-black core + blazing crimson-scarlet rim)
 * and Hiệp Sĩ Hoàng Kim (golden-white solar Excalibur crescent).
 */
function drawCrescentSlash(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  len: number,
  time: number,
  fadeScale: number,
  isBankaiBlack: boolean,
  color: string,
  outer: string,
  glowRgba: string
): void {
  // Trailing fiery slash wake filling exact capsule [startX, endX]
  const wake = ctx.createLinearGradient(startX, centerY, endX, centerY);
  wake.addColorStop(0, `rgba(${glowRgba}, 0)`);
  wake.addColorStop(0.55, `rgba(${glowRgba}, 0.34)`);
  wake.addColorStop(1, `rgba(${glowRgba}, 0.65)`);
  ctx.fillStyle = wake;
  ctx.beginPath();
  ctx.moveTo(startX, centerY - halfH * 0.85);
  ctx.lineTo(midArcX, centerY - halfH);
  ctx.arc(midArcX, centerY, halfH, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(startX, centerY + halfH * 0.85);
  ctx.closePath();
  ctx.fill();

  const drawSingleCrescent = (tipX: number, cH: number, thickness: number, alphaMul: number) => {
    ctx.save();
    ctx.globalAlpha *= alphaMul;
    // Outer fiery crescent aura
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(tipX - cH * 0.9, centerY - cH * 1.12);
    ctx.quadraticCurveTo(tipX + cH * 0.36, centerY, tipX - cH * 0.9, centerY + cH * 1.12);
    ctx.quadraticCurveTo(tipX - thickness * 1.55, centerY, tipX - cH * 0.9, centerY - cH * 1.12);
    ctx.closePath();
    ctx.fill();

    // Main crescent edge
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tipX - cH * 0.78, centerY - cH * 1.04);
    ctx.quadraticCurveTo(tipX + cH * 0.28, centerY, tipX - cH * 0.78, centerY + cH * 1.04);
    ctx.quadraticCurveTo(tipX - thickness * 1.05, centerY, tipX - cH * 0.78, centerY - cH * 1.04);
    ctx.closePath();
    ctx.fill();

    // Bankai pitch-black void spine for Ichigo OR pure white solar spine for Gold Knight!
    ctx.fillStyle = isBankaiBlack ? '#07030a' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tipX - cH * 0.62, centerY - cH * 0.88);
    ctx.quadraticCurveTo(tipX + cH * 0.08, centerY, tipX - cH * 0.62, centerY + cH * 0.88);
    ctx.quadraticCurveTo(tipX - thickness * 0.72, centerY, tipX - cH * 0.62, centerY - cH * 0.88);
    ctx.closePath();
    ctx.fill();

    // Razor white specular cutting edge
    ctx.strokeStyle = isBankaiBlack ? '#ffe4e6' : '#ffffff';
    ctx.lineWidth = Math.max(2, 3.6 * fadeScale);
    ctx.beginPath();
    ctx.moveTo(tipX - cH * 0.74, centerY - cH * 0.98);
    ctx.quadraticCurveTo(tipX + cH * 0.22, centerY, tipX - cH * 0.74, centerY + cH * 0.98);
    ctx.stroke();
    ctx.restore();
  };

  // 3 rapid cascading ghost crescent waves behind the primary blade
  for (let g = 3; g >= 1; g--) {
    const gp = (time * 5 + g * 0.24) % 1;
    const gx = startX + 36 + (1 - g * 0.22) * Math.max(20, len - 54) - gp * 18;
    drawSingleCrescent(gx, halfH * (0.94 - g * 0.07), halfH * 0.42, 0.28 + (3 - g) * 0.14);
  }
  // Primary towering razor crescent right at endX!
  drawSingleCrescent(endX - halfH * 0.14, halfH * 1.02, halfH * 0.56, 1);

  // Crackling reiatsu / solar sparks streaming behind the blade
  ctx.strokeStyle = isBankaiBlack ? '#fb7185' : '#fef9c3';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const sy = centerY + ((i - 2.5) / 2.5) * halfH * 0.85;
    const sx = startX + ((time * 12 + i * 0.23) % 1) * Math.max(12, len - 48);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.min(endX - 10, sx + 54), sy + Math.sin(time * 30 + i) * 6);
    ctx.stroke();
  }
}

/** Giant whirling pixel-art Diamond Pickaxe boomerang wave for Thợ Mỏ Kim Cương! */
function drawSpinningPickaxeWave(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  // Glowing cyan crystal trail
  const tg = ctx.createLinearGradient(startX, centerY, endX, centerY);
  tg.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
  tg.addColorStop(0.75, 'rgba(34, 211, 238, 0.42)');
  tg.addColorStop(1, 'rgba(207, 250, 254, 0.7)');
  ctx.fillStyle = tg;
  ctx.fillRect(startX, centerY - halfH * 0.72, Math.max(12, midArcX - startX), halfH * 1.44);

  // Whirling diamond pickaxes along the path (lead giant pickaxe + 2 ghost echoes)
  for (let e = 2; e >= 0; e--) {
    const px = midArcX - e * Math.min(115, len * 0.28);
    if (px < startX) continue;
    const pr = halfH * (e === 0 ? 0.9 : 0.68);
    ctx.save();
    ctx.translate(px, centerY);
    ctx.globalAlpha *= e === 0 ? 1 : 0.4 - e * 0.1;

    // Spin blur ring
    ctx.strokeStyle = e === 0 ? '#a5f3fc' : '#22d3ee';
    ctx.lineWidth = (e === 0 ? 6 : 3) * fadeScale;
    ctx.beginPath();
    ctx.arc(0, 0, pr * 0.88, time * 20, time * 20 + Math.PI * 1.45);
    ctx.stroke();

    ctx.rotate(time * 22 - e * 1.1);
    const u = Math.max(4, pr * 0.16);
    // Wooden pixel handle
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-u * 0.5, -u * 1.4, u, u * 5.2);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-u * 0.25, -u * 1.4, u * 0.5, u * 5.2);
    // Chunky diamond head
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(-u * 3.8, -u * 3.2, u * 7.6, u * 1.5);
    ctx.fillRect(-u * 4.6, -u * 2.1, u * 1.5, u * 1.8);
    ctx.fillRect(u * 3.1, -u * 2.1, u * 1.5, u * 1.8);
    ctx.fillStyle = '#a5f3fc';
    ctx.fillRect(-u * 3.4, -u * 3.0, u * 6.8, u * 0.65);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-u * 1.2, -u * 3.0, u * 2.4, u * 0.45);
    ctx.restore();
  }
}

/** Rapid stream of spinning neon-violet 4-blade ninja shurikens for Ninja Bóng Đêm! */
function drawShurikenVolley(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  const count = 10;
  const lanes = [-0.58, 0.48, -0.18, 0.56, -0.44, 0.14, -0.62, 0.34, 0.0, -0.3];
  for (let i = 0; i < count; i++) {
    const p = (time * 5.8 + i / count) % 1;
    const r = (17 + (i % 2) * 5) * fadeScale;
    const sx = startX + r + p * Math.max(12, len - r * 2);
    const sy = centerY + lanes[i] * halfH * 0.85;

    // Razor neon purple slice wake
    const tail = Math.min(sx - startX, 82 * fadeScale);
    const tg = ctx.createLinearGradient(sx - tail, sy, sx, sy);
    tg.addColorStop(0, 'rgba(168, 85, 247, 0)');
    tg.addColorStop(0.6, 'rgba(192, 132, 252, 0.62)');
    tg.addColorStop(1, '#f5d0fe');
    ctx.fillStyle = tg;
    ctx.fillRect(sx - tail, sy - 3, tail, 6);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 28 + i * 1.3);
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2);
      ctx.lineTo(Math.cos(a + 0.52) * r * 0.38, Math.sin(a + 0.52) * r * 0.38);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Gojo Satoru's Cursed Technique Reversal: Red (Thuật Thức: Hách · 赫) — glowing crimson-red repulsive shockwave! */
function drawGojoRedReversal(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  originY: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  // Blazing crimson-scarlet repulsion corridor blasting forward across exact [startX, endX] capsule bounds
  const cg = ctx.createLinearGradient(startX, centerY, endX, centerY);
  cg.addColorStop(0, 'rgba(185, 28, 28, 0.24)');
  cg.addColorStop(0.38, 'rgba(220, 38, 38, 0.42)');
  cg.addColorStop(0.76, 'rgba(255, 46, 99, 0.62)');
  cg.addColorStop(1, 'rgba(254, 205, 211, 0.78)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(startX, centerY - halfH * 0.42);
  ctx.quadraticCurveTo((startX + midArcX) * 0.48, centerY - halfH * 0.8, midArcX, centerY - halfH);
  ctx.arc(midArcX, centerY, halfH, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo((startX + midArcX) * 0.48, centerY + halfH * 0.8, startX, centerY + halfH * 0.42);
  ctx.closePath();
  ctx.fill();

  // Inner bright scarlet-rose shock beam spine from fingertip origin to Hách core
  const spineGrad = ctx.createLinearGradient(startX, originY, midArcX, centerY);
  spineGrad.addColorStop(0, 'rgba(255, 228, 230, 0.92)');
  spineGrad.addColorStop(0.45, 'rgba(255, 46, 99, 0.72)');
  spineGrad.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = Math.max(4, halfH * 0.24);
  ctx.beginPath();
  ctx.moveTo(startX, originY);
  ctx.lineTo(midArcX, centerY);
  ctx.stroke();

  // Fingertip crimson singularity point where Gojo flicks Hách!
  const muzzleR = (16 + Math.sin(time * 42) * 3) * fadeScale;
  const mg = ctx.createRadialGradient(startX + 4, originY, 2, startX + 4, originY, muzzleR * 1.9);
  mg.addColorStop(0, '#ffffff');
  mg.addColorStop(0.35, '#fda4af');
  mg.addColorStop(0.68, '#ff2e63');
  mg.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(startX + 4, originY, muzzleR * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // High-velocity scarlet repulsion shockwave rings expanding outward down the 20m corridor
  for (let i = 0; i < 5; i++) {
    const p = (time * 5.6 + i / 5) % 1;
    const rx = startX + p * Math.max(16, len - halfH * 0.55);
    const ry = halfH * (0.34 + p * 0.68);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(254, 205, 211, ${(0.92 - p * 0.35).toFixed(2)})`
        : `rgba(255, 46, 99, ${(0.88 - p * 0.3).toFixed(2)})`;
    ctx.lineWidth = (3.4 - p * 1.1) * fadeScale;
    ctx.beginPath();
    ctx.ellipse(rx, centerY, 9 + p * 6, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crimson Mach repulsion streaks shooting forward
  for (let s = 0; s < 6; s++) {
    const sp = (time * 12 + s * 0.17) % 1;
    const sx = startX + sp * Math.max(14, len - 56);
    const sy = centerY + ((s - 2.5) / 2.5) * halfH * 0.78;
    ctx.strokeStyle = s % 2 === 0 ? 'rgba(255, 241, 242, 0.85)' : 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = (s % 2 === 0 ? 2.4 : 1.8) * fadeScale;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.min(endX - 6, sx + 48 + (s % 3) * 18), sy);
    ctx.stroke();
  }

  // Blazing Crimson-Red Reversal (Hách · 赫) core sphere at midArcX
  const r = Math.max(22, halfH * 0.98);
  ctx.save();
  ctx.translate(midArcX, centerY);

  // Intense outer crimson halo
  const og = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.48);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.24, '#fecdd3');
  og.addColorStop(0.5, '#ff2e63');
  og.addColorStop(0.76, '#dc2626');
  og.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
  ctx.fill();

  // Condensed blood-ruby core outline ring
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 4.6 * fadeScale;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp radial repulsion flare arcs bursting outward around the Hách orb
  for (let a = 0; a < 6; a++) {
    const ang = time * 13 + (a * Math.PI) / 3;
    ctx.strokeStyle = a % 2 === 0 ? '#ffe4e6' : '#fb7185';
    ctx.lineWidth = 2.6 * fadeScale;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.86 + (a % 2) * 0.16), ang, ang + 0.68);
    ctx.stroke();
  }

  // Forward scarlet impact crescent on the leading edge
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5 * fadeScale;
  ctx.beginPath();
  ctx.arc(r * 0.12, 0, r * 0.96, -Math.PI * 0.38, Math.PI * 0.38);
  ctx.stroke();

  // Crisp 4-point rose-white star glint inside the glowing red orb
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.5, r * 0.15, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 0, r * 0.15, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Vua Lăng Kính's shimmering royal gold-cyan-violet prismatic laser beam! */
function drawPrismRainbowBeam(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  originY: number,
  centerY: number,
  halfH: number,
  midArcX: number,
  len: number,
  time: number,
  fadeScale: number
): void {
  const outerH = halfH * 1.38;
  const g = ctx.createLinearGradient(0, centerY - outerH, 0, centerY + outerH);
  g.addColorStop(0, 'rgba(168, 85, 247, 0)');
  g.addColorStop(0.18, 'rgba(168, 85, 247, 0.78)');
  g.addColorStop(0.32, '#00f0ff');
  g.addColorStop(0.45, '#fde047');
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(0.55, '#fde047');
  g.addColorStop(0.68, '#00f0ff');
  g.addColorStop(0.82, 'rgba(244, 114, 182, 0.78)');
  g.addColorStop(1, 'rgba(244, 114, 182, 0)');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(startX, centerY - outerH);
  ctx.lineTo(midArcX, centerY - outerH);
  ctx.arc(midArcX, centerY, outerH, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(startX, centerY + outerH);
  ctx.closePath();
  ctx.fill();

  // Sharp prismatic diamond chevrons racing down the beam
  for (let i = 0; i < 6; i++) {
    const p = (time * 6.4 + i / 6) % 1;
    const dx = startX + 20 + p * Math.max(12, len - halfH * 0.8);
    ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 3 * fadeScale;
    ctx.beginPath();
    ctx.moveTo(dx - 18, centerY - halfH * 0.85);
    ctx.lineTo(dx + 14, centerY);
    ctx.lineTo(dx - 18, centerY + halfH * 0.85);
    ctx.stroke();
  }

  // Royal golden starburst origin
  ctx.save();
  ctx.translate(startX, originY);
  ctx.rotate(time * 8);
  ctx.fillStyle = '#fef9c3';
  for (let k = 0; k < 8; k++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -6 * fadeScale);
    ctx.lineTo(halfH * 1.15, 0);
    ctx.lineTo(0, 6 * fadeScale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a sleek, theme-matched persistent wake corridor along the floor/sky carved by non-Gojo [Q] ultimates
 * so Vegeta's golden Final Flash, Luffy's crimson-black Haki punch, Goku's blue Spirit Bomb, etc.
 * NEVER leave Gojo's purple void wall behind!
 */
const themedTrenchPits: Obstacle[] = [];

export function drawThemedUltTrench(
  ctx: CanvasRenderingContext2D,
  viewLeft: number,
  viewRight: number,
  cameraX: number,
  obstacles: Obstacle[],
  paths: ThemedUltWakePath[],
  time: number,
  beatPulse: number
): void {
  // Single pass to collect visible open pits once for all active themed wake paths
  themedTrenchPits.length = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.kind === 'pit' && !o.bridged && o.x + o.w >= viewLeft && o.x <= viewRight) {
      themedTrenchPits.push(o);
    }
  }
  if (themedTrenchPits.length > 1) {
    themedTrenchPits.sort((a, b) => a.x - b.x);
  }

  const railPulse = 0.62 + Math.sin(time * 8) * 0.12;

  for (const path of paths) {
    if (path.endX < viewLeft - 80 || path.startX > viewRight + 80) continue;
    const x0 = Math.max(path.startX, viewLeft - 40) - cameraX;
    const x1 = Math.min(path.endX, viewRight + 40) - cameraX;
    if (x1 <= x0) continue;

    const flatH = Math.max(path.startTopY, path.endTopY) * 0.62;
    const fade = path.active ? 1 : Math.max(0.22, Math.exp(-path.coolAge * 0.45));

    ctx.save();
    // Uniform flat horizontal atmospheric wake band (no Gojo expanding triangle!)
    const wakeGrad = ctx.createLinearGradient(0, -flatH, 0, 2);
    wakeGrad.addColorStop(0, `${path.outer}00`);
    wakeGrad.addColorStop(0.55, `${path.outer}26`);
    wakeGrad.addColorStop(1, `${path.color}48`);
    ctx.globalAlpha = fade * (0.72 + beatPulse * 0.16);
    ctx.fillStyle = wakeGrad;
    ctx.fillRect(x0, -flatH, x1 - x0, flatH + 2);

    // Glowing scorched floor rail (continuous spans skipping open unbridged pits)
    const spanStart = Math.max(path.startX, viewLeft);
    const spanEnd = Math.min(path.endX, viewRight);
    ctx.fillStyle = path.color;
    ctx.globalAlpha = fade * railPulse;
    let cursor = spanStart;
    for (let i = 0; i < themedTrenchPits.length; i++) {
      const pit = themedTrenchPits[i];
      if (pit.x + pit.w <= cursor) continue;
      if (pit.x >= spanEnd) break;
      if (pit.x > cursor) {
        ctx.fillRect(cursor - cameraX, -3.5, pit.x - cursor + 1, 7);
      }
      cursor = Math.max(cursor, pit.x + pit.w);
    }
    if (cursor < spanEnd) {
      ctx.fillRect(cursor - cameraX, -3.5, spanEnd - cursor + 1, 7);
    }

    ctx.fillStyle = path.core;
    ctx.globalAlpha = fade * 0.55;
    ctx.fillRect(x0, -1.5, x1 - x0, 2.5);
    ctx.restore();
  }
}

/**
 * Draws canon-accurate [Q] (5-bullet, 60m giant scale matching Hư Thức: Tử!) signature ultimates.
 * Returns true if a custom ultimate rendered (skipping Gojo's Hollow Purple orb completely!).
 */
export function drawCustomUltimateSkill(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  cameraX: number,
  time: number,
  skin: CubeSkin
): boolean {
  const style = skin.skills?.ultStyle ?? 'hollow_purple';
  if (style === 'hollow_purple') return false;

  const sk = skin.skills!;
  const sp = getHollowPurpleSphere(hp);
  const orbX = sp.cx - cameraX;
  const orbY = -sp.cy;
  const launchX = hp.launchX - cameraX;

  let fadeT = 0;
  let fadeScale = 1;
  let alpha = 1;
  if (hp.phase === 'fade') {
    fadeT = Math.min(1, (hp.elapsed - hp.activeEnd) / Math.max(0.01, hp.duration - hp.activeEnd));
    fadeScale = Math.max(0.04, (1 - fadeT) * (1 - fadeT));
    alpha = Math.max(0, 1 - fadeT);
  }
  const chargeT =
    hp.phase === 'charge' ? Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration)) : 1;

  ctx.save();
  switch (style) {
    case 'mega_beam':
    case 'prism_mega_beam':
      drawColossalMegaBeam(
        ctx,
        hp,
        launchX,
        orbX,
        orbY,
        sp.radius,
        chargeT,
        fadeT,
        fadeScale,
        alpha,
        time,
        sk.orbColor,
        sk.orbOuter,
        sk.orbCoreTint,
        style === 'prism_mega_beam'
      );
      break;
    case 'haki_fist':
    case 'brawler_fist':
      drawColossalHakiFist(
        ctx,
        hp,
        launchX,
        orbX,
        orbY,
        sp.radius,
        chargeT,
        fadeT,
        fadeScale,
        alpha,
        time,
        style === 'brawler_fist'
      );
      break;
    case 'spirit_bomb':
      drawSpiritBomb(ctx, hp, orbX, orbY, sp.radius, chargeT, fadeT, fadeScale, alpha, time);
      break;
    case 'rasenshuriken':
    case 'shadow_shuriken':
      drawColossalRasenshuriken(
        ctx,
        hp,
        orbX,
        orbY,
        sp.radius,
        chargeT,
        fadeT,
        fadeScale,
        alpha,
        time,
        style === 'shadow_shuriken'
      );
      break;
    case 'mugetsu_slash':
      drawColossalMugetsu(ctx, hp, launchX, orbX, orbY, sp.radius, chargeT, fadeT, fadeScale, alpha, time);
      break;
    case 'fire_star_orb':
      drawFireStarUltimate(ctx, hp, orbX, orbY, sp.radius, chargeT, fadeT, fadeScale, alpha, time);
      break;
    case 'diamond_quake':
      drawDiamondQuakeUltimate(ctx, hp, orbX, orbY, sp.radius, chargeT, fadeT, fadeScale, alpha, time);
      break;
    case 'titan_explosion':
      drawErenTitanExplosion(ctx, hp, launchX, orbX, orbY, sp.radius, chargeT, fadeT, fadeScale, alpha, time, skin.variant === 'armin');
      break;
    default:
      ctx.restore();
      return false;
  }
  ctx.restore();
  return true;
}

/**
 * VEGETA'S FINAL FLASH (and Excalibur / Orbital Ion / Prism Galaxy):
 * Colossal Dragon Ball mega-beam cannon the exact gigantic scale of Hư Thức: Tử (~480px diameter across 60m)!
 */
function drawColossalMegaBeam(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  launchX: number,
  orbX: number,
  orbY: number,
  radius: number,
  chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number,
  color: string,
  outer: string,
  coreTint: string,
  isPrism: boolean
): void {
  if (hp.phase === 'charge') {
    // Dramatic twin energy orbs converging from wide-open hands into a blinding Final Flash core!
    const sep = (1 - Math.pow(chargeT, 1.5)) * 86;
    const subR = 20 + chargeT * 28;
    for (const dir of [-1, 1]) {
      const sx = orbX + Math.cos(time * 9) * 5;
      const sy = orbY + dir * sep;
      const g = ctx.createRadialGradient(sx, sy, 3, sx, sy, subR * 1.9);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, coreTint);
      g.addColorStop(0.7, color);
      g.addColorStop(1, `${outer}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, subR * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Converging electric golden arcs
    for (let i = 0; i < 8; i++) {
      const a = time * 10 + (i * Math.PI) / 4;
      const d = (1.3 - chargeT * 0.55) * 95;
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(orbX + Math.cos(a) * d, orbY + Math.sin(a) * d);
      ctx.lineTo(orbX + Math.cos(a + 0.25) * d * 0.5, orbY + Math.sin(a + 0.25) * d * 0.5);
      ctx.lineTo(orbX, orbY);
      ctx.stroke();
    }

    // Center lens flare at fusion climax
    if (chargeT > 0.55) {
      const ft = (chargeT - 0.55) / 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = ft;
      ctx.beginPath();
      ctx.ellipse(orbX, orbY, 18 + ft * 130, 5 + ft * 12, 0, 0, Math.PI * 2);
      ctx.ellipse(orbX, orbY, 5 + ft * 12, 18 + ft * 110, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // 'beam' & 'fade': STRAIGHT, PARALLEL, FULL-WIDTH Kamehameha / Final Flash mega-beam cylinder!
  // Already at full giant thickness right from firing — NO gradual growing or cone taper like Gojo!
  ctx.globalAlpha = alpha;
  const r = Math.max(20, radius * fadeScale);
  const startX = Math.min(launchX + 6, orbX - 24);
  const beamY = orbY; // Strictly horizontal parallel cylinder across the entire 60m track
  const shaftLen = Math.max(24, orbX - startX);

  // 1) Massive uniform outer blooming aura cylinder with rounded back muzzle & front nosecone
  const outerR = r * 1.32;
  const auraGrad = ctx.createLinearGradient(0, beamY - outerR, 0, beamY + outerR);
  if (isPrism) {
    auraGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
    auraGrad.addColorStop(0.16, 'rgba(168, 85, 247, 0.74)');
    auraGrad.addColorStop(0.34, 'rgba(0, 240, 255, 0.88)');
    auraGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.96)');
    auraGrad.addColorStop(0.66, 'rgba(0, 240, 255, 0.88)');
    auraGrad.addColorStop(0.84, 'rgba(244, 114, 182, 0.74)');
    auraGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');
  } else {
    auraGrad.addColorStop(0, `${outer}00`);
    auraGrad.addColorStop(0.2, `${outer}90`);
    auraGrad.addColorStop(0.5, `${color}e6`);
    auraGrad.addColorStop(0.8, `${outer}90`);
    auraGrad.addColorStop(1, `${outer}00`);
  }

  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(startX, beamY, outerR * 0.92, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(orbX, beamY - outerR);
  ctx.arc(orbX, beamY, outerR, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  // 2) Solid straight parallel Kamehameha main beam body (constant full giant diameter = 2 * r!)
  const segs = 28;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(startX, beamY, r * 0.94, Math.PI * 0.5, Math.PI * 1.5);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = startX + shaftLen * t;
    const wave = Math.sin(t * 26 - time * 64) * 7 * fadeScale;
    ctx.lineTo(x, beamY - r - wave);
  }
  ctx.arc(orbX, beamY, r, -Math.PI * 0.5, Math.PI * 0.5);
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const x = startX + shaftLen * t;
    const wave = Math.cos(t * 26 - time * 64) * 7 * fadeScale;
    ctx.lineTo(x, beamY + r + wave);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = coreTint;
  ctx.lineWidth = Math.max(2.5, 4.5 * fadeScale);
  ctx.stroke();

  // 3) Radiant straight inner tinted shaft
  const innerR = r * 0.68;
  ctx.fillStyle = coreTint;
  ctx.beginPath();
  ctx.arc(startX, beamY, innerR * 0.96, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(orbX, beamY - innerR);
  ctx.arc(orbX, beamY, innerR, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  // 4) Blinding pure-white straight energy core + high-speed horizontal plasma streaks
  const coreR = r * 0.39;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(startX, beamY, coreR, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(orbX, beamY - coreR);
  ctx.arc(orbX, beamY, coreR, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  for (let s = 0; s < 7; s++) {
    const offY = ((s - 3) / 3.4) * r * 0.78;
    const sp = (time * 6.5 + s * 0.31) % 1;
    const sx = startX + sp * Math.max(20, shaftLen - 140);
    const sl = Math.min(180 + (s % 3) * 70, orbX - sx);
    if (sl <= 16) continue;
    ctx.lineWidth = Math.max(2, (s % 2 === 0 ? 4.5 : 2.5) * fadeScale);
    ctx.beginPath();
    ctx.moveTo(sx, beamY + offY);
    ctx.lineTo(sx + sl, beamY + offY);
    ctx.stroke();
  }
  ctx.restore();

  // 5) Twin giant spiraling anime Ki helix ribbons with constant full amplitude
  for (let strand = 0; strand < 2; strand++) {
    ctx.strokeStyle = strand === 0 ? '#ffffff' : isPrism ? '#00f0ff' : outer;
    ctx.lineWidth = Math.max(3, 7.5 * fadeScale);
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const x = startX + shaftLen * t;
      const y = beamY + Math.sin(t * Math.PI * 7 - time * 44 + strand * Math.PI) * (r * 0.92);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 6) Giant uniform elliptical compression shock-rings racing straight toward the nosecone
  for (let k = 0; k < 6; k++) {
    const rp = (time * 5.2 + k / 6) % 1;
    const rx = startX + rp * shaftLen;
    const rad = r * 1.04;
    ctx.strokeStyle = k % 2 === 0 ? '#ffffff' : coreTint;
    ctx.lineWidth = Math.max(2, (5.5 - rp * 2) * fadeScale);
    ctx.beginPath();
    ctx.ellipse(rx, beamY, 16 + rad * 0.12, rad, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 7) Violent jagged lightning arcs whipping parallel along top & bottom edges
  for (let b = 0; b < 4; b++) {
    const sign = b % 2 === 0 ? -1 : 1;
    ctx.strokeStyle = b < 2 ? '#ffffff' : color;
    ctx.lineWidth = b < 2 ? 3.2 : 2.2;
    ctx.beginPath();
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = startX + shaftLen * t;
      const jit = Math.sin(i * 17.1 + Math.floor(time * 30) * 9.3 + b * 6.2) * 19 * fadeScale;
      const by = beamY + sign * r * 0.95 + jit;
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
  }

  // 8) Blazing Kamehameha origin sphere + front nosecone flare
  const muzG = ctx.createRadialGradient(startX, beamY, r * 0.1, startX, beamY, r * 1.28);
  muzG.addColorStop(0, '#ffffff');
  muzG.addColorStop(0.45, coreTint);
  muzG.addColorStop(0.76, `${color}99`);
  muzG.addColorStop(1, `${outer}00`);
  ctx.fillStyle = muzG;
  ctx.beginPath();
  ctx.arc(startX, beamY, r * 1.28, 0, Math.PI * 2);
  ctx.fill();

  const tipG = ctx.createRadialGradient(orbX + r * 0.18, beamY, r * 0.08, orbX, beamY, r * 1.32);
  tipG.addColorStop(0, '#ffffff');
  tipG.addColorStop(0.45, coreTint);
  tipG.addColorStop(0.75, `${color}aa`);
  tipG.addColorStop(1, `${outer}00`);
  ctx.fillStyle = tipG;
  ctx.beginPath();
  ctx.arc(orbX, beamY, r * 1.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(startX, beamY);
  ctx.rotate(time * 8.5);
  ctx.fillStyle = '#ffffff';
  const starLen = r * 1.25;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -8 * fadeScale);
    ctx.lineTo(starLen, 0);
    ctx.lineTo(0, 8 * fadeScale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Final detonation shock-ring during fade
  if (hp.phase === 'fade') {
    ctx.strokeStyle = coreTint;
    ctx.lineWidth = (1 - fadeT) * 10 + 2;
    ctx.beginPath();
    ctx.arc(orbX, beamY, radius * (0.75 + fadeT * 1.25), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/**
 * LUFFY'S GEAR 3/4 GIANT HAKI FIST (Đại Quyền Haki — Elephant Gun / King Kong Gun!):
 * Charge: inflates the arm/fist huge with steam, then coats it in glossy metallic obsidian Busoshoku Haki + crimson flames!
 * Beam: COLOSSAL Haki-armored fist (exact Hư Thức: Tử giant diameter ~480px!) attached to a stretched Haki forearm smashing 60m!
 */
function drawColossalHakiFist(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  launchX: number,
  orbX: number,
  orbY: number,
  radius: number,
  chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number,
  isBoxingGlove: boolean
): void {
  if (hp.phase === 'charge') {
    // Two snappy cartoon inflation pumps as Luffy blows air into his bone/muscle!
    const pumpBounce = 1 + Math.abs(Math.sin(chargeT * Math.PI * 2.5)) * 0.22;
    const inflateR = (22 + Math.pow(chargeT, 0.72) * 62) * pumpBounce;
    // Second half of charge coats the fist in metallic obsidian-black Haki!
    const hakiCoat = isBoxingGlove ? 0 : Math.max(0, Math.min(1, (chargeT - 0.35) / 0.55));

    // White air-inflation steam puffs bursting outward
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + time * 2.4;
      const dist = inflateR * (0.85 + ((chargeT * 2 + i * 0.15) % 0.6));
      ctx.fillStyle = isBoxingGlove
        ? 'rgba(254, 240, 138, 0.52)'
        : hakiCoat > 0.5
          ? 'rgba(254, 205, 211, 0.55)'
          : 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(orbX + Math.cos(a) * dist, orbY + Math.sin(a) * dist, 10 + chargeT * 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thickening arm behind fist
    ctx.fillStyle = hakiCoat >= 0.5 ? '#160d24' : '#f7c59f';
    ctx.strokeStyle = hakiCoat >= 0.5 ? '#ff1e42' : '#1a0c08';
    ctx.lineWidth = 3;
    ctx.fillRect(orbX - inflateR * 1.4, orbY - inflateR * 0.42, inflateR * 0.9, inflateR * 0.84);
    ctx.strokeRect(orbX - inflateR * 1.4, orbY - inflateR * 0.42, inflateR * 0.9, inflateR * 0.84);

    drawCartoonFist(ctx, orbX, orbY, inflateR, !isBoxingGlove, false, hakiCoat, isBoxingGlove);

    // Metallic Haki hardening sweep wave ring + Conqueror's black-red lightning!
    if (hakiCoat > 0.05) {
      ctx.strokeStyle = '#ff1e42';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(orbX, orbY, inflateR * (1.28 - hakiCoat * 0.24), 0, Math.PI * 2);
      ctx.stroke();

      for (let b = 0; b < 5; b++) {
        const ba = time * 14 + (b * Math.PI * 2) / 5;
        drawHakiLightning(
          ctx,
          orbX + Math.cos(ba) * inflateR * 0.7,
          orbY + Math.sin(ba) * inflateR * 0.7,
          orbX + Math.cos(ba + 0.15) * inflateR * 1.75,
          orbY + Math.sin(ba + 0.15) * inflateR * 1.75,
          time + b * 2,
          5
        );
      }
    }
    return;
  }

  // 'beam' & 'fade': Colossal Haki-coated fist smashing straight horizontally at constant full size!
  ctx.globalAlpha = alpha;
  const recoil = hp.phase === 'fade' ? 1 - Math.pow(fadeT, 1.35) * 0.55 : 1;
  const r = Math.max(28, radius * (hp.phase === 'fade' ? 0.65 + fadeScale * 0.35 : 1));
  const startX = Math.min(launchX + 8, orbX - r * 0.4);
  const fistX = startX + (orbX - startX) * recoil;
  const fistY = orbY; // Flat horizontal straight punch across the whole lane

  // Massive straight stretched Haki rubber forearm connecting cast origin to the colossal fist!
  const armH = r * 0.48;
  const armGrad = ctx.createLinearGradient(0, fistY - armH, 0, fistY + armH);
  if (isBoxingGlove) {
    armGrad.addColorStop(0, '#fed7aa');
    armGrad.addColorStop(0.5, '#f59e0b');
    armGrad.addColorStop(1, '#9a3412');
  } else {
    armGrad.addColorStop(0, '#3e2d5c');
    armGrad.addColorStop(0.32, '#160d24');
    armGrad.addColorStop(0.75, '#090510');
    armGrad.addColorStop(1, '#450a18');
  }

  ctx.fillStyle = armGrad;
  const armEndX = Math.max(startX + 4, fistX - r * 0.48);
  ctx.fillRect(startX, fistY - armH, armEndX - startX, armH * 2);

  // Crimson Haki rim along stretched forearm + glossy specular band
  ctx.strokeStyle = isBoxingGlove ? '#fef08a' : '#ff1e42';
  ctx.lineWidth = Math.max(3, r * 0.032);
  ctx.strokeRect(startX, fistY - armH, armEndX - startX, armH * 2);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = Math.max(4, armH * 0.16);
  ctx.beginPath();
  ctx.moveTo(startX, fistY - armH * 0.48);
  ctx.lineTo(armEndX - 6, fistY - armH * 0.48);
  ctx.stroke();

  // Billowing red-tinted steam clouds peeling off the massive wrist
  for (let c = 0; c < 6; c++) {
    const cp = (time * 4.5 + c / 6) % 1;
    const cx = fistX - r * (0.75 + cp * 1.45);
    const cy = fistY + (c % 2 === 0 ? -1 : 1) * r * (0.55 + cp * 0.35);
    ctx.fillStyle = isBoxingGlove
      ? `rgba(254, 240, 138, ${((1 - cp) * 0.36).toFixed(3)})`
      : `rgba(255, 228, 230, ${((1 - cp) * 0.32).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.22 + cp * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }

  // Stacked colossal Mach sonic-boom cones trailing around the giant fist!
  for (let k = 0; k < 4; k++) {
    const kp = (time * 5.2 + k / 4) % 1;
    const rx = fistX - r * (0.1 + kp * 1.25);
    const ry = r * (0.98 + kp * 0.42);
    ctx.strokeStyle =
      k % 2 === 0
        ? `rgba(255, 255, 255, ${((1 - kp * 0.5) * 0.85).toFixed(3)})`
        : isBoxingGlove
          ? `rgba(250, 204, 21, ${((1 - kp * 0.5) * 0.78).toFixed(3)})`
          : `rgba(255, 30, 66, ${((1 - kp * 0.5) * 0.78).toFixed(3)})`;
    ctx.lineWidth = Math.max(2.5, (7 - kp * 4) * (hp.phase === 'fade' ? fadeScale : 1));
    ctx.beginPath();
    ctx.ellipse(rx, fistY, r * 0.16, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // THE COLOSSAL HAKI FIST (full Hư Thức: Tử size!)
  drawCartoonFist(ctx, fistX, fistY, r * 1.02, !isBoxingGlove, false, 1, isBoxingGlove);

  // Blinding front impact Mach crescent wall wrapping across the colossal knuckles
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(4, r * 0.055);
  ctx.beginPath();
  ctx.arc(fistX + r * 0.12, fistY, r * 1.08, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  ctx.strokeStyle = isBoxingGlove ? '#facc15' : '#ff1e42';
  ctx.lineWidth = Math.max(3, r * 0.04);
  ctx.beginPath();
  ctx.arc(fistX + r * 0.24, fistY, r * 1.22, -Math.PI * 0.38, Math.PI * 0.38);
  ctx.stroke();

  // Iconic One Piece Conqueror's Haki (Haoshoku) BLACK-CORE / CRIMSON-RIMMED lightning bolts!
  if (!isBoxingGlove) {
    for (let b = 0; b < 6; b++) {
      const ang = time * (b % 2 === 0 ? 5 : -4) + (b * Math.PI * 2) / 6;
      const sx = fistX + Math.cos(ang) * r * 0.78;
      const sy = fistY + Math.sin(ang) * r * 0.78;
      const ex = fistX + Math.cos(ang + 0.18) * r * 1.55;
      const ey = fistY + Math.sin(ang + 0.18) * r * 1.55;
      drawHakiLightning(ctx, sx, sy, ex, ey, time + b * 3.1, 6);
    }
    // Ground-slamming Haki bolts
    if (hp.phase === 'beam') {
      drawHakiLightning(ctx, fistX + r * 0.35, fistY + r * 0.45, fistX + r * 0.6, 2, time * 1.4, 5);
      drawHakiLightning(ctx, fistX - r * 0.25, fistY + r * 0.55, fistX - r * 0.45, 2, time * 1.7 + 4, 5);
    }
  }

  // Massive shock-ring burst on fade
  if (hp.phase === 'fade') {
    ctx.strokeStyle = isBoxingGlove ? '#fef08a' : '#ff1e42';
    ctx.lineWidth = (1 - fadeT) * 11 + 2;
    ctx.beginPath();
    ctx.arc(fistX, fistY, radius * (0.85 + fadeT * 1.4), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Crisp One Piece Haoshoku Haki lightning bolt (glowing crimson-red edge with pitch-black core!). */
function drawHakiLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  steps: number
): void {
  const pts: Array<[number, number]> = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const tick = Math.floor(seed * 24);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const jit = Math.sin(i * 19.7 + tick * 7.3) * len * 0.16;
    pts.push([x0 + dx * t + nx * jit, y0 + dy * t + ny * jit]);
  }
  pts.push([x1, y1]);

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = '#ff1e42';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#07020a';
  ctx.lineWidth = 3.2;
  ctx.stroke();
}

/**
 * SON GOKU'S GENKI DAMA (Quả Cầu Nguyên Khí / Spirit Bomb!):
 * Pure dazzling sky-blue & blinding-white plasma planet with rising spirit motes (ZERO purple!).
 */
function drawSpiritBomb(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  orbX: number,
  orbY: number,
  radius: number,
  chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number
): void {
  ctx.globalAlpha = alpha;
  const r = Math.max(24, radius * (hp.phase === 'fade' ? fadeScale : 1));

  if (hp.phase === 'charge') {
    // Luminous blue-white genki spirit motes streaming in from sky & ground!
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI * 2) / 18 + Math.sin(i * 3) * 0.2;
      const p = (chargeT * 1.4 + (i % 5) * 0.2) % 1;
      const d = (1 - p) * 210 + r * 0.5;
      const mx = orbX + Math.cos(a) * d;
      const my = orbY + Math.sin(a) * d;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#bae6fd' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(mx, my, 3 + (1 - p) * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(orbX, orbY);

  // Outer radiant azure atmospheric halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.52);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  halo.addColorStop(0.42, 'rgba(56, 189, 248, 0.68)');
  halo.addColorStop(0.75, 'rgba(29, 78, 216, 0.34)');
  halo.addColorStop(1, 'rgba(29, 78, 216, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.52, 0, Math.PI * 2);
  ctx.fill();

  // Solid luminous Spirit Bomb sphere
  const body = ctx.createRadialGradient(-r * 0.2, -r * 0.22, r * 0.08, 0, 0, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.46, '#e0f2fe');
  body.addColorStop(0.74, '#38bdf8');
  body.addColorStop(0.92, '#0284c7');
  body.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Swirling internal plasma bands clipped cleanly inside sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
  ctx.clip();
  for (let b = 0; b < 5; b++) {
    ctx.rotate(time * (b % 2 === 0 ? 1.4 : -1.1) + b);
    ctx.strokeStyle = b % 2 === 0 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(14, 165, 233, 0.45)';
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.arc(r * 0.22, 0, r * (0.45 + (b % 3) * 0.2), 0, Math.PI * 1.15);
    ctx.stroke();
  }
  ctx.restore();

  // Sharp glowing spherical shell highlight
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.5, r * 0.036);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.99, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting bright white-cyan genki rings & spirit sparks
  for (let s = 0; s < 12; s++) {
    const ang = time * (2.6 + (s % 3) * 0.9) + (s * Math.PI * 2) / 12;
    const dist = r * (1.08 + (s % 3) * 0.14);
    ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#7dd3fc';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 3.5 + (s % 3) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crackling azure-white lightning arcs hugging the plasma surface
  for (let l = 0; l < 5; l++) {
    const startA = time * (l % 2 === 0 ? 5.5 : -4.8) + (l * Math.PI * 2) / 5;
    ctx.strokeStyle = l % 2 === 0 ? '#ffffff' : '#bae6fd';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 7; i++) {
      const a = startA + (i / 7) * 0.95;
      const jit = Math.sin(i * 17 + Math.floor(time * 28) * 11 + l * 5) * r * 0.12;
      const rr = r * 1.04 + jit;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.stroke();
  }
  ctx.restore();

  if (hp.phase === 'fade') {
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = (1 - fadeT) * 12 + 2;
    ctx.beginPath();
    ctx.arc(orbX, orbY, radius * (0.7 + fadeT * 1.5), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/**
 * NARUTO'S COLOSSAL RASENSHURIKEN (and Ninja Bóng Đêm's Giant Shadow Fuma Shuriken!):
 * Spinning 4-blade Wind-Style turbine the exact gigantic scale of Hư Thức: Tử + expanding wind-dome detonation!
 */
function drawColossalRasenshuriken(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  orbX: number,
  orbY: number,
  radius: number,
  chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number,
  isShadow: boolean
): void {
  const r = Math.max(24, radius * (hp.phase === 'charge' ? 0.65 + chargeT * 0.45 : 1));
  ctx.save();
  ctx.translate(orbX, orbY);

  // In 'fade', Naruto's Rasenshuriken blooms into the iconic anime expanding spherical wind-dome explosion!
  if (hp.phase === 'fade') {
    const domeR = radius * (0.85 + fadeT * 1.25);
    ctx.globalAlpha = alpha;
    const dg = ctx.createRadialGradient(0, 0, domeR * 0.08, 0, 0, domeR);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.45, isShadow ? 'rgba(232, 121, 249, 0.75)' : 'rgba(224, 242, 254, 0.85)');
    dg.addColorStop(0.8, isShadow ? 'rgba(126, 34, 206, 0.45)' : 'rgba(34, 211, 238, 0.5)');
    dg.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(0, 0, domeR, 0, Math.PI * 2);
    ctx.fill();

    // Crisscrossing wind-needle vortex rings
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate(time * 8 + (k * Math.PI) / 4);
      ctx.strokeStyle = isShadow ? '#f5d0fe' : '#ffffff';
      ctx.lineWidth = (1 - fadeT) * 5 + 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, domeR * 0.94, domeR * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  ctx.globalAlpha = alpha;

  // Outer supersonic wind-blur halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.38);
  halo.addColorStop(0, isShadow ? 'rgba(232, 121, 249, 0.6)' : 'rgba(224, 242, 254, 0.72)');
  halo.addColorStop(0.6, isShadow ? 'rgba(109, 40, 217, 0.34)' : 'rgba(34, 211, 238, 0.38)');
  halo.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
  ctx.fill();

  // High-speed motion-blur slicing ring
  ctx.strokeStyle = isShadow ? 'rgba(216, 180, 254, 0.55)' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = Math.max(4, r * 0.08);
  ctx.setLineDash([r * 0.55, r * 0.25]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.06, time * 24, time * 24 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 COLOSSAL curved spinning shuriken blades!
  const bladeScale = hp.phase === 'charge' ? 0.35 + chargeT * 0.65 : 1;
  ctx.save();
  ctx.rotate(time * (hp.phase === 'charge' ? 14 : 24));
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const bl = r * 1.24 * bladeScale;
    const bw = r * 0.34 * bladeScale;

    if (isShadow) {
      ctx.fillStyle = '#140c29';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = Math.max(2.5, r * 0.03);
      ctx.beginPath();
      ctx.moveTo(r * 0.22, -bw * 0.38);
      ctx.quadraticCurveTo(bl * 0.68, -bw * 0.95, bl, 0);
      ctx.quadraticCurveTo(bl * 0.58, bw * 0.22, r * 0.22, bw * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Translucent howling white-cyan wind blades!
      const bg = ctx.createLinearGradient(r * 0.2, 0, bl, 0);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.55, 'rgba(224, 242, 254, 0.92)');
      bg.addColorStop(1, 'rgba(56, 189, 248, 0.65)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(r * 0.22, -bw * 0.48);
      ctx.quadraticCurveTo(bl * 0.65, -bw * 1.08, bl, -bw * 0.08);
      ctx.quadraticCurveTo(bl * 0.72, bw * 0.42, r * 0.22, bw * 0.42);
      ctx.closePath();
      ctx.fill();

      // Inner razor edge highlight
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, r * 0.025);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Dense glowing Rasengan / Shadow Chakra hub in center
  const hubR = r * 0.46;
  const hg = ctx.createRadialGradient(0, 0, hubR * 0.08, 0, 0, hubR * 1.15);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.4, isShadow ? '#f5d0fe' : '#e0f2fe');
  hg.addColorStop(0.75, isShadow ? '#a855f7' : '#22d3ee');
  hg.addColorStop(1, isShadow ? '#4c1d95' : '#0284c7');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();

  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate(-time * 20 + (k * Math.PI) / 4);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, hubR * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, hubR * 0.85, hubR * 0.34, 0, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * ICHIGO'S MUGETSU (Hắc Nguyệt: Mugetsu — Final Getsuga Tensho!):
 * Towering pitch-black spiritual eclipse cleave rimmed with searing blood-crimson reiatsu across 60m!
 */
function drawColossalMugetsu(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  launchX: number,
  orbX: number,
  orbY: number,
  radius: number,
  chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number
): void {
  ctx.globalAlpha = alpha;
  const r = Math.max(28, radius * (hp.phase === 'fade' ? fadeScale : 1));

  if (hp.phase === 'charge') {
    // Towering dark reiatsu pillar compressing into a blazing crimson slit
    const colW = (1.2 - chargeT * 0.85) * 90;
    const pg = ctx.createLinearGradient(orbX - colW, orbY, orbX + colW, orbY);
    pg.addColorStop(0, 'rgba(159, 18, 57, 0)');
    pg.addColorStop(0.3, 'rgba(225, 29, 72, 0.72)');
    pg.addColorStop(0.5, '#050208');
    pg.addColorStop(0.7, 'rgba(225, 29, 72, 0.72)');
    pg.addColorStop(1, 'rgba(159, 18, 57, 0)');
    ctx.fillStyle = pg;
    ctx.fillRect(orbX - colW, orbY - 240, colW * 2, 480);

    ctx.strokeStyle = '#ffe4e6';
    ctx.lineWidth = 3 + chargeT * 6;
    ctx.beginPath();
    ctx.moveTo(orbX, orbY - 120 * chargeT);
    ctx.lineTo(orbX, orbY + 120 * chargeT);
    ctx.stroke();
    return;
  }

  // Dark eclipse slash wake trailing from launchX to the towering crescent front!
  const startX = Math.min(launchX, orbX - 40);
  const wg = ctx.createLinearGradient(startX, orbY, orbX + r, orbY);
  wg.addColorStop(0, 'rgba(5, 2, 8, 0)');
  wg.addColorStop(0.6, 'rgba(15, 4, 18, 0.58)');
  wg.addColorStop(1, 'rgba(225, 29, 72, 0.72)');
  ctx.fillStyle = wg;
  ctx.fillRect(startX, orbY - r * 1.12, Math.max(10, orbX - startX), r * 2.24);

  const drawGiantBlade = (tx: number, bh: number, thick: number, op: number) => {
    ctx.save();
    ctx.globalAlpha *= op;
    // Outer blazing blood-crimson reiatsu halo
    ctx.fillStyle = '#ff1e56';
    ctx.beginPath();
    ctx.moveTo(tx - bh * 0.92, orbY - bh * 1.24);
    ctx.quadraticCurveTo(tx + bh * 0.62, orbY, tx - bh * 0.92, orbY + bh * 1.24);
    ctx.quadraticCurveTo(tx - thick * 1.45, orbY, tx - bh * 0.92, orbY - bh * 1.24);
    ctx.closePath();
    ctx.fill();

    // Pitch-black Mugetsu void crescent body!
    ctx.fillStyle = '#040107';
    ctx.beginPath();
    ctx.moveTo(tx - bh * 0.78, orbY - bh * 1.14);
    ctx.quadraticCurveTo(tx + bh * 0.42, orbY, tx - bh * 0.78, orbY + bh * 1.14);
    ctx.quadraticCurveTo(tx - thick * 1.02, orbY, tx - bh * 0.78, orbY - bh * 1.14);
    ctx.closePath();
    ctx.fill();

    // Searing white-rose cutting spine
    ctx.strokeStyle = '#ffe4e6';
    ctx.lineWidth = Math.max(3, bh * 0.042);
    ctx.beginPath();
    ctx.moveTo(tx - bh * 0.82, orbY - bh * 1.14);
    ctx.quadraticCurveTo(tx + bh * 0.48, orbY, tx - bh * 0.82, orbY + bh * 1.14);
    ctx.stroke();
    ctx.restore();
  };

  drawGiantBlade(orbX - r * 0.45, r * 0.92, r * 0.52, 0.42);
  drawGiantBlade(orbX + r * 0.42, r * 1.08, r * 0.68, 1);

  // Diagonal secondary X-cross getsuga energy slash gleaming across the core
  ctx.save();
  ctx.translate(orbX + r * 0.1, orbY);
  ctx.rotate(Math.sin(time * 8) * 0.08);
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = Math.max(3, r * 0.05);
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r * 0.68);
  ctx.lineTo(r * 0.68, r * 0.68);
  ctx.moveTo(-r * 0.72, r * 0.68);
  ctx.lineTo(r * 0.68, -r * 0.68);
  ctx.stroke();
  ctx.restore();

  // Crackling black-crimson lightning bolts
  for (let b = 0; b < 4; b++) {
    const sy = orbY + ((b - 1.5) / 1.5) * r * 0.82;
    drawHakiLightning(ctx, orbX + r * 0.35, sy, orbX - r * 0.9, sy + Math.sin(time * 20 + b) * 45, time + b * 2, 6);
  }

  if (hp.phase === 'fade') {
    ctx.strokeStyle = '#ff1e56';
    ctx.lineWidth = (1 - fadeT) * 10 + 2;
    ctx.beginPath();
    ctx.arc(orbX, orbY, radius * (0.75 + fadeT * 1.35), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Thợ Sửa Ống's colossal blazing Super Star Fireball! */
function drawFireStarUltimate(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  orbX: number,
  orbY: number,
  radius: number,
  _chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number
): void {
  ctx.globalAlpha = alpha;
  const r = Math.max(24, radius * (hp.phase === 'fade' ? fadeScale : 1));
  ctx.save();
  ctx.translate(orbX, orbY);

  const g = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.08, 0, 0, r * 1.42);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.32, '#fef08a');
  g.addColorStop(0.62, '#f97316');
  g.addColorStop(0.84, '#dc2626');
  g.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
  ctx.fill();

  // Solar flame petals
  ctx.save();
  ctx.rotate(time * 10);
  ctx.fillStyle = '#fb923c';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(r * 0.65, -r * 0.24);
    ctx.lineTo(r * 1.24, 0);
    ctx.lineTo(r * 0.65, r * 0.24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Bright orbiting Super Stars
  for (let s = 0; s < 5; s++) {
    const a = -time * 5 + (s * Math.PI * 2) / 5;
    const sx = Math.cos(a) * r * 1.05;
    const sy = Math.sin(a) * r * 1.05;
    const sr = Math.max(10, r * 0.18);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 6 + s);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const ra = (p * Math.PI) / 5;
      const rr = p % 2 === 0 ? sr : sr * 0.45;
      if (p === 0) ctx.moveTo(Math.cos(ra) * rr, Math.sin(ra) * rr);
      else ctx.lineTo(Math.cos(ra) * rr, Math.sin(ra) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  if (hp.phase === 'fade') {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = (1 - fadeT) * 10 + 2;
    ctx.beginPath();
    ctx.arc(orbX, orbY, radius * (0.75 + fadeT * 1.35), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Thợ Mỏ Kim Cương's colossal rotating faceted Diamond Meteor! */
function drawDiamondQuakeUltimate(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  orbX: number,
  orbY: number,
  radius: number,
  _chargeT: number,
  fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number
): void {
  ctx.globalAlpha = alpha;
  const r = Math.max(24, radius * (hp.phase === 'fade' ? fadeScale : 1));
  ctx.save();
  ctx.translate(orbX, orbY);

  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.4);
  g.addColorStop(0, 'rgba(207, 250, 254, 0.9)');
  g.addColorStop(0.55, 'rgba(34, 211, 238, 0.55)');
  g.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Giant faceted rotating diamond crystal
  ctx.rotate(time * 5.2);
  ctx.fillStyle = '#06b6d4';
  ctx.strokeStyle = '#ecfeff';
  ctx.lineWidth = Math.max(3, r * 0.04);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r * 1.04 : r * 0.86;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner bright crystal facets
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r * 0.72);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.42);
  ctx.lineTo(r * 0.36, 0);
  ctx.lineTo(0, r * 0.12);
  ctx.lineTo(-r * 0.36, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  if (hp.phase === 'fade') {
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = (1 - fadeT) * 10 + 2;
    ctx.beginPath();
    ctx.arc(orbX, orbY, radius * (0.75 + fadeT * 1.35), 0, Math.PI * 2);
    ctx.stroke();
  }
}
