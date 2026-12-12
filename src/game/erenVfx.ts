/**
 * Self-contained Attack on Titan visual effects & Titan body renderers strictly for
 * the Eren Yeager skin (`skin.variant === 'eren'`).
 * Zero impact on any other character or skin.
 *
 * Includes:
 *  - `[F]` ODM Gear Dash-Slash & Return (`drawErenOdmSlash`)
 *  - `[Q]` Titan Transformation Explosion (`drawErenTitanExplosion`)
 *  - `[Q]` Attack Titan / Titan Tiến Công 3.5x giant form (`drawAttackTitanForm`)
 *  - `[B]` Founding Titan / Titan Thủy Tổ colossal skeleton form (`drawFoundingTitanForm`)
 */

import { drawPixelCharacter, type PixelAnimState } from './pixelCharacter';
import type { CubeSkin, HollowPurpleState, KamehamehaState } from './types';

function drawJaggedLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segments: number,
  amp: number,
  seed: number
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < segments; i++) {
    const u = i / segments;
    const taper = Math.sin(u * Math.PI);
    const jitter = Math.sin(seed * 17.3 + i * 6.7) * amp * taper;
    ctx.lineTo(x0 + dx * u + nx * jitter, y0 + dy * u + ny * jitter);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/**
 * `[F]` Chém Bộ Cơ Động (ODM Gear Slash):
 * Eren shoots twin steel grapple cables forward, zips rapidly across the 20m corridor
 * with pressurized gas jets and fluttering Survey Corps cloak, executes a fierce spinning
 * twin-blade whirlwind slash, then reels cleanly back to his running position!
 */
export function drawErenOdmSlash(
  ctx: CanvasRenderingContext2D,
  beam: KamehamehaState,
  startX: number,
  endX: number,
  originY: number,
  centerY: number,
  halfH: number,
  time: number,
  fadeScale: number,
  skin: CubeSkin,
  isGiantTitanActive: boolean
): void {
  const dur = Math.max(0.05, beam.duration);
  const progress = Math.max(0, Math.min(1, beam.elapsed / dur));
  const homeX = startX - 22;
  const homeY = originY;
  const reachX = Math.max(startX + 48, endX - 28);
  const dashMidY = centerY - 6;

  // 3-phase zip choreography:
  //   0.00..0.42: zip forward with ODM gas thrust
  //   0.42..0.68: Beyblade whirlwind multi-slash at front target zone
  //   0.68..1.00: reel smoothly straight back to player origin
  let dashX = homeX;
  let dashY = homeY;
  let phase: 'out' | 'spin' | 'return' = 'out';
  let localT = 0;

  if (progress < 0.42) {
    phase = 'out';
    localT = progress / 0.42;
    const ease = 1 - Math.pow(1 - localT, 2.4);
    dashX = homeX + (reachX - homeX) * ease;
    dashY = homeY + (dashMidY - homeY) * ease - Math.sin(localT * Math.PI) * 26;
  } else if (progress < 0.68) {
    phase = 'spin';
    localT = (progress - 0.42) / 0.26;
    const sweep = Math.sin(localT * Math.PI * 2) * 34;
    dashX = reachX - 18 + sweep;
    dashY = dashMidY - Math.sin(localT * Math.PI) * 18;
  } else {
    phase = 'return';
    localT = (progress - 0.68) / 0.32;
    const ease = localT * localT * (3 - 2 * localT);
    dashX = reachX + (homeX - reachX) * ease;
    dashY = dashMidY + (homeY - dashMidY) * ease - Math.sin(localT * Math.PI) * 24;
  }

  const corridorMaxX = phase === 'out' ? Math.max(startX + 40, dashX + 44) : endX;
  const trailAlpha = phase === 'return' ? Math.max(0.18, 1 - localT * 0.78) : 0.92;

  ctx.save();

  // 1. Subtle wind-slipstream & metallic emerald-silver slash corridor
  const corrGrad = ctx.createLinearGradient(homeX, centerY, corridorMaxX, centerY);
  corrGrad.addColorStop(0, `rgba(16, 185, 129, ${(0.08 * trailAlpha).toFixed(3)})`);
  corrGrad.addColorStop(0.55, `rgba(52, 211, 153, ${(0.22 * trailAlpha).toFixed(3)})`);
  corrGrad.addColorStop(0.92, `rgba(226, 232, 240, ${(0.3 * trailAlpha).toFixed(3)})`);
  corrGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = corrGrad;
  const bandH = Math.max(14, halfH * 0.85 * Math.max(0.45, fadeScale));
  ctx.beginPath();
  ctx.moveTo(homeX, centerY - bandH * 0.65);
  ctx.lineTo(corridorMaxX, centerY - bandH);
  ctx.lineTo(corridorMaxX, centerY + bandH);
  ctx.lineTo(homeX, centerY + bandH * 0.65);
  ctx.closePath();
  ctx.fill();

  // 2. Twin taut metallic steel ODM grappling hook cables + arrowhead anchor hooks!
  const drawCable = (ax: number, ay: number, bx: number, by: number, alpha: number) => {
    ctx.save();
    ctx.strokeStyle = `rgba(15, 23, 42, ${(alpha * 0.8).toFixed(3)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Steel grapple piton tip
    const ang = Math.atan2(by - ay, bx - ax);
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (phase === 'out' || phase === 'spin') {
    const hookX = Math.min(endX + 18, reachX + 58);
    drawCable(dashX + 4, dashY - 3, hookX, centerY - halfH * 0.68, 0.92);
    drawCable(dashX + 4, dashY + 5, hookX - 24, centerY + halfH * 0.48, 0.78);
    // Faint tether echo back to launch spot
    drawCable(homeX, homeY, dashX - 8, dashY + 2, 0.35);
  } else {
    // Returning: grapple cables visibly snap taut BACK toward player home spot & reel Eren home!
    drawCable(dashX - 4, dashY - 2, homeX - 10, homeY - 12, 0.95);
    drawCable(dashX - 4, dashY + 4, homeX - 10, homeY + 10, 0.85);
  }

  // 3. Lingering diagonal steel blade cross-cut scars along the sliced 20m path
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const span = Math.max(1, corridorMaxX - startX);
  const slashCount = 7;
  for (let i = 0; i < slashCount; i++) {
    const u = (i + 0.5) / slashCount;
    const sx = startX + span * u;
    if (phase === 'out' && sx > dashX + 16) continue;
    const sAlpha = trailAlpha * (0.45 + 0.4 * Math.sin(u * Math.PI));
    const slashLen = halfH * (0.72 + (i % 2) * 0.28);
    const tilt = i % 2 === 0 ? -0.68 : 0.68;
    const dx = Math.cos(tilt) * slashLen;
    const dy = Math.sin(tilt) * slashLen;

    // Outer emerald Survey Corps blade glint
    ctx.strokeStyle = `rgba(52, 211, 153, ${(sAlpha * 0.68).toFixed(3)})`;
    ctx.lineWidth = 6.5 * Math.max(0.35, fadeScale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - dx, centerY - dy);
    ctx.lineTo(sx + dx, centerY + dy);
    ctx.stroke();

    // Razor incandescent silver-white steel core
    ctx.strokeStyle = `rgba(255, 255, 255, ${(sAlpha * 0.95).toFixed(3)})`;
    ctx.lineWidth = 2.4 * Math.max(0.35, fadeScale);
    ctx.beginPath();
    ctx.moveTo(sx - dx * 0.92, centerY - dy * 0.92);
    ctx.lineTo(sx + dx * 0.92, centerY + dy * 0.92);
    ctx.stroke();
  }

  // 4. Pressurized ODM white-cyan gas exhaust trail streaming behind dashing Eren
  const gasDir = phase === 'return' ? 1 : -1;
  for (let g = 0; g < 6; g++) {
    const dist = 16 + g * 18 + ((time * 240 + g * 19) % 14);
    const gx = dashX + gasDir * dist;
    const gy = dashY + 4 + Math.sin(time * 28 + g * 2.1) * (4 + g * 1.4);
    const gr = (6 + g * 3.8) * Math.max(0.4, fadeScale);
    ctx.fillStyle = `rgba(224, 242, 254, ${((1 - g / 6) * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp thruster cone right off hip gas nozzles
  const jetLen = phase === 'spin' ? 36 : 74;
  const jetGrad = ctx.createLinearGradient(dashX, dashY + 3, dashX + gasDir * jetLen, dashY + 3);
  jetGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  jetGrad.addColorStop(0.45, 'rgba(186, 230, 253, 0.55)');
  jetGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = jetGrad;
  ctx.beginPath();
  ctx.moveTo(dashX, dashY - 3);
  ctx.lineTo(dashX + gasDir * jetLen, dashY - 12);
  ctx.lineTo(dashX + gasDir * jetLen, dashY + 18);
  ctx.lineTo(dashX, dashY + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Spinning green-silver afterimage trail + live dashing/spinning Eren sprite!
  //    (If Eren is currently in giant Attack/Founding Titan form, we render his ethereal Survey Corps clone zipping out!)
  const ghostCount = phase === 'spin' ? 2 : 3;
  for (let i = ghostCount; i >= 1; i--) {
    const gx = dashX + gasDir * i * 24;
    const gy = dashY + (phase === 'spin' ? Math.sin(time * 32 + i) * 6 : i * 2);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(phase === 'return' ? -1 : 1, 1);
    ctx.rotate(phase === 'spin' ? time * 30 - i * 0.9 : 0.42);
    ctx.globalAlpha = (0.32 / i) * (isGiantTitanActive ? 0.85 : 1);
    drawPixelCharacter(ctx, skin, 44, {
      anim: 'jump_up',
      time,
      silhouetteColor: i === 1 ? '#34d399' : '#e2e8f0',
    });
    ctx.restore();
  }

  // Subtle green wind-anchor ghost at home spot while real human Eren is zipping ahead
  if (!isGiantTitanActive) {
    ctx.save();
    ctx.translate(homeX, homeY);
    ctx.globalAlpha = 0.2 + (phase === 'return' ? localT * 0.4 : 0);
    drawPixelCharacter(ctx, skin, 44, {
      anim: 'run',
      time,
      silhouetteColor: '#10b981',
    });
    ctx.restore();
  }

  // Spinning twin-blade circular Beyblade whirlwind arcs around Eren!
  ctx.save();
  ctx.translate(dashX, dashY);
  const spinRate = phase === 'spin' ? 38 : 22;
  const arcR = phase === 'spin' ? halfH * 1.12 : 42;
  ctx.globalCompositeOperation = 'lighter';
  for (let b = 0; b < (phase === 'spin' ? 3 : 2); b++) {
    const a0 = time * spinRate + b * ((Math.PI * 2) / 3);
    const a1 = a0 + (phase === 'spin' ? Math.PI * 1.35 : Math.PI * 0.85);
    ctx.strokeStyle = b === 0 ? 'rgba(255, 255, 255, 0.96)' : 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = phase === 'spin' ? (b === 0 ? 7.5 : 5) : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arcR - b * 8, a0, a1);
    ctx.stroke();
  }

  // Draw sharp metallic twin Ultrahard Steel ODM blades protruding from Eren's hands
  ctx.globalCompositeOperation = 'source-over';
  const facing = phase === 'return' ? -1 : 1;
  ctx.scale(facing, 1);
  ctx.rotate(phase === 'spin' ? time * 34 : 0.38);

  // Back & front sleek segmented steel ODM blades
  for (let k = -1; k <= 1; k += 2) {
    ctx.save();
    ctx.rotate(k * 0.28);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, k * 6 - 3, 36, 6);
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(10, k * 6 - 2);
    ctx.lineTo(48, k * 6 - 1.5);
    ctx.lineTo(42, k * 6 + 2.5);
    ctx.lineTo(10, k * 6 + 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Live crisp Eren Yeager pixel sprite zipping & spinning!
  ctx.globalAlpha = isGiantTitanActive ? 0.92 : 1;
  drawPixelCharacter(ctx, skin, 46, {
    anim: phase === 'spin' ? 'double_jump' : 'cast',
    time,
    invincible: false,
    castStyle: 'kamehameha',
  });
  ctx.restore();

  // Front X-cross detonation flash during the peak whirlwind slice!
  if (phase === 'spin') {
    const burst = Math.sin(localT * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(reachX, centerY);
    const cr = halfH * (0.95 + burst * 0.45);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * burst).toFixed(3)})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-cr * 0.85, -cr * 0.72);
    ctx.lineTo(cr * 0.85, cr * 0.72);
    ctx.moveTo(-cr * 0.85, cr * 0.72);
    ctx.lineTo(cr * 0.85, -cr * 0.72);
    ctx.stroke();

    const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, cr * 0.8);
    fg.addColorStop(0, `rgba(255, 255, 255, ${(0.78 * burst).toFixed(3)})`);
    fg.addColorStop(0.45, `rgba(52, 211, 153, ${(0.42 * burst).toFixed(3)})`);
    fg.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, cr * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * `[Q]` Vụ Nổ Titan (Vertical Attack on Titan Golden Lightning Transformation Pillar):
 *  - Charge phase: intense hand-bite golden-emerald spark core + thin skyward lightning tether above Eren.
 *  - Blast/Fade phase: towering VERTICAL golden-amber plasma & lightning pillar erupting straight from
 *    ground zero (`orbX`) up into the sky (`y = -760`), zero horizontal forward beam sweep — immediately
 *    forging the giant invincible 3.6x Attack Titan!
 */
export function drawErenTitanExplosion(
  ctx: CanvasRenderingContext2D,
  hp: HollowPurpleState,
  launchX: number,
  orbX: number,
  _orbY: number,
  radius: number,
  chargeT: number,
  _fadeT: number,
  fadeScale: number,
  alpha: number,
  time: number,
  isColossalNuke = false
): void {
  const tick = Math.floor(time * 30);
  const cx = hp.phase === 'charge' ? launchX - 18 : orbX;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (hp.phase === 'charge') {
    const cy = -34;
    const boltAlpha = 0.48 + chargeT * 0.52;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Tight vertical amber-gold (or crimson-amber for Colossal) lightning tether descending straight onto bitten hand
    const colW = 14 + chargeT * (isColossalNuke ? 54 : 46);
    const colGrad = ctx.createLinearGradient(cx - colW, 0, cx + colW, 0);
    colGrad.addColorStop(0, isColossalNuke ? 'rgba(239, 68, 68, 0)' : 'rgba(250, 204, 21, 0)');
    colGrad.addColorStop(0.35, isColossalNuke ? `rgba(251, 146, 60, ${(0.64 * boltAlpha).toFixed(3)})` : `rgba(250, 204, 21, ${(0.58 * boltAlpha).toFixed(3)})`);
    colGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.96 * boltAlpha).toFixed(3)})`);
    colGrad.addColorStop(0.65, isColossalNuke ? `rgba(239, 68, 68, ${(0.64 * boltAlpha).toFixed(3)})` : `rgba(245, 158, 11, ${(0.58 * boltAlpha).toFixed(3)})`);
    colGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = colGrad;
    ctx.fillRect(cx - colW, -720, colW * 2, 730);

    for (let b = 0; b < 3; b++) {
      const offX = (b - 1) * (16 + chargeT * 22);
      ctx.strokeStyle = b === 1 ? '#ffffff' : isColossalNuke ? '#fb923c' : '#fde047';
      ctx.lineWidth = b === 1 ? 5 : 2.8;
      drawJaggedLightning(ctx, cx + offX * 1.25, -720, cx + offX * 0.18, 0, 12, 22 + chargeT * 16, tick + b * 5.1);
    }

    // Hand-bite spark core
    const sparkR = 24 + chargeT * 68;
    const sg = ctx.createRadialGradient(cx, cy, 4, cx, cy, sparkR);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.32, isColossalNuke ? '#fb923c' : '#fef08a');
    sg.addColorStop(0.66, isColossalNuke ? 'rgba(239, 68, 68, 0.62)' : 'rgba(245, 158, 11, 0.58)');
    sg.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx, cy, sparkR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(254, 240, 138, ${boltAlpha.toFixed(3)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, -2, sparkR * 1.35, 12 + chargeT * 14, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  // --- RELEASE / FADE: Towering VERTICAL Titan Transformation Pillar right at ground zero (`cx`) ---
  const pillarR = Math.max(24, radius * fadeScale * (isColossalNuke ? 1.18 : 1));
  const topY = -760;
  const heightSpan = 770;
  const animT = Math.min(1, (hp.elapsed - hp.chargeDuration) / Math.max(0.05, hp.activeEnd - hp.chargeDuration));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Wide radiant vertical plasma column rising straight to the heavens
  const colGrad = ctx.createLinearGradient(cx - pillarR * 1.25, 0, cx + pillarR * 1.25, 0);
  colGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
  colGrad.addColorStop(0.18, isColossalNuke ? 'rgba(239, 68, 68, 0.62)' : 'rgba(245, 158, 11, 0.56)');
  colGrad.addColorStop(0.35, isColossalNuke ? 'rgba(251, 146, 60, 0.9)' : 'rgba(250, 204, 21, 0.86)');
  colGrad.addColorStop(0.5, 'rgba(255, 254, 240, 0.98)');
  colGrad.addColorStop(0.65, isColossalNuke ? 'rgba(251, 146, 60, 0.9)' : 'rgba(250, 204, 21, 0.86)');
  colGrad.addColorStop(0.82, isColossalNuke ? 'rgba(239, 68, 68, 0.62)' : 'rgba(245, 158, 11, 0.56)');
  colGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = colGrad;
  ctx.fillRect(cx - pillarR * 1.25, topY, pillarR * 2.5, heightSpan);

  // Blinding inner white pillar core
  const innerW = pillarR * 0.42;
  const coreGrad = ctx.createLinearGradient(cx - innerW, 0, cx + innerW, 0);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  coreGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.96)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(cx - innerW, topY, innerW * 2, heightSpan);

  // 2. Vertical upward-shooting plasma streaks climbing straight up!
  for (let i = 0; i < 10; i++) {
    const lane = ((i + 0.5) / 10) * 2 - 1;
    const lx = cx + lane * pillarR * 0.72;
    const segY = -((time * 1350 + i * 145) % 680);
    const segLen = 95 + (i % 3) * 65;
    ctx.strokeStyle =
      i % 4 === 0
        ? isColossalNuke
          ? 'rgba(251, 146, 60, 0.86)'
          : 'rgba(110, 231, 183, 0.78)'
        : 'rgba(255, 255, 255, 0.84)';
    ctx.lineWidth = (i % 3 === 0 ? 4.2 : 2.2) * fadeScale;
    ctx.beginPath();
    ctx.moveTo(lx, Math.min(4, segY));
    ctx.lineTo(lx, Math.max(topY, segY - segLen));
    ctx.stroke();
  }

  // 3. Five fierce jagged sky-to-ground lightning bolts splitting around the vertical blast
  for (let b = 0; b < 5; b++) {
    const off = (b - 2) * pillarR * 0.34;
    ctx.strokeStyle =
      b === 2 ? '#ffffff' : b % 2 === 0 ? '#fde047' : isColossalNuke ? '#ef4444' : '#6ee7b7';
    ctx.lineWidth = (b === 2 ? 6.5 : 3.2) * fadeScale;
    drawJaggedLightning(
      ctx,
      cx + off * 1.15,
      topY,
      cx + off * 0.45,
      2,
      14,
      (22 + (b % 2) * 14) * fadeScale,
      tick * 1.2 + b * 6.3
    );
  }

  // 4. Vertical rising horizontal compression shock-rings climbing up the lightning pillar
  for (let k = 0; k < 4; k++) {
    const ringProg = (animT * 1.8 + k * 0.25) % 1;
    const ry = -24 - ringProg * 540;
    const rw = pillarR * (0.92 + (1 - ringProg) * 0.38);
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : isColossalNuke ? 'rgba(251, 146, 60, 0.82)' : 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = (5.5 - k * 0.8) * fadeScale;
    ctx.beginPath();
    ctx.ellipse(cx, ry, rw, Math.max(10, rw * 0.22), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Ground-zero incandescent Titan ignition dome + wide floor quake wave
  const domeR = pillarR * (isColossalNuke ? 1.65 : 1.38);
  const dg = ctx.createRadialGradient(cx, -8, 8, cx, -8, domeR);
  dg.addColorStop(0, '#ffffff');
  dg.addColorStop(0.28, isColossalNuke ? '#fed7aa' : '#fef08a');
  dg.addColorStop(0.62, isColossalNuke ? 'rgba(239, 68, 68, 0.72)' : 'rgba(245, 158, 11, 0.64)');
  dg.addColorStop(1, 'rgba(180, 83, 9, 0)');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(cx, -8, domeR, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isColossalNuke ? `rgba(251, 146, 60, ${(0.9 * alpha).toFixed(3)})` : `rgba(254, 240, 138, ${(0.88 * alpha).toFixed(3)})`;
  ctx.lineWidth = 4.5 * fadeScale;
  ctx.beginPath();
  ctx.ellipse(cx, -2, pillarR * (1.1 + animT * 0.75), Math.max(10, 24 * fadeScale), 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // 6. Billowing hot white-ivory Titan steam plume erupting outward & skyward from ground zero!
  ctx.save();
  const steamCount = isColossalNuke ? 16 : 12;
  for (let i = 0; i < steamCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const py = -18 - tier * 76 - ((time * 180 + i * 27) % 54);
    const px = cx + side * (pillarR * (0.55 + (tier % 3) * 0.22) + animT * 42);
    const pr = (26 + (i % 3) * 16) * Math.max(0.42, fadeScale);
    ctx.fillStyle =
      isColossalNuke && i % 3 === 0
        ? `rgba(251, 146, 60, ${(0.32 * alpha).toFixed(3)})`
        : `rgba(255, 251, 235, ${(0.34 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

/**
 * `[Q]` Titan Tiến Công (Attack Titan — 3.5x taller than normal human Eren, ~156px tall!).
 * Anchored cleanly with feet flush on `-player.y`, heavy stomping muscular run cycle,
 * glowing emerald eyes, pointed elf ears, exposed sharp lipless Titan grin, glowing muscle
 * striations, hot rising white Titan steam, and crackling golden transformation lightning!
 */
export function drawAttackTitanForm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  playerY: number,
  baseSize: number,
  anim: PixelAnimState,
  time: number,
  timeLeft: number,
  totalDuration: number,
  flashWhite: boolean,
  isWarHammerCasting = false
): void {
  const elapsed = Math.max(0, totalDuration - timeLeft);
  // Dramatic growth eruption on entry (0..0.28s), smooth steam shrink on exit (last 0.65s)
  const enterT = Math.min(1, elapsed / 0.28);
  const enterEase = 1 - Math.pow(1 - enterT, 3);
  const exitT = timeLeft < 0.65 ? Math.max(0, timeLeft / 0.65) : 1;
  const warnBlink = timeLeft < 1.8 && Math.floor(time * 14) % 2 === 0;

  // Target visual height: 3.6x normal human character (158px when baseSize = 44px)
  const titanScale = 3.6 * (0.38 + 0.62 * enterEase) * (0.42 + 0.58 * exitT);
  const totalH = baseSize * titanScale;
  const u = totalH / 160; // Normalized 160-unit tall heroic Attack Titan rig

  // Heavy thunderous running cadence
  const strideFreq = anim === 'run' ? 8.8 : 2.8;
  const phase = time * strideFreq;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);
  const stompBob = anim === 'run' ? Math.abs(sinP) * -8 : anim === 'duck' ? 28 : Math.sin(time * 4) * -3;
  const duckCompress = anim === 'duck' ? 0.72 : 1;
  const isCast = anim === 'cast';

  ctx.save();
  ctx.translate(sx, -playerY);

  // Ground titan stomp shadow & glowing golden-emerald shock pad
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 18, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 54 * u, 10 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = warnBlink ? 'rgba(255,255,255,0.5)' : 'rgba(250, 204, 21, 0.42)';
  ctx.fillRect(-48 * u, -2, 96 * u, 4.5);
  ctx.restore();

  // Rising hot white-ivory Titan steam clouds behind & off shoulders
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const life = (time * 0.9 + i * 0.13) % 1;
    const px = (-34 + (i % 4) * 22) * u - life * 28 * u;
    const py = (-28 - i * 13) * u - life * 48 * u;
    const pr = (9 + life * 17) * u;
    ctx.fillStyle = `rgba(248, 250, 252, ${((1 - life) * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle emerald-gold invincible aura envelope
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraG = ctx.createRadialGradient(0, -82 * u, 12 * u, 0, -82 * u, 96 * u);
  auraG.addColorStop(0, warnBlink ? 'rgba(255, 255, 255, 0.42)' : 'rgba(74, 222, 128, 0.24)');
  auraG.addColorStop(0.55, 'rgba(250, 204, 21, 0.16)');
  auraG.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = auraG;
  ctx.beginPath();
  ctx.ellipse(0, -82 * u, 86 * u, 102 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- TITAN RIG (160 units tall, feet at y = 0, head top at y = -160) ---
  ctx.save();
  ctx.scale(u, u * duckCompress);
  if (warnBlink) ctx.globalAlpha = 0.78;

  const skinBase = flashWhite ? '#ffffff' : '#e4b79b';
  const skinLit = flashWhite ? '#ffffff' : '#f4cfb6';
  const skinShade = flashWhite ? '#f1f5f9' : '#b78165';
  const skinDeep = flashWhite ? '#e2e8f0' : '#8b5740';
  const muscle = flashWhite ? '#fef08a' : '#b91c1c';
  const hairMain = flashWhite ? '#ffffff' : '#26170f';
  const hairShade = flashWhite ? '#cbd5e1' : '#140b07';
  const ink = '#090608';

  const drawLimb = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    w0: number,
    w1: number,
    fill: string
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
    ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
    ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.stroke();
  };

  const hipY = -66 + stompBob;
  const shoulderY = -124 + stompBob;
  const torsoLean = anim === 'run' ? 10 : isCast ? 14 : 4;

  // Back leg
  const bHipX = -6;
  const bKneeX = bHipX - sinP * 22 + 8;
  const bKneeY = hipY + 34 - Math.max(0, -cosP) * 10;
  const bFootX = bHipX - sinP * 34;
  const bFootY = anim === 'run' ? Math.min(0, cosP * 14) : -2;
  drawLimb(bHipX, hipY, bKneeX, bKneeY, 13, 10.5, skinShade);
  drawLimb(bKneeX, bKneeY, bFootX, bFootY - 6, 10, 7.5, skinDeep);
  // Back foot
  ctx.fillStyle = skinDeep;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bFootX - 9, bFootY - 10, 26, 10, 3);
  ctx.fill();
  ctx.stroke();

  // Back muscular arm (swings opposite front leg, lunges back during punch)
  const bShX = -4 + torsoLean;
  const bElbX = bShX + (isCast ? -24 : sinP * 22 - 4);
  const bElbY = shoulderY + 26;
  const bHandX = bElbX + (isCast ? -10 : sinP * 16 + 10);
  const bHandY = bElbY + 20 - (isCast ? 14 : Math.max(0, sinP) * 14);
  drawLimb(bShX, shoulderY + 4, bElbX, bElbY, 11, 9, skinShade);
  drawLimb(bElbX, bElbY, bHandX, bHandY, 8.5, 7, skinDeep);
  ctx.beginPath();
  ctx.arc(bHandX, bHandY, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = skinShade;
  ctx.fill();
  ctx.stroke();

  // Sculpted towering bare muscular Titan torso (V-tapered broad shoulders & ripped abs!)
  ctx.beginPath();
  ctx.moveTo(-22 + torsoLean, shoulderY);
  ctx.quadraticCurveTo(2 + torsoLean, shoulderY - 8, 28 + torsoLean, shoulderY + 2);
  ctx.lineTo(18 + torsoLean * 0.4, hipY + 4);
  ctx.lineTo(-18 + torsoLean * 0.3, hipY + 4);
  ctx.closePath();
  const torsoGrad = ctx.createLinearGradient(-24, shoulderY, 32, hipY);
  torsoGrad.addColorStop(0, skinShade);
  torsoGrad.addColorStop(0.55, skinBase);
  torsoGrad.addColorStop(1, skinLit);
  ctx.fillStyle = torsoGrad;
  ctx.fill();
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Bold sculpted pectoral, ribcage, and 6-pack abs shading lines + exposed crimson muscle striations
  if (!flashWhite) {
    ctx.strokeStyle = skinDeep;
    ctx.lineWidth = 2.2;
    // Pecs
    ctx.beginPath();
    ctx.moveTo(-4 + torsoLean, shoulderY + 20);
    ctx.quadraticCurveTo(10 + torsoLean, shoulderY + 24, 24 + torsoLean, shoulderY + 18);
    ctx.moveTo(8 + torsoLean, shoulderY + 6);
    ctx.lineTo(6 + torsoLean * 0.5, hipY - 4);
    ctx.stroke();
    // Glowing subtle crimson-amber muscle fiber striations along ribs & neck
    ctx.strokeStyle = muscle;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-14 + torsoLean * 0.7, shoulderY + 28);
    ctx.lineTo(-2 + torsoLean * 0.7, shoulderY + 32);
    ctx.moveTo(-13 + torsoLean * 0.6, shoulderY + 36);
    ctx.lineTo(-2 + torsoLean * 0.6, shoulderY + 40);
    ctx.moveTo(2 + torsoLean * 0.6, shoulderY + 30);
    ctx.lineTo(14 + torsoLean * 0.6, shoulderY + 30);
    ctx.moveTo(2 + torsoLean * 0.5, shoulderY + 40);
    ctx.lineTo(14 + torsoLean * 0.5, shoulderY + 40);
    ctx.stroke();
  }

  // Front muscular leg
  const fHipX = 6;
  const fKneeX = fHipX + sinP * 24 + 12;
  const fKneeY = hipY + 34 - Math.max(0, cosP) * 12;
  const fFootX = fHipX + sinP * 36 + 2;
  const fFootY = anim === 'run' ? Math.min(0, -cosP * 14) : 0;
  drawLimb(fHipX, hipY, fKneeX, fKneeY, 14, 11.5, skinBase);
  drawLimb(fKneeX, fKneeY, fFootX, fFootY - 6, 11, 8, skinLit);
  ctx.fillStyle = skinBase;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(fFootX - 10, fFootY - 11, 29, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Neck + muscular trapezius tendons
  drawLimb(torsoLean + 2, shoulderY + 2, torsoLean + 12, shoulderY - 16, 12, 9.5, skinShade);

  // --- ICONIC ATTACK TITAN (TITAN TIẾN CÔNG) HEAD ---
  const hx = torsoLean + 14;
  const hy = shoulderY - 26;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(anim === 'run' ? 0.12 : 0.04);

  // Flowing wild long dark-brown Attack Titan hair billowing violently left behind skull!
  const hairWave = Math.sin(time * 15) * 4;
  ctx.fillStyle = hairShade;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-6, -16);
  ctx.bezierCurveTo(-28, -18, -42, -4 + hairWave, -50, 12 + hairWave);
  ctx.lineTo(-32, 8 + hairWave * 0.6);
  ctx.lineTo(-42, 22 - hairWave * 0.5);
  ctx.lineTo(-18, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp angular Titan face & skull
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(14, -14);
  ctx.lineTo(20, -2);
  ctx.lineTo(25, 4); // nose
  ctx.lineTo(21, 9);
  ctx.lineTo(22, 18); // fierce squared jaw
  ctx.lineTo(6, 22);
  ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.fillStyle = skinLit;
  ctx.fill();
  ctx.stroke();

  // Exposed crimson cheek muscle tendons (iconic Attack Titan lipless jaw!)
  if (!flashWhite) {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(-4, 7);
    ctx.lineTo(22, 8);
    ctx.lineTo(21, 18);
    ctx.lineTo(4, 19);
    ctx.closePath();
    ctx.fill();

    // Jagged grinning rows of sharp exposed ivory Titan teeth!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(21, 9.5);
    ctx.lineTo(20, 16.5);
    ctx.lineTo(2, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090608';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(1, 12.8);
    ctx.lineTo(20.5, 13);
    for (let tx = 4; tx <= 18; tx += 3.6) {
      ctx.moveTo(tx, 9.2);
      ctx.lineTo(tx, 16.2);
    }
    ctx.stroke();
  }

  // Pointed elf-like Attack Titan ear
  ctx.fillStyle = skinBase;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-22, -7);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Blazing fierce EMERALD-GREEN Titan eye with light streak!
  ctx.fillStyle = '#05080a';
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(19, -2);
  ctx.lineTo(17, 3);
  ctx.lineTo(6, 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.ellipse(13.5, -0.5, 3.8, 2.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(14.2, -0.7, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Trailing glowing emerald eye-light flare
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(14, -0.5);
  ctx.lineTo(-14, -6 + hairWave * 0.2);
  ctx.stroke();
  ctx.restore();

  // Wild spiky dark-brown Attack Titan hair crown & bangs framing eye
  ctx.fillStyle = hairMain;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-17, 2);
  ctx.lineTo(-28, -8);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-22, -24);
  ctx.lineTo(-4, -22);
  ctx.lineTo(4, -31);
  ctx.lineTo(14, -22);
  ctx.lineTo(24, -18);
  ctx.lineTo(17, -10);
  ctx.lineTo(24, -4);
  ctx.lineTo(10, -9);
  ctx.lineTo(2, -3);
  ctx.lineTo(-3, -11);
  ctx.lineTo(-12, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front colossal muscular arm + clenched punching fist!
  const fShX = -2 + torsoLean;
  const fElbX = fShX + (isCast ? 24 : -sinP * 20 - 8);
  const fElbY = shoulderY + (isCast ? 10 : 28);
  const fHandX = fElbX + (isCast ? 36 : -sinP * 18 + 20);
  const fHandY = fElbY + (isCast ? -6 : 16 - Math.max(0, -sinP) * 18);
  drawLimb(fShX, shoulderY + 6, fElbX, fElbY, 12.5, 10, skinBase);
  drawLimb(fElbX, fElbY, fHandX, fHandY, 9.8, 8, skinLit);
  // Clenched fist with hardened War Hammer crystal (during [F]) or golden knuckle glint
  ctx.beginPath();
  ctx.arc(fHandX, fHandY, isWarHammerCasting ? 14.5 : 11.5, 0, Math.PI * 2);
  ctx.fillStyle = isWarHammerCasting ? '#e0f2fe' : isCast ? '#fef08a' : skinLit;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = isWarHammerCasting ? '#0284c7' : ink;
  ctx.stroke();

  if (isWarHammerCasting) {
    // Hardened War Hammer Titan pale-ivory crystalline spike jutting from Attack Titan's knuckle!
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(fHandX - 4, fHandY - 12);
    ctx.lineTo(fHandX + 24, fHandY - 4);
    ctx.lineTo(fHandX + 8, fHandY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Subtle crackling golden transformation sparks crawling across shoulders & fists
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tick = Math.floor(time * 20);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
  ctx.lineWidth = 2.0;
  drawJaggedLightning(ctx, -18, shoulderY, 22, hipY + 10, 5, 9, tick + 1.2);
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
  drawJaggedLightning(ctx, fShX, shoulderY, fHandX, fHandY, 4, 7, tick + 4.7);
  ctx.restore();

  ctx.restore(); // end u-scaled rig

  // Compact crisp diegetic countdown badge cleanly above Attack Titan's head
  if (timeLeft > 0.05) {
    const labelY = -totalH * duckCompress - 18;
    const barW = 92;
    const frac = Math.max(0, Math.min(1, timeLeft / Math.max(0.1, totalDuration)));
    ctx.save();
    ctx.fillStyle = 'rgba(5, 10, 20, 0.82)';
    ctx.fillRect(-barW * 0.5, labelY - 12, barW, 14);
    ctx.fillStyle = warnBlink ? '#ffffff' : '#facc15';
    ctx.fillRect(-barW * 0.5 + 1.5, labelY - 2.5, (barW - 3) * frac, 2.5);
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warnBlink ? '#ffffff' : '#86efac';
    ctx.fillText(`TITAN ${timeLeft.toFixed(1)}s`, 0, labelY - 6.5);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * `[B]` Rung Chấn & Tọa Độ (Rumbling Sky, Luminous Paths Tree of Light & March of the Wall Titans):
 * Rendered behind the world layer while Eren is transformed into Titan Thủy Tổ so the entire horizon
 * transforms into the crimson-amber apocalyptic Rumbling & the glowing Coordinate heavens!
 */
interface RumblingGradCache {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  gy: number;
  skyWash: CanvasGradient;
  treeGlow: CanvasGradient;
  trunkGrad: CanvasGradient;
  steamBank: CanvasGradient;
}

let rumblingGradCache: RumblingGradCache | null = null;
const PATHS_BRANCH_OFFSETS = [-145, -96, -52, 0, 54, 102, 152] as const;

function getRumblingGradients(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundScreenY: number
): RumblingGradCache {
  if (
    rumblingGradCache &&
    rumblingGradCache.ctx === ctx &&
    rumblingGradCache.w === width &&
    rumblingGradCache.h === height &&
    rumblingGradCache.gy === groundScreenY
  ) {
    return rumblingGradCache;
  }
  const treeX = width * 0.56;
  const trunkBotY = groundScreenY * 0.72;
  const trunkTopY = groundScreenY * 0.14;
  const glowR = Math.min(width, height) * 0.34;

  const skyWash = ctx.createLinearGradient(0, 0, 0, groundScreenY);
  skyWash.addColorStop(0, 'rgba(6, 14, 28, 0.36)');
  skyWash.addColorStop(0.52, 'rgba(92, 18, 14, 0.42)');
  skyWash.addColorStop(0.84, 'rgba(180, 56, 14, 0.48)');
  skyWash.addColorStop(1, 'rgba(245, 158, 11, 0.42)');

  const treeGlow = ctx.createRadialGradient(treeX, trunkTopY + 30, 8, treeX, trunkTopY + 30, glowR);
  treeGlow.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
  treeGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.22)');
  treeGlow.addColorStop(0.75, 'rgba(74, 222, 128, 0.12)');
  treeGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');

  const trunkGrad = ctx.createLinearGradient(treeX, trunkBotY, treeX, trunkTopY);
  trunkGrad.addColorStop(0, 'rgba(74, 222, 128, 0.08)');
  trunkGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.46)');
  trunkGrad.addColorStop(1, 'rgba(254, 249, 195, 0.62)');

  const steamBank = ctx.createLinearGradient(0, groundScreenY - 110, 0, groundScreenY);
  steamBank.addColorStop(0, 'rgba(255, 237, 213, 0)');
  steamBank.addColorStop(0.55, 'rgba(251, 146, 60, 0.24)');
  steamBank.addColorStop(1, 'rgba(254, 215, 170, 0.44)');

  rumblingGradCache = { ctx, w: width, h: height, gy: groundScreenY, skyWash, treeGlow, trunkGrad, steamBank };
  return rumblingGradCache;
}

export function drawFoundingTitanSkyAndRumbling(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundScreenY: number,
  cameraX: number,
  time: number,
  timeLeft: number,
  totalDuration: number
): void {
  const elapsed = Math.max(0, totalDuration - timeLeft);
  const enter = Math.min(1, elapsed / 0.45);
  const exit = timeLeft < 1.1 ? Math.max(0, timeLeft / 1.1) : 1;
  const master = enter * exit;
  if (master <= 0.02) return;

  const grads = getRumblingGradients(ctx, width, height, groundScreenY);

  ctx.save();
  ctx.globalAlpha = master;

  // 1. Apocalyptic crimson-amber Rumbling atmospheric horizon wash
  ctx.fillStyle = grads.skyWash;
  ctx.fillRect(0, 0, width, groundScreenY);

  // 2. Towering *Paths / Tọa Độ* luminous Tree of Light branching across the upper heavens
  const treeX = width * 0.56;
  const trunkBotY = groundScreenY * 0.72;
  const trunkTopY = groundScreenY * 0.14;
  const glowR = Math.min(width, height) * 0.34;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  ctx.fillStyle = grads.treeGlow;
  ctx.beginPath();
  ctx.arc(treeX, trunkTopY + 30, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Main shimmering luminous trunk & sweeping Coordinate light branches
  ctx.strokeStyle = grads.trunkGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(treeX, trunkBotY);
  ctx.quadraticCurveTo(treeX + Math.sin(time * 2.1) * 8, (trunkBotY + trunkTopY) * 0.5, treeX, trunkTopY);
  ctx.stroke();

  const branchScale = width >= 768 ? 1.15 : 0.78;
  for (let b = 0; b < PATHS_BRANCH_OFFSETS.length; b++) {
    const off = PATHS_BRANCH_OFFSETS[b];
    const bx = treeX + off * branchScale;
    const by = Math.max(18, trunkTopY - 36 - (b % 3) * 24 + Math.sin(time * 2.4 + b) * 5);
    ctx.strokeStyle = b % 2 === 0 ? 'rgba(224, 242, 254, 0.44)' : 'rgba(254, 240, 138, 0.38)';
    ctx.lineWidth = b === 3 ? 4 : 2.2;
    ctx.beginPath();
    ctx.moveTo(treeX, trunkTopY + 34);
    ctx.quadraticCurveTo(treeX + off * 0.4, trunkTopY - 12, bx, by);
    ctx.stroke();
  }

  // Flowing Aurora *Paths* sky ribbon drifting above the horizon
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 48) {
    const py = groundScreenY * 0.24 + Math.sin(x * 0.008 + time * 1.6) * 24 + Math.cos(x * 0.015 - time) * 10;
    if (x === 0) ctx.moveTo(x, py);
    else ctx.lineTo(x, py);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Distant Colossal Wall Titans Marching (*Đoàn Quân Rung Chấn*) in glowing billowing steam!
  const titanSpan = 132;
  const parallax = cameraX * 0.18 + time * 26;
  const startIdx = Math.floor(parallax / titanSpan) - 1;
  const count = Math.ceil(width / titanSpan) + 3;

  // Horizon steam wall behind the Colossal Titans
  ctx.fillStyle = grads.steamBank;
  ctx.fillRect(0, groundScreenY - 110, width, 110);

  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    const tx = idx * titanSpan - parallax;
    const stride = Math.sin(time * 3.8 + idx * 1.4);
    const th = 74 + (Math.abs(idx * 31) % 3) * 14;
    const ty = groundScreenY - th + Math.abs(stride) * -5;

    // Dark charred Colossal Titan silhouette
    ctx.fillStyle = 'rgba(24, 12, 16, 0.76)';
    ctx.beginPath();
    ctx.moveTo(tx - 24, ty + 18);
    ctx.lineTo(tx + 24, ty + 18);
    ctx.lineTo(tx + 17, groundScreenY);
    ctx.lineTo(tx - 17, groundScreenY);
    ctx.closePath();
    ctx.moveTo(tx + 10, ty + 9);
    ctx.arc(tx, ty + 9, 10, 0, Math.PI * 2);
    ctx.fill();
    // Heavy swinging arms
    ctx.fillRect(tx - 30, ty + 20 + stride * 4, 8, th * 0.44);
    ctx.fillRect(tx + 22, ty + 20 - stride * 4, 8, th * 0.44);

    // Molten glowing chest rib seams & blazing amber eyes
    ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
    ctx.fillRect(tx - 10, ty + 28, 20, 2.2);
    ctx.fillRect(tx - 8, ty + 35, 16, 2.2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(tx - 4, ty + 7, 2.5, 2.5);
    ctx.fillRect(tx + 2, ty + 7, 2.5, 2.5);

    // Rising billowing horizon steam puff off each Colossal Titan
    const steamY = ty - 6 - ((time * 18 + Math.abs(idx) * 11) % 18);
    ctx.fillStyle = 'rgba(255, 237, 213, 0.2)';
    ctx.beginPath();
    ctx.arc(tx - 8, steamY, 22, 0, Math.PI * 2);
    ctx.arc(tx + 14, steamY + 6, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Sky-splitting golden lightning flashes across the horizon during the first 1.25s of activation!
  if (elapsed < 1.25) {
    const boltFade = 1 - elapsed / 1.25;
    const tick = Math.floor(time * 24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = boltFade * 0.85;
    for (let b = 0; b < 3; b++) {
      const bx = width * (0.18 + b * 0.31) + Math.sin(tick + b * 3) * 16;
      ctx.strokeStyle = b === 1 ? '#ffffff' : '#fde047';
      ctx.lineWidth = b === 1 ? 4.5 : 2.8;
      drawJaggedLightning(ctx, bx, 0, bx + (b - 1) * 28, groundScreenY, 10, 26, tick + b * 7.2);
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * `[B]` Titan Thủy Tổ (Founding Titan / Doomsday Titan — SIÊU TO ~5.8x colossal skeleton!).
 * Towering arched pale-ivory cathedral ribcage sweeping dramatically skyward & behind Eren,
 * glowing segmented spine, *Paths / Tọa Độ* light threads & rotating Coordinate halo, blazing
 * crimson-amber Rumbling steam core inside ribcage, molten ground fissures, and dramatic eruption!
 */
export function drawFoundingTitanForm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  playerY: number,
  baseSize: number,
  time: number,
  timeLeft: number,
  totalDuration: number,
  flashWhite: boolean
): void {
  const elapsed = Math.max(0, totalDuration - timeLeft);
  const enterT = Math.min(1, elapsed / 0.42);
  const enterEase = 1 - Math.pow(1 - enterT, 3);
  const exitT = timeLeft < 0.85 ? Math.max(0, timeLeft / 0.85) : 1;
  const warnBlink = timeLeft < 2.2 && Math.floor(time * 14) % 2 === 0;

  // Massive ~5.9x colossal scale (~260px tall towering through the upper sky!)
  const formScale = 5.9 * (0.3 + 0.7 * enterEase) * (0.4 + 0.6 * exitT);
  const totalH = baseSize * formScale;
  const u = totalH / 260; // Normalized 260-unit colossal Founding Titan rig

  const crawlCycle = time * 4.8;
  const swayY = Math.sin(crawlCycle) * 5;

  ctx.save();
  ctx.translate(sx, -playerY);

  // 1. Ethereal *Paths / Tọa Độ* golden-cyan-emerald coordinate light pillar + spinning sacred Coordinate ring!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamW = 104 * u;
  const pathGrad = ctx.createLinearGradient(-beamW - 28 * u, 0, beamW - 28 * u, 0);
  pathGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  pathGrad.addColorStop(0.28, 'rgba(74, 222, 128, 0.2)');
  pathGrad.addColorStop(0.5, 'rgba(254, 249, 195, 0.42)');
  pathGrad.addColorStop(0.72, 'rgba(56, 189, 248, 0.2)');
  pathGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = pathGrad;
  ctx.fillRect(-beamW - 28 * u, -540 * u, beamW * 2, 545 * u);

  // Glowing Coordinate starlight filaments & rising sparks
  for (let t = -3; t <= 3; t++) {
    const tx = (-32 + t * 24) * u;
    ctx.strokeStyle = t % 2 === 0 ? 'rgba(224, 242, 254, 0.48)' : 'rgba(254, 240, 138, 0.36)';
    ctx.lineWidth = t === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(tx, -540 * u);
    ctx.lineTo(tx * 0.56, -205 * u);
    ctx.stroke();
  }

  // Rotating luminous *Paths / Tọa Độ* halo behind spine apex
  const haloX = -44 * u;
  const haloY = -220 * u;
  const haloR = 78 * u;
  ctx.save();
  ctx.translate(haloX, haloY);
  ctx.rotate(time * 0.85);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.54)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([14 * u, 8 * u]);
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(-time * 1.9);
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, haloR * 0.74, 0, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 2. Massive Rumbling ground shadow, glowing molten magma-emerald ground cracks & quake rings!
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 16, 0.6)';
  ctx.beginPath();
  ctx.ellipse(-56 * u, 3, 255 * u, 19 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = warnBlink ? 'rgba(255,255,255,0.68)' : 'rgba(250, 204, 21, 0.62)';
  ctx.fillRect(-280 * u, -3, 465 * u, 5.5);

  // Rhythmic Rumbling ground-quake shockwaves radiating forward and backward along the ground
  ctx.globalCompositeOperation = 'lighter';
  for (let q = 0; q < 2; q++) {
    const qp = (time * 1.9 + q * 0.5) % 1;
    const qr = (60 + qp * 255) * u;
    ctx.strokeStyle = `rgba(251, 146, 60, ${((1 - qp) * 0.68).toFixed(3)})`;
    ctx.lineWidth = (3.5 - qp * 2) * Math.max(0.8, u);
    ctx.beginPath();
    ctx.ellipse(-45 * u, 0, qr, 12 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Glowing earth fissures under the entire long ribcage
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
  ctx.lineWidth = 2.2;
  for (let c = 0; c < 8; c++) {
    const fx = (-255 + c * 56 + Math.sin(c * 4.1) * 12) * u;
    ctx.beginPath();
    ctx.moveTo(fx, 1);
    ctx.lineTo(fx + 16 * u, -4 * u);
    ctx.lineTo(fx + 32 * u, 3 * u);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Dense billowing crimson-amber & white Rumbling steam bank engulfing the giant elongated skeleton
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const life = (time * 0.68 + i * 0.047) % 1;
    const px = (-268 + i * 20) * u - life * 40 * u;
    const py = (-14 - (i % 5) * 28) * u - life * 64 * u;
    const pr = (18 + life * 32) * u;
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(251, 146, 60, ${((1 - life) * 0.22).toFixed(3)})`
        : `rgba(241, 245, 249, ${((1 - life) * 0.28).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- COLOSSAL FOUNDING TITAN SKELETAL RIG (260 units tall, sweeping long across -285 to +195!) ---
  ctx.save();
  ctx.scale(u, u);
  ctx.globalAlpha = warnBlink ? 0.72 : 0.94;

  const boneLit = flashWhite ? '#ffffff' : '#f5f0e6';
  const boneMid = flashWhite ? '#f8fafc' : '#d6cfc2';
  const boneDark = flashWhite ? '#e2e8f0' : '#9c9282';
  const fleshRed = flashWhite ? '#fef08a' : '#991b1b';
  const hairCol = flashWhite ? '#ffffff' : '#17100c';
  const ink = '#09070a';

  // Extended colossal Spine spline curve (from far rear tail x=-286, y=-26 sweeping across wide arch to neck x=+138, y=-146)
  const spinePt = (t: number): readonly [number, number] => {
    const p0x = -286, p0y = -26;
    const p1x = -182, p1y = -246 + swayY;
    const p2x = 18, p2y = -264 + swayY;
    const p3x = 138, p3y = -146 + swayY * 0.7;
    const mt = 1 - t;
    const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
    const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;
    return [x, y];
  };

  // Molten crimson-amber Rumbling heat core glowing inside the long cathedral ribcage!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coreG = ctx.createRadialGradient(-56, -104, 16, -56, -104, 225);
  coreG.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
  coreG.addColorStop(0.45, 'rgba(239, 68, 68, 0.22)');
  coreG.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.ellipse(-56, -104, 225, 118, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // A. Back layer of sweeping skeletal ribcage arches (15 pairs for truly long colossal scale!)
  const ribCount = 15;
  for (let i = 0; i < ribCount; i++) {
    const t = 0.05 + (i / (ribCount - 1)) * 0.87;
    const [rx, ry] = spinePt(t);
    const legCrawl = Math.sin(crawlCycle + i * 0.72) * 14;
    const footX = rx - 20 + (i - 7) * 3 + legCrawl;
    const ctrlX = rx - 62;
    const ctrlY = ry * 0.42;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(ctrlX, ctrlY, footX, -2);
    ctx.stroke();

    ctx.strokeStyle = boneDark;
    ctx.lineWidth = 6.0;
    ctx.stroke();
  }

  // B. Rear towering skeletal pelvis + crimson fleshy muscle tendons weaving beneath spine
  ctx.strokeStyle = fleshRed;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const [sx0, sy0] = spinePt(i / 24);
    if (i === 0) ctx.moveTo(sx0, sy0 + 10);
    else ctx.lineTo(sx0, sy0 + 10 + Math.sin(i * 1.4) * 3);
  }
  ctx.stroke();

  // C. Towering segmented spinal column + 24 jagged dorsal bone spikes shooting along the entire ridge!
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const [vx, vy] = spinePt(t);
    const spikeH = 14 + Math.sin(t * Math.PI) * 34;
    ctx.fillStyle = boneLit;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vx - 6.5, vy);
    ctx.lineTo(vx - 11 + t * 20, vy - spikeH);
    ctx.lineTo(vx + 6.5, vy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Thick central bone vertebrae spine beam + traveling golden Coordinate energy pulse!
  ctx.strokeStyle = ink;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const [px, py] = spinePt(i / 28);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = boneLit;
  ctx.lineWidth = 11.5;
  ctx.stroke();

  const pulsePos = (time * 1.4) % 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [pulseX, pulseY] = spinePt(pulsePos);
  const spG = ctx.createRadialGradient(pulseX, pulseY, 2, pulseX, pulseY, 36);
  spG.addColorStop(0, '#ffffff');
  spG.addColorStop(0.4, 'rgba(74, 222, 128, 0.85)');
  spG.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = spG;
  ctx.beginPath();
  ctx.arc(pulseX, pulseY, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // D. Foreground sweeping colossal ivory cathedral ribcage arches (15 sweeping arches!)
  ctx.save();
  ctx.globalAlpha = warnBlink ? 0.62 : 0.86;
  for (let i = 0; i < ribCount; i++) {
    const t = 0.05 + (i / (ribCount - 1)) * 0.87;
    const [rx, ry] = spinePt(t);
    const legCrawl = Math.cos(crawlCycle + i * 0.75) * 16;
    const footX = rx + 20 + (i - 6) * 4 + legCrawl;
    const ctrlX = rx + 58;
    const ctrlY = ry * 0.36;

    ctx.strokeStyle = ink;
    ctx.lineWidth = 11.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx, ry + 4);
    ctx.quadraticCurveTo(ctrlX, ctrlY, footX, -1);
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? boneLit : boneMid;
    ctx.lineWidth = 7.0;
    ctx.stroke();
  }
  ctx.restore();

  // E. Massive taut puppet-like bone & flesh suspension cords supporting forward torso/head
  const [apexX, apexY] = spinePt(0.68);
  const [neckCordX, neckCordY] = spinePt(0.84);
  const headX = 148;
  const headY = -124 + swayY * 0.8;
  ctx.strokeStyle = boneMid;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(apexX, apexY - 18);
  ctx.lineTo(headX + 4, headY - 12);
  ctx.moveTo(neckCordX, neckCordY - 10);
  ctx.lineTo(headX + 24, headY + 34);
  ctx.stroke();

  // F. Giant skeletal hanging arms bracing forward ahead of the torso
  const armSweep = Math.sin(crawlCycle * 1.2) * 10;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(headX - 6, headY + 18);
  ctx.lineTo(headX + 16, headY + 58 + armSweep);
  ctx.lineTo(headX + 44, headY + 94 - armSweep * 0.5);
  ctx.stroke();
  ctx.strokeStyle = boneLit;
  ctx.lineWidth = 8.5;
  ctx.stroke();

  // G. Colossal FOUNDING TITAN (TITAN THỦY TỔ) HEAD + immensely long streaming dark hair curtain!
  ctx.save();
  ctx.translate(headX, headY);
  const hairSway = Math.sin(time * 9) * 8;

  // Vast billowing curtains of pitch-brown hair streaming all the way down toward the ground!
  ctx.fillStyle = hairCol;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.bezierCurveTo(-48, -14, -62, 34, -76 + hairSway, 114);
  ctx.lineTo(-48 + hairSway * 0.6, 86);
  ctx.lineTo(-42 - hairSway * 0.5, 118);
  ctx.lineTo(-16 + hairSway * 0.3, 82);
  ctx.lineTo(-6, 108);
  ctx.lineTo(14, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp skeletal upper skull + elongated fierce toothy jawbone facing right
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.lineTo(24, -22);
  ctx.lineTo(36, -6);
  ctx.lineTo(42, 4);
  ctx.lineTo(34, 10);
  ctx.lineTo(36, 26); // massive skeletal grin jaw
  ctx.lineTo(12, 32);
  ctx.lineTo(-14, 18);
  ctx.closePath();
  ctx.fillStyle = boneLit;
  ctx.fill();
  ctx.stroke();

  // Dark hollow skeletal cheek cavity + crimson muscle sinews + sharp double row of teeth
  if (!flashWhite) {
    ctx.fillStyle = '#09070a';
    ctx.beginPath();
    ctx.moveTo(-2, 6);
    ctx.lineTo(36, 9);
    ctx.lineTo(34, 24);
    ctx.lineTo(6, 26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    for (let tx = 3; tx <= 31; tx += 4.8) {
      ctx.fillRect(tx, 9.5, 3.2, 6.2);
      ctx.fillRect(tx + 0.5, 18.2, 3.2, 5.8);
    }
    ctx.strokeStyle = fleshRed;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(4, 12);
    ctx.moveTo(-8, 12);
    ctx.lineTo(6, 20);
    ctx.stroke();
  }

  // Deep dark eye socket + BLAZING emerald-green Founding Titan eye + piercing wind trail!
  ctx.fillStyle = '#040608';
  ctx.beginPath();
  ctx.moveTo(6, -12);
  ctx.lineTo(31, -7);
  ctx.lineTo(28, 1);
  ctx.lineTo(9, -2);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeG = ctx.createRadialGradient(22, -4, 1, 22, -4, 18);
  eyeG.addColorStop(0, '#ffffff');
  eyeG.addColorStop(0.32, '#4ade80');
  eyeG.addColorStop(0.7, 'rgba(250, 204, 21, 0.55)');
  eyeG.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = eyeG;
  ctx.beginPath();
  ctx.arc(22, -4, 18, 0, Math.PI * 2);
  ctx.fill();

  // Long luminous emerald-gold gaze flare streaming back into the wind
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.95)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(22, -4);
  ctx.lineTo(-42, -18 + hairSway * 0.25);
  ctx.stroke();
  ctx.restore();

  // Long dark hair crown & bangs framing skull
  ctx.fillStyle = hairCol;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.quadraticCurveTo(-18, -36, 12, -34);
  ctx.lineTo(34, -22);
  ctx.lineTo(24, -14);
  ctx.lineTo(32, -7);
  ctx.lineTo(14, -15);
  ctx.lineTo(2, -4);
  ctx.lineTo(-6, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore(); // end head

  // H. Crackling golden-emerald Coordinate lightning leaping along the entire elongated colossal spine!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tick = Math.floor(time * 22);
  const [pA_x, pA_y] = spinePt(0.08);
  const [pB_x, pB_y] = spinePt(0.42);
  const [pC_x, pC_y] = spinePt(0.72);
  const [pD_x, pD_y] = spinePt(0.96);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
  ctx.lineWidth = 2.8;
  drawJaggedLightning(ctx, pA_x, pA_y, pB_x, pB_y, 7, 16, tick + 2.1);
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.84)';
  drawJaggedLightning(ctx, pB_x, pB_y, pC_x, pC_y, 7, 14, tick + 6.4);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.86)';
  drawJaggedLightning(ctx, pC_x, pC_y, pD_x, pD_y, 6, 13, tick + 9.8);
  ctx.restore();

  // I. Luminous tiny Coordinate heart marker at player's exact feet position (0, -20) for crystal-clear grounding
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hg = ctx.createRadialGradient(0, -18, 2, 0, -18, 24);
  hg.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  hg.addColorStop(0.4, 'rgba(74, 222, 128, 0.62)');
  hg.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, -18, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // end u-scaled rig

  // J. Dramatic multi-bolt transformation & crystallization shock-dome during first 0.95s of Founding Titan!
  if (elapsed < 0.95) {
    const bt = 1 - elapsed / 0.95;
    const domeR = (55 + (1 - bt) * 285) * Math.max(0.8, u * 0.9);
    const tickB = Math.floor(time * 30);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = bt;

    // Towering golden sky-bolt columns crashing behind Eren
    const colG = ctx.createLinearGradient(-46 * u, 0, 46 * u, 0);
    colG.addColorStop(0, 'rgba(250, 204, 21, 0)');
    colG.addColorStop(0.5, 'rgba(254, 249, 195, 0.72)');
    colG.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = colG;
    ctx.fillRect(-46 * u, -660, 92 * u, 665);

    for (let b = -1; b <= 1; b++) {
      ctx.strokeStyle = b === 0 ? '#ffffff' : '#fde047';
      ctx.lineWidth = (b === 0 ? 6.5 : 3.5) * bt;
      drawJaggedLightning(ctx, b * 36 * u, -660, b * 12 * u, 0, 12, 34, tickB + b * 4.5);
    }

    // Expanding crimson-gold Rumbling bone-crystallization dome
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4.5 * bt;
    ctx.beginPath();
    ctx.arc(-20 * u, 0, domeR, Math.PI, 0, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
    ctx.lineWidth = 3 * bt;
    ctx.beginPath();
    ctx.ellipse(-20 * u, -2, domeR * 1.15, 16 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp diegetic Rumbling / Founding Titan countdown banner above the spine apex
  if (timeLeft > 0.05) {
    const labelY = -totalH - 18;
    const barW = 148;
    const frac = Math.max(0, Math.min(1, timeLeft / Math.max(0.1, totalDuration)));
    ctx.save();
    ctx.translate(-30 * u, 0);
    ctx.fillStyle = 'rgba(6, 10, 22, 0.86)';
    ctx.fillRect(-barW * 0.5, labelY - 12, barW, 15);
    ctx.fillStyle = warnBlink ? '#ffffff' : '#f59e0b';
    ctx.fillRect(-barW * 0.5 + 1.5, labelY - 2.5, (barW - 3) * frac, 2.5);
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warnBlink ? '#ffffff' : '#fde047';
    ctx.fillText(`TITAN THỦY TỔ · RUNG CHẤN ${timeLeft.toFixed(1)}s`, 0, labelY - 6.5);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Armin Arlert `[Q]` & `[B]` Titan Đại Hình (Colossal Titan — 2.5x taller than Attack Titan = 9.0x player height!).
 * Skinless exposed crimson-red muscle fibers, pale exposed chest ribcage & collarbones, towering steam-wreathed
 * skull with exposed teeth & glowing golden eyes, billowing volcanic steam clouds, and seismic scorch footprints!
 */
export function drawColossalTitanForm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  playerY: number,
  baseSize: number,
  anim: PixelAnimState,
  time: number,
  timeLeft: number,
  totalDuration: number,
  flashWhite: boolean,
  isExtendedBForm: boolean,
  stompProgress: number | null = null
): void {
  const elapsed = Math.max(0, totalDuration - timeLeft);
  const enterT = Math.min(1, elapsed / 0.34);
  const enterEase = 1 - Math.pow(1 - enterT, 3);
  const exitT = timeLeft < 0.75 ? Math.max(0, timeLeft / 0.75) : 1;
  const warnBlink = timeLeft < 2.0 && Math.floor(time * 14) % 2 === 0;

  // Strictly 2.5x Attack Titan height (3.6 * 2.5 = 9.0x normal character -> ~396px towering giant!)
  const titanScale = 9.0 * (0.36 + 0.64 * enterEase) * (0.42 + 0.58 * exitT);
  const totalH = baseSize * titanScale;
  const u = totalH / 200; // Normalized 200-unit Colossal Titan rig (~1.98px per unit at full height)

  const strideFreq = anim === 'run' ? 6.4 : 2.2;
  const phase = time * strideFreq;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);
  const stompBob = anim === 'run' ? Math.abs(sinP) * -5.5 : anim === 'duck' ? 24 : Math.sin(time * 3.2) * -2;
  const duckCompress = anim === 'duck' ? 0.76 : 1;
  const isCast = anim === 'cast';

  ctx.save();
  ctx.translate(sx, -playerY);

  // 1. Scorched molten ground shadow & thermal shock ring under massive Colossal feet
  ctx.save();
  ctx.fillStyle = 'rgba(12, 4, 4, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 62 * u, 9 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = warnBlink ? 'rgba(255,255,255,0.62)' : 'rgba(251, 146, 60, 0.56)';
  ctx.fillRect(-52 * u, -2, 104 * u, 4.5);

  ctx.globalCompositeOperation = 'lighter';
  const pulseR = (44 + ((time * 1.7) % 1) * 86) * u;
  ctx.strokeStyle = `rgba(239, 68, 68, ${((1 - ((time * 1.7) % 1)) * 0.62).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, pulseR, 8 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 2. Massive billowing volcanic white & amber Colossal steam clouds continuously venting from shoulders/body!
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const life = (time * 0.72 + i * 0.072) % 1;
    const px = (-38 + (i % 5) * 19) * u - life * 32 * u;
    const py = (-35 - i * 11) * u - life * 48 * u;
    const pr = (12 + life * 24) * u;
    ctx.fillStyle =
      i % 4 === 0
        ? `rgba(251, 146, 60, ${((1 - life) * 0.24).toFixed(3)})`
        : `rgba(248, 250, 252, ${((1 - life) * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Blazing crimson-amber nuclear heat aura enveloping the Colossal Titan
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraG = ctx.createRadialGradient(0, -108 * u, 16 * u, 0, -108 * u, 118 * u);
  auraG.addColorStop(0, warnBlink ? 'rgba(255, 255, 255, 0.38)' : 'rgba(251, 146, 60, 0.24)');
  auraG.addColorStop(0.55, 'rgba(239, 68, 68, 0.16)');
  auraG.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = auraG;
  ctx.beginPath();
  ctx.ellipse(0, -108 * u, 92 * u, 116 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- COLOSSAL TITAN RIG (200 normalized units = 9.0x player height = 2.5x Attack Titan!) ---
  ctx.save();
  ctx.scale(u, u * duckCompress);
  if (warnBlink) ctx.globalAlpha = 0.76;

  const muscleLit = flashWhite ? '#ffffff' : '#dc2626';
  const muscleMid = flashWhite ? '#f8fafc' : '#991b1b';
  const muscleDark = flashWhite ? '#e2e8f0' : '#6b1218';
  const sinew = flashWhite ? '#fef08a' : '#fda4af';
  const boneLit = flashWhite ? '#ffffff' : '#f7f1e6';
  const boneShade = flashWhite ? '#f1f5f9' : '#d6cab8';
  const ink = '#0b0507';

  // Curved anatomical muscle segment helper (rounded organic muscle bellies rather than stiff sticks)
  const drawAnatomicalLimb = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    w0: number,
    wMid: number,
    w1: number,
    fill: string,
    bulge = 0.16
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x0 + x1) * 0.5 + nx * len * bulge * 0.18;
    const my = (y0 + y1) * 0.5 + ny * len * bulge * 0.18;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
    ctx.quadraticCurveTo(mx + nx * wMid, my + ny * wMid, x1 + nx * w1, y1 + ny * w1);
    ctx.quadraticCurveTo(x1, y1 + w1 * 0.45, x1 - nx * w1, y1 - ny * w1);
    ctx.quadraticCurveTo(mx - nx * wMid, my - ny * wMid, x0 - nx * w0, y0 - ny * w0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.stroke();
  };

  const hipY = -88 + stompBob;
  const shoulderY = -160 + stompBob;
  const torsoLean = anim === 'run' ? 5 : isCast ? 8 : 2;

  // Back colossal pillar leg
  const bHipX = -9;
  const bKneeX = bHipX - sinP * 19 + 5;
  const bKneeY = hipY + 43 - Math.max(0, -cosP) * 8;
  const bFootX = bHipX - sinP * 28;
  const bFootY = anim === 'run' ? Math.min(0, cosP * 11) : -2;
  drawAnatomicalLimb(bHipX, hipY, bKneeX, bKneeY, 17, 18.5, 14.5, muscleDark, 1.0);
  drawAnatomicalLimb(bKneeX, bKneeY, bFootX, bFootY - 8, 15, 16.5, 12.5, muscleDark, -0.7);
  // Back knee white bone hint & planted foot
  if (!flashWhite) {
    ctx.fillStyle = boneShade;
    ctx.beginPath();
    ctx.ellipse(bKneeX + 7, bKneeY, 4.5, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = muscleDark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bFootX - 13, bFootY - 12);
  ctx.quadraticCurveTo(bFootX + 5, bFootY - 14, bFootX + 19, bFootY - 6);
  ctx.lineTo(bFootX + 19, bFootY);
  ctx.lineTo(bFootX - 13, bFootY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back long leaner Colossal arm (iconic AoT proportions: long & sinewy vs huge legs/chest)
  const bShX = -8 + torsoLean;
  const bElbX = bShX + (isCast ? -20 : sinP * 17 - 7);
  const bElbY = shoulderY + 39;
  const bHandX = bElbX + (isCast ? -8 : sinP * 14 + 8);
  const bHandY = bElbY + 37 - (isCast ? 10 : Math.max(0, sinP) * 12);
  drawAnatomicalLimb(bShX, shoulderY + 7, bElbX, bElbY, 9.5, 8.8, 7.2, muscleDark, 0.5);
  drawAnatomicalLimb(bElbX, bElbY, bHandX, bHandY, 7.5, 7.2, 5.4, muscleDark, 0.4);
  ctx.beginPath();
  ctx.ellipse(bHandX, bHandY, 7.8, 8.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = muscleDark;
  ctx.fill();
  ctx.stroke();

  // Broad sloping trapezius hump & thick striated Colossal neck behind the skull (classic AoT silhouette!)
  ctx.beginPath();
  ctx.moveTo(-28 + torsoLean, shoulderY + 4);
  ctx.quadraticCurveTo(-16 + torsoLean, shoulderY - 16, torsoLean + 1, shoulderY - 22);
  ctx.lineTo(torsoLean + 19, shoulderY - 17);
  ctx.quadraticCurveTo(25 + torsoLean, shoulderY - 6, 31 + torsoLean, shoulderY + 4);
  ctx.closePath();
  ctx.fillStyle = muscleMid;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Towering broad exposed-muscle Colossal torso (ribcage width tapering neatly to waist)
  ctx.beginPath();
  ctx.moveTo(-30 + torsoLean, shoulderY + 2);
  ctx.bezierCurveTo(-12 + torsoLean, shoulderY - 6, 18 + torsoLean, shoulderY - 6, 33 + torsoLean, shoulderY + 3);
  ctx.bezierCurveTo(32 + torsoLean * 0.8, shoulderY + 34, 24 + torsoLean * 0.4, hipY + 2, 20 + torsoLean * 0.4, hipY + 7);
  ctx.lineTo(-20 + torsoLean * 0.3, hipY + 7);
  ctx.bezierCurveTo(-24 + torsoLean * 0.4, hipY + 2, -31 + torsoLean * 0.7, shoulderY + 34, -30 + torsoLean, shoulderY + 2);
  ctx.closePath();
  const torsoGrad = ctx.createLinearGradient(-30, shoulderY, 34, hipY);
  torsoGrad.addColorStop(0, muscleDark);
  torsoGrad.addColorStop(0.45, muscleMid);
  torsoGrad.addColorStop(1, muscleLit);
  ctx.fillStyle = torsoGrad;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Signature Colossal white-ivory collarbones, sternum plate, and exposed ribcage bones + sinew fibers!
  if (!flashWhite) {
    // Pale-pink sinew fiber lines on pecs & abs
    ctx.strokeStyle = sinew;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-16 + torsoLean, shoulderY + 14);
    ctx.quadraticCurveTo(4 + torsoLean, shoulderY + 21, 24 + torsoLean, shoulderY + 15);
    ctx.moveTo(-14 + torsoLean, shoulderY + 21);
    ctx.quadraticCurveTo(4 + torsoLean, shoulderY + 27, 23 + torsoLean, shoulderY + 21);
    // Vertical ab linea alba & packs
    ctx.moveTo(7 + torsoLean * 0.6, shoulderY + 46);
    ctx.lineTo(5 + torsoLean * 0.4, hipY - 2);
    for (let ay = 0; ay < 3; ay++) {
      const yy = shoulderY + 51 + ay * 8.5;
      ctx.moveTo(-6 + torsoLean * 0.5, yy);
      ctx.quadraticCurveTo(6 + torsoLean * 0.5, yy + 2.5, 16 + torsoLean * 0.5, yy);
    }
    ctx.stroke();

    // Exposed white ivory clavicles (collarbones) & central sternum
    ctx.strokeStyle = boneShade;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22 + torsoLean, shoulderY + 7);
    ctx.quadraticCurveTo(4 + torsoLean, shoulderY + 14, 27 + torsoLean, shoulderY + 8);
    ctx.moveTo(8 + torsoLean, shoulderY + 13);
    ctx.lineTo(6 + torsoLean * 0.65, shoulderY + 46);
    ctx.stroke();

    ctx.strokeStyle = boneLit;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21 + torsoLean, shoulderY + 6.5);
    ctx.quadraticCurveTo(4 + torsoLean, shoulderY + 13.5, 26 + torsoLean, shoulderY + 7.5);
    ctx.moveTo(8 + torsoLean, shoulderY + 13);
    ctx.lineTo(6 + torsoLean * 0.65, shoulderY + 45);
    ctx.stroke();

    // Armin's signature gaunt exposed white ribcage arcs wrapping the crimson intercostal muscles!
    for (let r = 0; r < 5; r++) {
      const ry = shoulderY + 22 + r * 7.2;
      const spread = 1 - r * 0.08;
      ctx.strokeStyle = boneShade;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-21 * spread + torsoLean * 0.72, ry - 3);
      ctx.quadraticCurveTo(-5 + torsoLean * 0.72, ry + 3.5, 5 + torsoLean * 0.68, ry + 0.5);
      ctx.moveTo(9 + torsoLean * 0.68, ry + 0.5);
      ctx.quadraticCurveTo(18 + torsoLean * 0.68, ry + 3, 25 * spread + torsoLean * 0.68, ry - 3);
      ctx.stroke();

      ctx.strokeStyle = boneLit;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Thick striated vertical muscle cords climbing neck into skull
    ctx.strokeStyle = sinew;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10 + torsoLean, shoulderY + 2);
    ctx.quadraticCurveTo(-2 + torsoLean, shoulderY - 9, 4 + torsoLean, shoulderY - 19);
    ctx.moveTo(18 + torsoLean, shoulderY + 4);
    ctx.quadraticCurveTo(15 + torsoLean, shoulderY - 8, 12 + torsoLean, shoulderY - 19);
    ctx.stroke();
  }

  // Front colossal elephantine pillar leg + exposed white kneecap & shin ridge!
  // During [F] Marley Stomp (`stompProgress !== null`), lifts leg high and SLAMS down into fiery crater!
  const isStomping = stompProgress !== null;
  let stompLift = 0;
  let stompForward = 0;
  if (isStomping && stompProgress !== null) {
    if (stompProgress < 0.16) {
      const raiseT = stompProgress / 0.16;
      stompLift = Math.sin(raiseT * Math.PI * 0.5) * 44;
      stompForward = 14 * raiseT;
    } else if (stompProgress < 0.28) {
      const slamT = (stompProgress - 0.16) / 0.12;
      stompLift = (1 - slamT * slamT) * 44;
      stompForward = 14 + slamT * 10;
    } else {
      const recoverT = Math.min(1, (stompProgress - 0.28) / 0.72);
      stompLift = 0;
      stompForward = 24 * (1 - recoverT);
    }
  }
  const fHipX = 8;
  const fKneeX = isStomping ? fHipX + 14 + stompForward * 0.9 : fHipX + sinP * 20 + 9;
  const fKneeY = isStomping
    ? hipY + 42 - stompLift * 0.72
    : hipY + 43 - Math.max(0, cosP) * 9;
  const fFootX = isStomping ? fHipX + 18 + stompForward : fHipX + sinP * 30 + 2;
  const fFootY = isStomping
    ? -stompLift
    : anim === 'run'
      ? Math.min(0, -cosP * 11)
      : 0;
  drawAnatomicalLimb(fHipX, hipY, fKneeX, fKneeY, 18.5, 20.5, 16, muscleMid, 1.0);
  drawAnatomicalLimb(fKneeX, fKneeY, fFootX, fFootY - 8, 16.5, 18, 14, muscleLit, -0.75);
  if (!flashWhite) {
    // White patella kneecap + anterior tibia bone highlight + pale calf muscle tendons
    ctx.fillStyle = boneLit;
    ctx.strokeStyle = boneShade;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(fKneeX + 9, fKneeY, 5.2, 6.6, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = sinew;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fHipX + 4, hipY + 12);
    ctx.quadraticCurveTo(fKneeX + 2, (hipY + fKneeY) * 0.5, fKneeX + 4, fKneeY - 6);
    ctx.moveTo(fKneeX + 8, fKneeY + 8);
    ctx.lineTo(fFootX + 6, fFootY - 14);
    ctx.stroke();
  }
  ctx.fillStyle = muscleMid;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fFootX - 14, fFootY - 13);
  ctx.quadraticCurveTo(fFootX + 5, fFootY - 15, fFootX + 21, fFootY - 6);
  ctx.lineTo(fFootX + 21, fFootY);
  ctx.lineTo(fFootX - 14, fFootY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // --- ANIME-ACCURATE ROUNDED BALD COLOSSAL SKULL WITH EXPOSED WHITE CRANIUM & JAW BONES ---
  const hx = torsoLean + 10;
  const hy = shoulderY - 22;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(anim === 'run' ? 0.05 : 0.015);

  const traceSkullPath = () => {
    ctx.beginPath();
    ctx.moveTo(-14, 10); // back neck/occiput
    ctx.bezierCurveTo(-18, -4, -15, -20, 1, -21); // smooth rounded dome back & crown
    ctx.bezierCurveTo(14, -21, 19, -11, 18.5, -1); // smooth rounded forehead & brow curve
    ctx.quadraticCurveTo(20, 4, 18.5, 9); // flat lipless maxilla (no pointy human nose!)
    ctx.bezierCurveTo(19, 15, 16, 19.5, 6, 20.5); // rounded chin & mandible
    ctx.bezierCurveTo(-3, 21, -11, 17, -14, 10);
    ctx.closePath();
  };

  // 1. Smoothly rounded bald dome skull base
  traceSkullPath();
  const skullBaseGrad = ctx.createLinearGradient(-15, -20, 18, 18);
  skullBaseGrad.addColorStop(0, muscleDark);
  skullBaseGrad.addColorStop(0.55, muscleMid);
  skullBaseGrad.addColorStop(1, muscleLit);
  ctx.fillStyle = skullBaseGrad;
  ctx.fill();

  if (!flashWhite) {
    ctx.save();
    traceSkullPath();
    ctx.clip();

    // 2. Iconic WHITE BONE CRANIUM CAP (xương sọ trắng bo tròn trên đỉnh đầu & trán như nguyên tác Armin!)
    ctx.beginPath();
    ctx.moveTo(-15.5, -4.5);
    ctx.bezierCurveTo(-16, -17, -7, -21.5, 2, -21.5);
    ctx.bezierCurveTo(14, -21.5, 19.2, -13, 19, -2.8);
    ctx.quadraticCurveTo(13, -6.2, 5, -5.2); // heavy rounded white brow bone ridge
    ctx.bezierCurveTo(-2, -4.2, -9, -1, -15.5, -4.5);
    ctx.closePath();
    const craniumGrad = ctx.createLinearGradient(-12, -21, 16, -3);
    craniumGrad.addColorStop(0, boneShade);
    craniumGrad.addColorStop(0.5, boneLit);
    craniumGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = craniumGrad;
    ctx.fill();
    ctx.strokeStyle = boneShade;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Subtle cranial suture seam & temple bone curve along the white dome
    ctx.strokeStyle = 'rgba(120, 82, 72, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-3, -19.5);
    ctx.quadraticCurveTo(-1, -12, 2, -7.2);
    ctx.stroke();

    // 3. Exposed WHITE CHEEKBONE (zygomatic arch), NASAL BRIDGE & MANDIBLE RIM
    ctx.fillStyle = boneLit;
    ctx.beginPath();
    ctx.moveTo(4, -5.2);
    ctx.quadraticCurveTo(12, -5.5, 18.8, -2.5);
    ctx.lineTo(19.4, 4.8);
    ctx.quadraticCurveTo(12, 3.2, 5, 4.8);
    ctx.quadraticCurveTo(2, 0, 4, -5.2);
    ctx.closePath();
    ctx.fill();

    // Smooth rounded white jawbone chin & lower mandible rim
    ctx.fillStyle = boneShade;
    ctx.beginPath();
    ctx.moveTo(-3, 14.5);
    ctx.quadraticCurveTo(8, 15.6, 18.8, 13.8);
    ctx.bezierCurveTo(18, 18.5, 12, 21, 5, 21);
    ctx.quadraticCurveTo(-2, 20.5, -6, 16.2);
    ctx.closePath();
    ctx.fill();

    // 4. Crimson facial muscle bands & sinew tendons sweeping along jaw hinge & temple
    ctx.strokeStyle = sinew;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-13, 2);
    ctx.quadraticCurveTo(-5, 4, 1, 7);
    ctx.moveTo(-12, 8);
    ctx.quadraticCurveTo(-4, 10, 1, 12);
    ctx.moveTo(-13, -1.5);
    ctx.quadraticCurveTo(-6, -0.5, -2, 2.2);
    ctx.stroke();

    // 5. Dark hollow triangular nasal cavity slit right inside the white upper face
    ctx.fillStyle = '#190609';
    ctx.beginPath();
    ctx.moveTo(15.2, 0.5);
    ctx.lineTo(18.2, 2.2);
    ctx.lineTo(16.0, 5.0);
    ctx.lineTo(14.2, 3.8);
    ctx.closePath();
    ctx.fill();

    // 6. Deep sunken hollow eye socket under rounded white brow bone + intense Colossal gaze!
    ctx.fillStyle = '#090305';
    ctx.beginPath();
    ctx.ellipse(10.5, -2.2, 4.8, 2.8, 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(11.3, -2.1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11.7, -2.3, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // 7. Lipless exposed ivory teeth & dark inner jaw cavity
    ctx.fillStyle = '#2d060a';
    ctx.beginPath();
    ctx.roundRect(1.5, 6.2, 17.0, 8.2, 2.5);
    ctx.fill();

    ctx.fillStyle = boneLit;
    ctx.beginPath();
    ctx.roundRect(2.6, 7.0, 15.4, 6.6, 1.6);
    ctx.fill();

    ctx.strokeStyle = '#2d060a';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(2.6, 10.3);
    ctx.lineTo(18.0, 10.3);
    for (let tx = 5.2; tx <= 15.6; tx += 2.6) {
      ctx.moveTo(tx, 7.0);
      ctx.lineTo(tx, 13.6);
    }
    ctx.stroke();

    ctx.restore();
  } else {
    // Flash white silhouette eye recess
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(10.5, -2.2, 4.5, 2.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp outer anime contour wrapping smoothly around the rounded white-bone skull
  traceSkullPath();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = ink;
  ctx.stroke();

  ctx.restore(); // end rounded skull head

  // Front long hanging sinewy Colossal arm + white elbow/wrist bone accents
  const fShX = -2 + torsoLean;
  const fElbX = fShX + (isCast ? 22 : -sinP * 17 - 6);
  const fElbY = shoulderY + (isCast ? 16 : 41);
  const fHandX = fElbX + (isCast ? 30 : -sinP * 13 + 14);
  const fHandY = fElbY + (isCast ? 4 : 36 - Math.max(0, -sinP) * 14);
  drawAnatomicalLimb(fShX, shoulderY + 8, fElbX, fElbY, 10.5, 9.5, 7.8, muscleMid, 0.6);
  drawAnatomicalLimb(fElbX, fElbY, fHandX, fHandY, 8.0, 7.6, 5.8, muscleLit, 0.45);
  if (!flashWhite) {
    // White exposed shoulder acromion cap, elbow bone & forearm tendon streaks
    ctx.fillStyle = boneLit;
    ctx.beginPath();
    ctx.ellipse(fShX + 2, shoulderY + 6, 4.2, 3.2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(fElbX - 1, fElbY, 3.8, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = sinew;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(fShX + 1, shoulderY + 13);
    ctx.lineTo(fElbX + 1, fElbY - 4);
    ctx.moveTo(fElbX + 1, fElbY + 5);
    ctx.lineTo(fHandX, fHandY - 5);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(fHandX, fHandY, 8.2, 9.4, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = isCast ? '#fef08a' : muscleLit;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Crackling amber-crimson heat sparks leaping along colossal shoulders & steam vents
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tick = Math.floor(time * 20);
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
  ctx.lineWidth = 1.8;
  drawJaggedLightning(ctx, -22, shoulderY + 4, 24, hipY + 14, 5, 8, tick + 1.5);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.74)';
  drawJaggedLightning(ctx, fShX, shoulderY + 6, fHandX, fHandY, 5, 7, tick + 5.3);
  ctx.restore();

  ctx.restore(); // end u-scaled rig

  // Crisp diegetic Colossal Titan countdown badge clearly above his crown (or clamped cleanly in view)
  if (timeLeft > 0.05) {
    const labelY = Math.max(-445, -totalH * duckCompress - 16);
    const barW = 134;
    const frac = Math.max(0, Math.min(1, timeLeft / Math.max(0.1, totalDuration)));
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 12, 0.86)';
    ctx.fillRect(-barW * 0.5, labelY - 12, barW, 14);
    ctx.fillStyle = warnBlink ? '#ffffff' : isExtendedBForm ? '#ef4444' : '#fb923c';
    ctx.fillRect(-barW * 0.5 + 1.5, labelY - 2.5, (barW - 3) * frac, 2.5);
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warnBlink ? '#ffffff' : '#fde047';
    ctx.fillText(
      isExtendedBForm
        ? `TITAN ĐẠI HÌNH · [B] ${timeLeft.toFixed(1)}s`
        : `TITAN ĐẠI HÌNH ${timeLeft.toFixed(1)}s`,
      0,
      labelY - 6.5
    );
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Armin Colossal Titan `[F]` — Giẫm Đạp Marley (Localized Underfoot Nuclear Stomp & Rising Firestorm):
 * Centered right under & around Armin's Colossal feet (never elongated ahead like a corridor):
 * cracked glowing magma crater, roaring licking flame tongues rising around both legs,
 * expanding circular ground blast ring, and billowing Marley smoke & sparks!
 */
export function drawArminColossalStomp(
  ctx: CanvasRenderingContext2D,
  beam: KamehamehaState,
  startX: number,
  endX: number,
  _centerY: number,
  halfH: number,
  time: number,
  fadeScale: number
): void {
  const dur = Math.max(0.05, beam.duration);
  const progress = Math.max(0, Math.min(1, beam.elapsed / dur));
  const stompX = (startX + endX) * 0.5;
  const rxMax = Math.max(90, (endX - startX) * 0.5);
  const slamT = Math.min(1, Math.max(0, (progress - 0.08) / 0.2));
  const burstEase = 1 - Math.pow(1 - slamT, 2.4);
  const fadeAlpha = progress > 0.68 ? Math.max(0, 1 - (progress - 0.68) / 0.32) : 1;
  const rx = rxMax * (0.36 + 0.64 * burstEase) * Math.max(0.35, fadeScale);
  const domeH = Math.max(70, halfH * 1.48 * (0.35 + 0.65 * burstEase) * Math.max(0.35, fadeScale));

  ctx.save();
  ctx.globalAlpha = fadeAlpha;

  // 1. Billowing dark crimson-amber Marley explosion smoke clouds wrapping both sides of his legs
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const drift = burstEase * (28 + tier * 24);
    const sx = stompX + side * (rx * (0.28 + tier * 0.14) + drift * 0.25);
    const sy = -18 - tier * 38 - ((time * 130 + i * 23) % 34);
    const sr = (26 + (tier % 3) * 14) * Math.max(0.45, fadeScale);
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(38, 16, 14, 0.82)' : 'rgba(76, 26, 18, 0.68)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Cracked glowing molten crater ring right under Armin's feet (`y = 0`)
  const craterGrad = ctx.createRadialGradient(stompX, 0, 8, stompX, 0, rx);
  craterGrad.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
  craterGrad.addColorStop(0.42, 'rgba(251, 146, 60, 0.88)');
  craterGrad.addColorStop(0.78, 'rgba(220, 38, 38, 0.62)');
  craterGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = craterGrad;
  ctx.beginPath();
  ctx.ellipse(stompX, 0, rx, Math.max(10, 24 * fadeScale), 0, 0, Math.PI * 2);
  ctx.fill();

  // Upward-tilted charred basalt crater slabs circling his boots
  ctx.fillStyle = '#1c110f';
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 2;
  for (let s = -4; s <= 4; s++) {
    if (s === 0) continue;
    const sx = stompX + (s / 4) * (rx * 0.82);
    const tilt = s * 0.18;
    ctx.save();
    ctx.translate(sx, -2);
    ctx.rotate(tilt);
    ctx.fillRect(-10, -16 * fadeScale, 20, 16 * fadeScale);
    ctx.strokeRect(-10, -16 * fadeScale, 20, 16 * fadeScale);
    ctx.restore();
  }

  // 3. Incandescent hemispherical nuclear fireball dome centered at his feet!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const domeGrad = ctx.createRadialGradient(stompX, -14, 10, stompX, -22, Math.max(rx, domeH) * 0.92);
  domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  domeGrad.addColorStop(0.28, 'rgba(254, 240, 138, 0.88)');
  domeGrad.addColorStop(0.58, 'rgba(249, 115, 22, 0.66)');
  domeGrad.addColorStop(0.84, 'rgba(220, 38, 38, 0.34)');
  domeGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.ellipse(stompX, 0, rx * 0.96, domeH * 0.88, 0, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  // 4. ROARING RISING FLAME TONGUES (Hiệu ứng bốc lửa) swirling aggressively up around his legs!
  const flameCount = 13;
  for (let f = 0; f < flameCount; f++) {
    const lane = (f / (flameCount - 1)) * 2 - 1; // -1 (left of foot) .. +1 (right of foot)
    const centerBias = 1 - Math.abs(lane) * 0.42;
    const flicker = Math.sin(time * 24 + f * 1.9);
    const flicker2 = Math.cos(time * 18 + f * 2.7);
    const fx = stompX + lane * rx * 0.78 + flicker * 8;
    const flameW = (18 + centerBias * 16) * Math.max(0.45, fadeScale);
    const flameH =
      domeH * (0.58 + centerBias * 0.56 + flicker * 0.14) * ((0.55 + ((time * 2.4 + f * 0.21) % 0.45)));

    // Outer scarlet-crimson fire tongue
    ctx.fillStyle = f % 2 === 0 ? 'rgba(239, 68, 68, 0.82)' : 'rgba(249, 115, 22, 0.86)';
    ctx.beginPath();
    ctx.moveTo(fx - flameW, 2);
    ctx.bezierCurveTo(
      fx - flameW * 1.15,
      -flameH * 0.38,
      fx + flicker2 * 14,
      -flameH * 0.72,
      fx + flicker * 14,
      -flameH
    );
    ctx.bezierCurveTo(
      fx + flameW * 0.65 + flicker2 * 10,
      -flameH * 0.66,
      fx + flameW * 1.1,
      -flameH * 0.34,
      fx + flameW,
      2
    );
    ctx.closePath();
    ctx.fill();

    // Inner incandescent golden-white core flame
    ctx.fillStyle = f % 3 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(254, 240, 138, 0.88)';
    ctx.beginPath();
    ctx.moveTo(fx - flameW * 0.48, 2);
    ctx.bezierCurveTo(
      fx - flameW * 0.52,
      -flameH * 0.3,
      fx + flicker2 * 7,
      -flameH * 0.55,
      fx + flicker * 8,
      -flameH * 0.74
    );
    ctx.bezierCurveTo(
      fx + flameW * 0.42,
      -flameH * 0.52,
      fx + flameW * 0.52,
      -flameH * 0.28,
      fx + flameW * 0.48,
      2
    );
    ctx.closePath();
    ctx.fill();
  }

  // 5. Concentric thermal blast shockwave rings expanding outward around his feet!
  for (let r = 0; r < 3; r++) {
    const rp = (progress * 1.85 + r * 0.3) % 1;
    const ringR = rx * (0.45 + rp * 0.72);
    const ringY = -6 - rp * 54 * fadeScale;
    ctx.strokeStyle =
      r === 0
        ? `rgba(255, 255, 255, ${((1 - rp) * 0.92).toFixed(3)})`
        : `rgba(251, 146, 60, ${((1 - rp) * 0.82).toFixed(3)})`;
    ctx.lineWidth = (5.2 - rp * 2.8) * fadeScale;
    ctx.beginPath();
    ctx.ellipse(stompX, ringY, ringR, Math.max(8, 22 * (1 - rp * 0.35) * fadeScale), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 6. Fast upward-shooting fiery sparks & glowing flame streaks rising straight up!
  ctx.fillStyle = '#fef08a';
  for (let e = 0; e < 14; e++) {
    const ep = (time * 3.4 + e * 0.13) % 1;
    const ex = stompX + ((e / 13) * 2 - 1) * rx * 0.85 + Math.sin(ep * 9 + e) * 10;
    const ey = -12 - ep * domeH * 1.18;
    const sparkH = (12 + (e % 3) * 8) * fadeScale;
    ctx.fillRect(ex - 1.5, ey - sparkH, 3.2, sparkH);
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Eren Attack Titan `[F]` — Búa Chiến · Gai Đá (War Hammer Titan Crystal/Stone Spike Eruption):
 * Jagged hardened ivory-white & pale-blue crystalline stone pillars erupt diagonally
 * straight out of cracked earth across 20m, launching rocks & shattered obstacles skyward!
 */
export function drawErenWarHammerSpikes(
  ctx: CanvasRenderingContext2D,
  beam: KamehamehaState,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  time: number,
  fadeScale: number
): void {
  const dur = Math.max(0.05, beam.duration);
  const progress = Math.max(0, Math.min(1, beam.elapsed / dur));
  const span = Math.max(60, endX - startX);

  ctx.save();

  // 1. Hardened War Hammer energy trench & cracked earth aura across exact 20m hitbox
  const trenchGrad = ctx.createLinearGradient(startX, 0, endX, 0);
  trenchGrad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  trenchGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.75)');
  trenchGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = trenchGrad;
  ctx.fillRect(startX - 10, -6 * fadeScale, span + 10, 8 * fadeScale);

  // Subtle glowing pale-blue kinetic wave showing exact hitbox height
  const laneGrad = ctx.createLinearGradient(startX, centerY, endX, centerY);
  laneGrad.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
  laneGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.14)');
  laneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(startX, centerY - halfH * 0.85, span, halfH * 1.7);

  // 2. Sequential towering hardened War Hammer crystal/stone spikes erupting from ground!
  const spikeCount = 8;
  for (let i = 0; i < spikeCount; i++) {
    const frac = (i + 0.28) / spikeCount;
    const eruptDelay = frac * 0.16;
    const localT = Math.max(0, Math.min(1, (progress - eruptDelay) / 0.16));
    if (localT <= 0.01) continue;

    const shootOut = 1 - Math.pow(1 - localT, 3);
    const retract = progress > 0.68 ? Math.max(0, 1 - (progress - 0.68) / 0.32) : 1;
    const baseX = startX + frac * (span - 24);
    const spikeH = (132 + ((i * 29) % 52)) * shootOut * retract;
    const baseW = (24 + (i % 3) * 7) * Math.max(0.45, retract);
    const leanX = 34 + (i % 2) * 18; // fiercely angled forward like anime War Hammer spikes!

    // Outer sharp hardened War Hammer crystal monolith
    const tipX = baseX + leanX * shootOut;
    const tipY = -spikeH;

    ctx.beginPath();
    ctx.moveTo(baseX - baseW * 0.65, 2);
    ctx.lineTo(baseX - baseW * 0.25 + leanX * 0.42, -spikeH * 0.64);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(baseX + baseW * 0.42 + leanX * 0.48, -spikeH * 0.56);
    ctx.lineTo(baseX + baseW * 0.65, 2);
    ctx.closePath();

    const spGrad = ctx.createLinearGradient(baseX - baseW * 0.5, 0, tipX, tipY);
    spGrad.addColorStop(0, '#475569');
    spGrad.addColorStop(0.32, '#cbd5e1');
    spGrad.addColorStop(0.75, '#f1f5f9');
    spGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = spGrad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#090d1a';
    ctx.stroke();

    // Crisp faceted shadow side & cyan War Hammer hardening highlight seam
    ctx.fillStyle = 'rgba(100, 116, 139, 0.48)';
    ctx.beginPath();
    ctx.moveTo(baseX - baseW * 0.1, 2);
    ctx.lineTo(baseX + leanX * 0.26, -spikeH * 0.58);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(baseX + baseW * 0.42 + leanX * 0.48, -spikeH * 0.56);
    ctx.lineTo(baseX + baseW * 0.65, 2);
    ctx.closePath();
    ctx.fill();

    // Glowing icy-blue crystal ridge highlight
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(baseX - baseW * 0.22 + leanX * 0.35, -spikeH * 0.52);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Secondary smaller flanking crystal thorn at the base
    const sideH = spikeH * 0.48;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#090d1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(baseX - baseW * 0.9, 2);
    ctx.lineTo(baseX - baseW * 0.55 - 8, -sideH);
    ctx.lineTo(baseX - baseW * 0.15, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upward blasted stone chunks & kinetic launch streaks rising off spike tip!
    const rockFlyT = Math.max(0, Math.min(1, (progress - eruptDelay) / 0.85));
    const flyY = tipY - 14 - rockFlyT * (78 + (i % 3) * 26);
    const flyX = tipX + rockFlyT * 38;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - rockFlyT * 0.85);
    ctx.translate(flyX, flyY);
    ctx.rotate(time * 9 + i * 1.4);
    ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#cbd5e1';
    ctx.strokeStyle = '#090d1a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(4, -9);
    ctx.lineTo(9, 2);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Glowing Paths-blue ground crack sparks
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
  ctx.lineWidth = 2;
  drawJaggedLightning(ctx, startX, -3, endX - 18, -6, 12, 7, Math.floor(time * 24));
  ctx.restore();

  ctx.restore();
}

/**
 * Eren Founding Titan `[F]` — Triệu Hồi Titan Vô Tri (Pure Titan Stampede):
 * Golden-emerald Coordinate lightning summons a charging horde of hulking Pure Titans
 * sprinting & trampling across the 20m corridor!
 */
export function drawFoundingPureTitanStampede(
  ctx: CanvasRenderingContext2D,
  beam: KamehamehaState,
  startX: number,
  endX: number,
  centerY: number,
  halfH: number,
  time: number,
  fadeScale: number
): void {
  const dur = Math.max(0.05, beam.duration);
  const progress = Math.max(0, Math.min(1, beam.elapsed / dur));
  const span = Math.max(60, endX - startX);

  ctx.save();

  // 1. Golden-emerald Coordinate summoning surge along the floor (sustained across full spam window)
  const sumAlpha = Math.max(0, 1 - Math.max(0, progress - 0.84) / 0.16);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = sumAlpha;
  const pathGrad = ctx.createLinearGradient(startX, centerY, endX, centerY);
  pathGrad.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
  pathGrad.addColorStop(0.55, 'rgba(74, 222, 128, 0.24)');
  pathGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = pathGrad;
  ctx.fillRect(startX, centerY - halfH * 0.85, span, halfH * 1.7);

  const tick = Math.floor(time * 24);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  drawJaggedLightning(ctx, startX - 20, -64, endX - 30, -24, 10, 18, tick + 1.1);
  ctx.strokeStyle = '#4ade80';
  drawJaggedLightning(ctx, startX - 10, -42, endX - 20, -52, 9, 15, tick + 4.8);
  ctx.restore();

  // 2. Continuous charging horde of Pure Titans (Titan Vô Tri) surging in waves for the full 2.4s!
  const pureTitans = [
    { phaseOffset: 0.04, h: 126, w: 1.02, strideOffset: 0.0, flesh: '#e7b99b', hair: '#271a14', grin: true },
    { phaseOffset: 0.21, h: 152, w: 1.1, strideOffset: 1.6, flesh: '#d9a484', hair: null, grin: false },
    { phaseOffset: 0.38, h: 138, w: 0.96, strideOffset: 3.1, flesh: '#f0c8ad', hair: '#574534', grin: true },
    { phaseOffset: 0.55, h: 168, w: 1.16, strideOffset: 4.5, flesh: '#c98e70', hair: '#1c1512', grin: false },
    { phaseOffset: 0.72, h: 142, w: 1.04, strideOffset: 2.3, flesh: '#e2ae8c', hair: '#3f2e21', grin: true },
    { phaseOffset: 0.89, h: 158, w: 1.08, strideOffset: 5.2, flesh: '#f2cfb6', hair: null, grin: false },
  ];

  const globalEndFade = progress > 0.86 ? Math.max(0, 1 - (progress - 0.86) / 0.14) : 1;
  const waveSpeed = 1.95;

  for (let i = 0; i < pureTitans.length; i++) {
    const pt = pureTitans[i];
    const raw = progress * waveSpeed + pt.phaseOffset;
    const waveIdx = Math.floor(raw);
    const u = raw - waveIdx;

    const entryFade = Math.min(1, u / 0.14);
    const exitFade = u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1;
    const titanAlpha = entryFade * exitFade * globalEndFade;
    if (titanAlpha <= 0.02) continue;

    // Each Titan emerges near the rear of the corridor and charges all the way forward
    const lateralFrac = Math.min(1, u * 0.94 + 0.04);
    const tx = startX + 20 + lateralFrac * Math.max(90, span - 36);
    const waveHeightBoost = 1 + ((waveIdx + i) % 3 - 1) * 0.06;
    const scaleY = (pt.h * waveHeightBoost * (0.48 + 0.52 * entryFade) * fadeScale) / 120;
    const scaleX = scaleY * pt.w;
    const runPhase = time * 14 + pt.strideOffset + waveIdx * 1.9;
    const sinR = Math.sin(runPhase);
    const cosR = Math.cos(runPhase);
    const stompY = Math.abs(sinR) * -8;

    ctx.save();
    ctx.globalAlpha = titanAlpha;
    ctx.translate(tx, 0);

    // Coordinate yellow lightning strike each time a new Pure Titan spawns into the wave!
    if (u < 0.28) {
      const boltAlpha = (1 - u / 0.28) * 0.92;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(254, 240, 138, ${boltAlpha.toFixed(3)})`;
      ctx.lineWidth = 3.2;
      drawJaggedLightning(ctx, 0, -210, 0, 0, 6, 12, tick + i * 3.7 + waveIdx * 7.1);
      ctx.restore();
    }

    // Heavy stomping ground shock ring under Pure Titan feet
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, 32 * scaleX, 6 * fadeScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.scale(scaleX, scaleY);
    const ink = '#0b0608';
    const shade = '#a16b52';

    // Back leg
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-6, -48 + stompY);
    ctx.lineTo(-6 - sinR * 18, -4);
    ctx.lineTo(8 - sinR * 18, -4);
    ctx.lineTo(4, -48 + stompY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hulking Pure Titan bare torso (slightly hunched / eerie running posture)
    ctx.fillStyle = pt.flesh;
    ctx.beginPath();
    ctx.moveTo(-16, -92 + stompY);
    ctx.quadraticCurveTo(4, -98 + stompY, 20, -88 + stompY);
    ctx.lineTo(14, -44 + stompY);
    ctx.lineTo(-14, -44 + stompY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front heavy stomping leg
    ctx.fillStyle = pt.flesh;
    ctx.beginPath();
    ctx.moveTo(-2, -48 + stompY);
    ctx.lineTo(4 + sinR * 20, -2 + Math.min(0, -cosR * 8));
    ctx.lineTo(18 + sinR * 20, -2 + Math.min(0, -cosR * 8));
    ctx.lineTo(10, -48 + stompY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flailing outstretched Pure Titan arm reaching forward to crush!
    ctx.fillStyle = pt.flesh;
    ctx.beginPath();
    ctx.moveTo(6, -86 + stompY);
    ctx.lineTo(32 + cosR * 8, -74 + stompY);
    ctx.lineTo(30 + cosR * 8, -64 + stompY);
    ctx.lineTo(4, -76 + stompY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Oversized creepy Pure Titan head with wide staring eyes & gaping jaw!
    ctx.save();
    ctx.translate(10, -105 + stompY);
    ctx.fillStyle = pt.flesh;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 15, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Messy hair (or bald staring Titan)
    if (pt.hair) {
      ctx.fillStyle = pt.hair;
      ctx.beginPath();
      ctx.arc(-2, -4, 14, Math.PI * 0.85, Math.PI * 2.05);
      ctx.fill();
    }

    // Wide unblinking eerie Pure Titan eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090608';
    ctx.beginPath();
    ctx.arc(6.8, -3, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Gaping smiling/screaming Pure Titan mouth with white teeth!
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(6, 7, 7.5, pt.grin ? 4.8 : 6.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(1, 3.2, 10, 2.4);
    ctx.fillRect(1, 8.8, 10, 2.2);
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
}

