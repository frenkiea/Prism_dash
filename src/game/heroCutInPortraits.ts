/**
 * High-craft cel-shaded anime side-profile vector busts for unlockable heroes
 * that don't use a generated JPEG portrait (gold-knight, shadow-ninja, cyber-agent,
 * dan-brawler, steve-miner, plumber-hero), plus a clean stylized silhouette fallback.
 *
 * Every bust is drawn ONCE into an offscreen HTMLCanvasElement (~780x400, facing right,
 * extended hand/weapon reaching ~cx=0.82, cy=0.44) and then sliced along the identical
 * lower diagonal Tulen Gojo Satoru ink-slash seam by HeroCutInEffect.
 */

export type VectorBustId =
  | 'gold-knight'
  | 'shadow-ninja'
  | 'cyber-agent'
  | 'dan-brawler'
  | 'steve-miner'
  | 'plumber-hero';

export function isVectorBustSkin(skinId: string): skinId is VectorBustId {
  return (
    skinId === 'gold-knight' ||
    skinId === 'shadow-ninja' ||
    skinId === 'cyber-agent' ||
    skinId === 'dan-brawler' ||
    skinId === 'steve-miner' ||
    skinId === 'plumber-hero'
  );
}

/** Shared anime cel-shading stroke helper (crisp dark ink outline + optional luminous outer rim). */
function strokeAndFill(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  ink = '#07040e',
  lineWidth = 4.2,
  rimColor?: string,
  rimOffsetX = 2.6,
  rimOffsetY = -2.2
): void {
  if (rimColor) {
    ctx.save();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = lineWidth + 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.translate(rimOffsetX, rimOffsetY);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** Draws crisp anime side-profile face + jaw + ear + neck centered around head origin. */
function drawAnimeSideFace(
  ctx: CanvasRenderingContext2D,
  skinBase: string,
  skinShadow: string,
  eyeColor: string,
  rimColor: string,
  options?: { browColor?: string; mustache?: boolean; smirk?: boolean; visorColor?: string; maskColor?: string }
): void {
  // Neck with cel shadow
  ctx.beginPath();
  ctx.moveTo(156, 178);
  ctx.lineTo(205, 174);
  ctx.lineTo(212, 232);
  ctx.lineTo(148, 228);
  ctx.closePath();
  strokeAndFill(ctx, skinShadow, '#07040e', 4);

  // Sharp anime side profile head & jawline facing right
  ctx.beginPath();
  ctx.moveTo(166, 98);
  ctx.lineTo(232, 102);
  ctx.lineTo(240, 128);
  ctx.lineTo(256, 149); // crisp anime nose bridge/tip
  ctx.lineTo(244, 156);
  ctx.lineTo(248, 166); // upper lip
  ctx.lineTo(243, 173); // lower lip
  ctx.lineTo(244, 186); // sharp chin
  ctx.lineTo(214, 198); // angular jawline
  ctx.lineTo(176, 179);
  ctx.lineTo(154, 150);
  ctx.closePath();
  const faceGrad = ctx.createLinearGradient(165, 105, 255, 190);
  faceGrad.addColorStop(0, skinShadow);
  faceGrad.addColorStop(0.52, skinBase);
  faceGrad.addColorStop(1, '#fff1e6');
  strokeAndFill(ctx, faceGrad, '#07040e', 4.2, rimColor, 2.5, -1.2);

  // Subtle cheekbone / jaw cel-shadow wedge
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(174, 160);
  ctx.lineTo(218, 188);
  ctx.lineTo(239, 184);
  ctx.lineTo(214, 197);
  ctx.lineTo(176, 178);
  ctx.closePath();
  ctx.fill();

  // Ear
  ctx.beginPath();
  ctx.moveTo(172, 134);
  ctx.quadraticCurveTo(156, 136, 161, 156);
  ctx.quadraticCurveTo(166, 166, 176, 160);
  ctx.closePath();
  strokeAndFill(ctx, skinBase, '#07040e', 3.2);
  ctx.strokeStyle = skinShadow;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(169, 148, 5.5, 0.8, 4.1);
  ctx.stroke();

  if (options?.maskColor) {
    // Lower-face shinobi mask
    ctx.beginPath();
    ctx.moveTo(156, 152);
    ctx.lineTo(248, 145);
    ctx.lineTo(249, 188);
    ctx.lineTo(214, 206);
    ctx.lineTo(152, 208);
    ctx.closePath();
    strokeAndFill(ctx, options.maskColor, '#07040e', 4, rimColor, 2, -1);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(182, 166);
    ctx.lineTo(242, 161);
    ctx.moveTo(178, 180);
    ctx.lineTo(238, 177);
    ctx.stroke();
  } else {
    // Mouth / fierce smirk
    ctx.strokeStyle = '#07040e';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (options?.smirk) {
      ctx.moveTo(226, 174);
      ctx.quadraticCurveTo(238, 175, 244, 169);
    } else {
      ctx.moveTo(228, 173);
      ctx.lineTo(244, 171);
    }
    ctx.stroke();

    if (options?.mustache) {
      ctx.beginPath();
      ctx.moveTo(222, 162);
      ctx.quadraticCurveTo(236, 154, 255, 160);
      ctx.quadraticCurveTo(254, 170, 245, 168);
      ctx.quadraticCurveTo(239, 172, 232, 168);
      ctx.quadraticCurveTo(224, 171, 219, 165);
      ctx.closePath();
      strokeAndFill(ctx, '#1f120b', '#07040e', 2.8);
    }
  }

  if (options?.visorColor) {
    // Sleek futuristic prismatic visor across eyes
    ctx.beginPath();
    ctx.moveTo(160, 125);
    ctx.lineTo(248, 120);
    ctx.lineTo(256, 134);
    ctx.lineTo(242, 144);
    ctx.lineTo(164, 143);
    ctx.closePath();
    const vg = ctx.createLinearGradient(170, 120, 255, 144);
    vg.addColorStop(0, '#082f49');
    vg.addColorStop(0.5, options.visorColor);
    vg.addColorStop(0.82, '#ffffff');
    vg.addColorStop(1, options.visorColor);
    strokeAndFill(ctx, vg, '#050814', 3.8, options.visorColor, 2.2, 0);
    // Diagonal reflection slash
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.moveTo(212, 122);
    ctx.lineTo(228, 121);
    ctx.lineTo(215, 143);
    ctx.lineTo(202, 143);
    ctx.closePath();
    ctx.fill();
  } else {
    // Sharp fierce anime eye (un-flared crisp iris like Gojo's Six Eyes!)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(214, 130);
    ctx.lineTo(237, 133);
    ctx.lineTo(234, 141);
    ctx.lineTo(218, 139);
    ctx.closePath();
    ctx.fill();

    // Iris + pupil
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(230, 136, 4.6, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07040e';
    ctx.beginPath();
    ctx.arc(231.5, 136, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(228.5, 134.4, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Bold upper lash & fierce angled eyebrow
    ctx.strokeStyle = '#07040e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(212, 129);
    ctx.lineTo(239, 133);
    ctx.stroke();

    ctx.strokeStyle = options?.browColor ?? '#111827';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(207, 118);
    ctx.lineTo(240, 128);
    ctx.stroke();
  }
}

/** Renders the requested stylized anime vector bust onto a 780x400 canvas. */
export function paintStylizedHeroBust(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  skinId: string,
  primaryColor: string,
  rimColor: string
): void {
  ctx.save();
  ctx.scale(w / 780, h / 400);

  switch (skinId) {
    case 'gold-knight':
      drawGoldKnightBust(ctx);
      break;
    case 'shadow-ninja':
      drawShadowNinjaBust(ctx);
      break;
    case 'cyber-agent':
      drawCyberAgentBust(ctx);
      break;
    case 'dan-brawler':
      drawDanBrawlerBust(ctx);
      break;
    case 'steve-miner':
      drawSteveMinerBust(ctx);
      break;
    case 'plumber-hero':
      drawPlumberHeroBust(ctx);
      break;
    default:
      drawFallbackHeroBust(ctx, primaryColor, rimColor);
      break;
  }

  ctx.restore();
}

function drawGoldKnightBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#fef08a';
  // Flowing crimson royal plume billowing left
  ctx.beginPath();
  ctx.moveTo(192, 68);
  ctx.bezierCurveTo(126, 14, 52, 34, 18, 86);
  ctx.bezierCurveTo(60, 74, 88, 80, 114, 102);
  ctx.bezierCurveTo(68, 104, 34, 122, 14, 154);
  ctx.bezierCurveTo(72, 140, 114, 134, 158, 116);
  ctx.closePath();
  const plumeGrad = ctx.createLinearGradient(20, 40, 195, 115);
  plumeGrad.addColorStop(0, '#7f1d1d');
  plumeGrad.addColorStop(0.55, '#dc2626');
  plumeGrad.addColorStop(1, '#f87171');
  strokeAndFill(ctx, plumeGrad, '#0a0508', 4.5, '#fca5a5', 2, -2.5);

  // Flowing royal crimson cloak behind armor
  ctx.beginPath();
  ctx.moveTo(140, 196);
  ctx.lineTo(12, 272);
  ctx.lineTo(0, 398);
  ctx.lineTo(290, 398);
  ctx.lineTo(280, 210);
  ctx.closePath();
  const capeGrad = ctx.createLinearGradient(10, 220, 220, 380);
  capeGrad.addColorStop(0, '#450a0a');
  capeGrad.addColorStop(0.55, '#991b1b');
  capeGrad.addColorStop(1, '#dc2626');
  strokeAndFill(ctx, capeGrad, '#0a0508', 4.5, rim, -2, -2);

  // Armored chest & gorget collar
  ctx.beginPath();
  ctx.moveTo(106, 212);
  ctx.lineTo(240, 196);
  ctx.lineTo(318, 228);
  ctx.lineTo(298, 392);
  ctx.lineTo(54, 392);
  ctx.closePath();
  const chestGrad = ctx.createLinearGradient(80, 200, 300, 360);
  chestGrad.addColorStop(0, '#78350f');
  chestGrad.addColorStop(0.4, '#d97706');
  chestGrad.addColorStop(0.75, '#facc15');
  chestGrad.addColorStop(1, '#fef9c3');
  strokeAndFill(ctx, chestGrad, '#090603', 4.8, rim, 2.5, -2);

  // Layered gold shoulder pauldron
  ctx.beginPath();
  ctx.moveTo(116, 212);
  ctx.quadraticCurveTo(186, 178, 248, 224);
  ctx.lineTo(222, 286);
  ctx.quadraticCurveTo(156, 294, 98, 270);
  ctx.closePath();
  strokeAndFill(ctx, chestGrad, '#090603', 4.8, rim, 2, -2.5);

  // Crested golden paladin helmet facing right
  ctx.beginPath();
  ctx.moveTo(142, 168);
  ctx.quadraticCurveTo(132, 76, 210, 62);
  ctx.quadraticCurveTo(260, 64, 266, 122);
  ctx.lineTo(276, 148); // pointed visor beak
  ctx.lineTo(254, 186);
  ctx.lineTo(208, 204);
  ctx.lineTo(154, 194);
  ctx.closePath();
  const helmGrad = ctx.createLinearGradient(140, 70, 274, 184);
  helmGrad.addColorStop(0, '#92400e');
  helmGrad.addColorStop(0.42, '#eab308');
  helmGrad.addColorStop(0.78, '#fef08a');
  helmGrad.addColorStop(1, '#ffffff');
  strokeAndFill(ctx, helmGrad, '#090603', 4.8, rim, 2.8, -2.2);

  // Helmet crest ridge
  ctx.beginPath();
  ctx.moveTo(160, 82);
  ctx.quadraticCurveTo(212, 34, 250, 74);
  ctx.lineTo(234, 88);
  ctx.quadraticCurveTo(205, 66, 172, 92);
  ctx.closePath();
  strokeAndFill(ctx, '#fde047', '#090603', 3.6);

  // Dark visor slit + piercing luminous golden eye gleam
  ctx.beginPath();
  ctx.moveTo(198, 128);
  ctx.lineTo(266, 124);
  ctx.lineTo(270, 139);
  ctx.lineTo(206, 144);
  ctx.closePath();
  strokeAndFill(ctx, '#090603', '#090603', 2);

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(228, 132);
  ctx.lineTo(256, 130);
  ctx.lineTo(248, 137);
  ctx.lineTo(232, 137);
  ctx.closePath();
  ctx.fill();

  // Extended armored sword arm thrusting straight right-upward
  ctx.beginPath();
  ctx.moveTo(240, 226);
  ctx.lineTo(418, 194);
  ctx.lineTo(422, 236);
  ctx.lineTo(252, 286);
  ctx.closePath();
  strokeAndFill(ctx, chestGrad, '#090603', 4.6, rim, 2, -2);

  // EXCALIBUR holy golden broadsword blade thrust to (668, 152)
  ctx.beginPath();
  ctx.moveTo(436, 196);
  ctx.lineTo(668, 146);
  ctx.lineTo(632, 178);
  ctx.lineTo(440, 224);
  ctx.closePath();
  const bladeGrad = ctx.createLinearGradient(435, 195, 668, 148);
  bladeGrad.addColorStop(0, '#facc15');
  bladeGrad.addColorStop(0.5, '#fef9c3');
  bladeGrad.addColorStop(1, '#ffffff');
  strokeAndFill(ctx, bladeGrad, '#090603', 4.2, '#fde047', 2.8, -2.5);

  // Blade fuller gleam line
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(452, 209);
  ctx.lineTo(626, 164);
  ctx.stroke();

  // Ornate winged golden crossguard
  ctx.beginPath();
  ctx.moveTo(418, 158);
  ctx.lineTo(446, 172);
  ctx.lineTo(454, 248);
  ctx.lineTo(426, 260);
  ctx.lineTo(422, 212);
  ctx.closePath();
  strokeAndFill(ctx, '#f59e0b', '#090603', 4, rim, 2, -1);

  // Gauntlet fist gripping hilt
  ctx.beginPath();
  ctx.moveTo(392, 188);
  ctx.lineTo(436, 184);
  ctx.lineTo(440, 234);
  ctx.lineTo(396, 238);
  ctx.closePath();
  strokeAndFill(ctx, '#fde047', '#090603', 4.2, rim, 1.5, -1.5);
  // Blue sapphire jewel in crossguard
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(438, 198);
  ctx.lineTo(448, 208);
  ctx.lineTo(438, 218);
  ctx.lineTo(428, 208);
  ctx.closePath();
  ctx.fill();
}

function drawShadowNinjaBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#c084fc';
  // Flowing neon-violet silk scarf trailing left dynamically
  ctx.beginPath();
  ctx.moveTo(164, 192);
  ctx.bezierCurveTo(96, 148, 42, 152, 8, 128);
  ctx.bezierCurveTo(38, 176, 84, 186, 126, 210);
  ctx.bezierCurveTo(72, 212, 34, 224, 4, 244);
  ctx.bezierCurveTo(64, 250, 118, 238, 168, 228);
  ctx.closePath();
  const scarfGrad = ctx.createLinearGradient(10, 150, 190, 220);
  scarfGrad.addColorStop(0, '#581c87');
  scarfGrad.addColorStop(0.55, '#9333ea');
  scarfGrad.addColorStop(1, '#e879f9');
  strokeAndFill(ctx, scarfGrad, '#06030d', 4.2, '#e879f9', 2, -2);

  // Dark obsidian shinobi torso & raised stealth shoulder
  ctx.beginPath();
  ctx.moveTo(74, 232);
  ctx.lineTo(246, 194);
  ctx.lineTo(304, 246);
  ctx.lineTo(270, 394);
  ctx.lineTo(22, 394);
  ctx.closePath();
  const suitGrad = ctx.createLinearGradient(40, 210, 290, 360);
  suitGrad.addColorStop(0, '#110a1f');
  suitGrad.addColorStop(0.6, '#1e1338');
  suitGrad.addColorStop(1, '#3b1e6e');
  strokeAndFill(ctx, suitGrad, '#05020a', 4.6, rim, 2.5, -2);

  // High wrapped purple scarf collar
  ctx.beginPath();
  ctx.moveTo(132, 188);
  ctx.lineTo(248, 176);
  ctx.lineTo(258, 228);
  ctx.lineTo(142, 244);
  ctx.closePath();
  strokeAndFill(ctx, scarfGrad, '#05020a', 4.2, '#f0abfc', 2, -1.5);

  // Face with lower ninja mask + piercing luminous violet eye
  drawAnimeSideFace(ctx, '#f2d3c2', '#c89b87', '#e879f9', rim, {
    maskColor: '#170f2b',
    browColor: '#0f0a1d',
  });

  // Sleek ninja cowl hood + dramatic wind-swept hair/crest spikes
  ctx.beginPath();
  ctx.moveTo(156, 156);
  ctx.lineTo(126, 128);
  ctx.lineTo(96, 118);
  ctx.lineTo(130, 96);
  ctx.lineTo(106, 68);
  ctx.lineTo(164, 72);
  ctx.lineTo(188, 42);
  ctx.lineTo(214, 72);
  ctx.lineTo(248, 78);
  ctx.lineTo(254, 116);
  ctx.lineTo(226, 114);
  ctx.lineTo(208, 124);
  ctx.lineTo(184, 120);
  ctx.lineTo(176, 148);
  ctx.closePath();
  strokeAndFill(ctx, '#1b1133', '#05020a', 4.4, rim, 2.5, -2.2);

  // Metallic purple forehead plate band
  ctx.beginPath();
  ctx.moveTo(154, 114);
  ctx.lineTo(248, 108);
  ctx.lineTo(248, 124);
  ctx.lineTo(156, 129);
  ctx.closePath();
  strokeAndFill(ctx, '#6b21a8', '#05020a', 3.2);
  ctx.fillStyle = '#e9d5ff';
  ctx.fillRect(216, 111, 24, 10);

  // Extended right arm throwing massive razor Fuma Shuriken forward
  ctx.beginPath();
  ctx.moveTo(246, 224);
  ctx.lineTo(506, 178);
  ctx.lineTo(512, 214);
  ctx.lineTo(258, 274);
  ctx.closePath();
  strokeAndFill(ctx, suitGrad, '#05020a', 4.6, rim, 2, -2);
  // Purple forearm bandages
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(418, 195);
  ctx.lineTo(432, 227);
  ctx.moveTo(444, 190);
  ctx.lineTo(458, 222);
  ctx.moveTo(470, 185);
  ctx.lineTo(484, 217);
  ctx.stroke();

  // Giant razor 4-blade violet-obsidian Fuma Shuriken held at fingertips (cx~590, cy~168)
  ctx.save();
  ctx.translate(588, 168);
  ctx.rotate(-0.22);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.quadraticCurveTo(54, -26, 86, -4);
    ctx.quadraticCurveTo(48, 8, 14, 12);
    ctx.closePath();
    const bg = ctx.createLinearGradient(12, -16, 84, 0);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.6, '#a855f7');
    bg.addColorStop(1, '#faf5ff');
    strokeAndFill(ctx, bg, '#05020a', 3.4, '#e879f9', 1.8, -1.2);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  strokeAndFill(ctx, '#0f0720', '#f0abfc', 3.5);
  ctx.restore();

  // Gloved throwing hand overlapping shuriken hub
  ctx.beginPath();
  ctx.moveTo(498, 176);
  ctx.lineTo(560, 162);
  ctx.lineTo(568, 174);
  ctx.lineTo(548, 196);
  ctx.lineTo(506, 214);
  ctx.closePath();
  strokeAndFill(ctx, '#1e1338', '#05020a', 3.8, rim, 1.5, -1.5);
}

function drawCyberAgentBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#38bdf8';
  // High-tech obsidian-cyan stealth mantle
  ctx.beginPath();
  ctx.moveTo(44, 240);
  ctx.lineTo(240, 196);
  ctx.lineTo(314, 236);
  ctx.lineTo(286, 394);
  ctx.lineTo(12, 394);
  ctx.closePath();
  const coatGrad = ctx.createLinearGradient(40, 200, 300, 360);
  coatGrad.addColorStop(0, '#071324');
  coatGrad.addColorStop(0.6, '#0f2942');
  coatGrad.addColorStop(1, '#0284c7');
  strokeAndFill(ctx, coatGrad, '#040914', 4.6, rim, 2.5, -2);

  // High illuminated collar
  ctx.beginPath();
  ctx.moveTo(114, 184);
  ctx.lineTo(222, 166);
  ctx.lineTo(256, 224);
  ctx.lineTo(138, 248);
  ctx.closePath();
  strokeAndFill(ctx, '#0c2238', '#040914', 4.2, '#00f0ff', 2.2, -2);

  // Crisp anime face with glowing cyan prismatic visor
  drawAnimeSideFace(ctx, '#f4d9cb', '#cba390', '#00f0ff', '#00f0ff', {
    visorColor: '#00f0ff',
  });

  // Swept spiky silver-white anime hair
  ctx.beginPath();
  ctx.moveTo(156, 152);
  ctx.lineTo(118, 146);
  ctx.lineTo(136, 126);
  ctx.lineTo(94, 108);
  ctx.lineTo(134, 92);
  ctx.lineTo(116, 56);
  ctx.lineTo(166, 70);
  ctx.lineTo(186, 34);
  ctx.lineTo(214, 68);
  ctx.lineTo(248, 52);
  ctx.lineTo(244, 88);
  ctx.lineTo(268, 92);
  ctx.lineTo(246, 114);
  ctx.lineTo(224, 120);
  ctx.lineTo(192, 114);
  ctx.lineTo(176, 134);
  ctx.closePath();
  const hairGrad = ctx.createLinearGradient(110, 48, 260, 132);
  hairGrad.addColorStop(0, '#64748b');
  hairGrad.addColorStop(0.5, '#e2e8f0');
  hairGrad.addColorStop(1, '#ffffff');
  strokeAndFill(ctx, hairGrad, '#040914', 4.2, '#00f0ff', 2.6, -2);

  // Extended cybernetic arm
  ctx.beginPath();
  ctx.moveTo(234, 224);
  ctx.lineTo(448, 192);
  ctx.lineTo(454, 232);
  ctx.lineTo(248, 282);
  ctx.closePath();
  strokeAndFill(ctx, coatGrad, '#040914', 4.6, rim, 2, -2);

  // Sleek Orbital Ion Railgun barrel extending straight to (656, 168)
  ctx.beginPath();
  ctx.moveTo(410, 174);
  ctx.lineTo(656, 148);
  ctx.lineTo(650, 172);
  ctx.lineTo(490, 190);
  ctx.lineTo(492, 200);
  ctx.lineTo(644, 184);
  ctx.lineTo(632, 206);
  ctx.lineTo(412, 228);
  ctx.closePath();
  const gunGrad = ctx.createLinearGradient(410, 170, 650, 195);
  gunGrad.addColorStop(0, '#0f172a');
  gunGrad.addColorStop(0.55, '#334155');
  gunGrad.addColorStop(1, '#e0f2fe');
  strokeAndFill(ctx, gunGrad, '#040914', 4.2, '#00f0ff', 2.5, -2);

  // Glowing ion core channel inside split railgun barrel
  ctx.fillStyle = '#00f0ff';
  ctx.beginPath();
  ctx.moveTo(450, 186);
  ctx.lineTo(648, 166);
  ctx.lineTo(644, 177);
  ctx.lineTo(452, 198);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(464, 180, 110, 4);
}

function drawDanBrawlerBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#fb923c';
  // Flowing crimson headband tails whipping fiercely left
  ctx.beginPath();
  ctx.moveTo(156, 112);
  ctx.bezierCurveTo(106, 86, 52, 98, 14, 72);
  ctx.bezierCurveTo(48, 114, 88, 114, 134, 126);
  ctx.bezierCurveTo(84, 132, 46, 148, 16, 172);
  ctx.bezierCurveTo(72, 162, 118, 148, 162, 132);
  ctx.closePath();
  strokeAndFill(ctx, '#dc2626', '#0a0403', 4, '#fca5a5', 2, -2);

  // Muscular sleeveless white-orange martial arts gi torso
  ctx.beginPath();
  ctx.moveTo(64, 222);
  ctx.lineTo(248, 196);
  ctx.lineTo(312, 248);
  ctx.lineTo(284, 394);
  ctx.lineTo(26, 394);
  ctx.closePath();
  const giGrad = ctx.createLinearGradient(50, 200, 280, 360);
  giGrad.addColorStop(0, '#cbd5e1');
  giGrad.addColorStop(0.55, '#f8fafc');
  giGrad.addColorStop(1, '#ffedd5');
  strokeAndFill(ctx, giGrad, '#0a0403', 4.6, rim, 2.4, -2);

  // Orange trim lapel
  ctx.beginPath();
  ctx.moveTo(158, 202);
  ctx.lineTo(234, 326);
  ctx.lineTo(264, 312);
  ctx.lineTo(206, 198);
  ctx.closePath();
  strokeAndFill(ctx, '#ea580c', '#0a0403', 3.6);

  // Intense anime side face with fierce smirk
  drawAnimeSideFace(ctx, '#f6cfb5', '#c88c68', '#f97316', rim, {
    browColor: '#1f120b',
    smirk: true,
  });

  // Spiky dark-brown arcade anime hair
  ctx.beginPath();
  ctx.moveTo(158, 148);
  ctx.lineTo(118, 122);
  ctx.lineTo(136, 98);
  ctx.lineTo(106, 66);
  ctx.lineTo(158, 66);
  ctx.lineTo(182, 30);
  ctx.lineTo(212, 62);
  ctx.lineTo(250, 48);
  ctx.lineTo(246, 86);
  ctx.lineTo(266, 96);
  ctx.lineTo(242, 114);
  ctx.lineTo(174, 118);
  ctx.closePath();
  strokeAndFill(ctx, '#29170f', '#0a0403', 4.4, rim, 2.8, -2.2);

  // Iconic crimson headband across forehead
  ctx.beginPath();
  ctx.moveTo(148, 108);
  ctx.lineTo(246, 104);
  ctx.lineTo(248, 123);
  ctx.lineTo(152, 126);
  ctx.closePath();
  strokeAndFill(ctx, '#dc2626', '#0a0403', 3.8, '#fde047', 1.8, -1.5);

  // Powerful punching muscular arm thrust forward-right
  ctx.beginPath();
  ctx.moveTo(234, 218);
  ctx.lineTo(506, 174);
  ctx.lineTo(514, 224);
  ctx.lineTo(252, 282);
  ctx.closePath();
  const armGrad = ctx.createLinearGradient(250, 195, 500, 235);
  armGrad.addColorStop(0, '#d89b76');
  armGrad.addColorStop(0.55, '#f6cfb5');
  armGrad.addColorStop(1, '#ffedd5');
  strokeAndFill(ctx, armGrad, '#0a0403', 4.6, rim, 2.2, -2);

  // Red wrist tape wrap
  ctx.beginPath();
  ctx.moveTo(466, 178);
  ctx.lineTo(526, 168);
  ctx.lineTo(532, 226);
  ctx.lineTo(474, 230);
  ctx.closePath();
  strokeAndFill(ctx, '#dc2626', '#0a0403', 4, '#fde047', 1.5, -1.5);

  // Oversized dramatic fiery-rimmed punching fist! (front knuckle ~636, 186)
  ctx.beginPath();
  ctx.moveTo(520, 152);
  ctx.lineTo(616, 144);
  ctx.quadraticCurveTo(646, 156, 642, 194);
  ctx.quadraticCurveTo(638, 230, 608, 238);
  ctx.lineTo(524, 232);
  ctx.closePath();
  const fistGrad = ctx.createLinearGradient(520, 150, 642, 224);
  fistGrad.addColorStop(0, '#d89b76');
  fistGrad.addColorStop(0.55, '#fed7aa');
  fistGrad.addColorStop(1, '#fef08a');
  strokeAndFill(ctx, fistGrad, '#0a0403', 4.8, '#f97316', 3.4, -1.5);

  // Crisp anime knuckle crease lines
  ctx.strokeStyle = '#0a0403';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(582, 148);
  ctx.lineTo(582, 200);
  ctx.moveTo(604, 147);
  ctx.lineTo(604, 202);
  ctx.moveTo(624, 152);
  ctx.lineTo(624, 202);
  ctx.moveTo(552, 204);
  ctx.lineTo(616, 200);
  ctx.stroke();
}

function drawSteveMinerBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#38bdf8';
  // Dynamic sharp angular anime-styled cyan miner tunic + diamond pauldron
  ctx.beginPath();
  ctx.moveTo(56, 228);
  ctx.lineTo(250, 192);
  ctx.lineTo(318, 238);
  ctx.lineTo(292, 394);
  ctx.lineTo(22, 394);
  ctx.closePath();
  const tunicGrad = ctx.createLinearGradient(50, 200, 300, 370);
  tunicGrad.addColorStop(0, '#0e7490');
  tunicGrad.addColorStop(0.6, '#06b6d4');
  tunicGrad.addColorStop(1, '#67e8f9');
  strokeAndFill(ctx, tunicGrad, '#04111c', 4.6, rim, 2.5, -2);

  // Faceted diamond shoulder armor plate
  ctx.beginPath();
  ctx.moveTo(106, 206);
  ctx.lineTo(192, 182);
  ctx.lineTo(246, 220);
  ctx.lineTo(212, 282);
  ctx.lineTo(94, 266);
  ctx.closePath();
  const diaGrad = ctx.createLinearGradient(100, 190, 240, 270);
  diaGrad.addColorStop(0, '#0284c7');
  diaGrad.addColorStop(0.5, '#38bdf8');
  diaGrad.addColorStop(1, '#e0f2fe');
  strokeAndFill(ctx, diaGrad, '#04111c', 4.6, '#bae6fd', 2.4, -2);

  // Heroic side-profile face (stylized anime adventurer with goatee beard & vivid cyan-blue eyes)
  drawAnimeSideFace(ctx, '#e2b28e', '#b37d59', '#38bdf8', rim, {
    browColor: '#3b2416',
  });
  // Rugged chin beard trim
  ctx.fillStyle = '#4a2c1a';
  ctx.beginPath();
  ctx.moveTo(212, 184);
  ctx.lineTo(244, 179);
  ctx.lineTo(244, 187);
  ctx.lineTo(214, 197);
  ctx.closePath();
  ctx.fill();

  // Sharp angular chestnut-brown faceted hair
  ctx.beginPath();
  ctx.moveTo(154, 152);
  ctx.lineTo(132, 126);
  ctx.lineTo(136, 72);
  ctx.lineTo(182, 54);
  ctx.lineTo(246, 62);
  ctx.lineTo(254, 108);
  ctx.lineTo(234, 114);
  ctx.lineTo(222, 104);
  ctx.lineTo(188, 108);
  ctx.lineTo(176, 134);
  ctx.closePath();
  strokeAndFill(ctx, '#4a2c1a', '#04111c', 4.4, rim, 2.6, -2);

  // Diamond helmet visor crest accent
  ctx.beginPath();
  ctx.moveTo(148, 86);
  ctx.lineTo(248, 82);
  ctx.lineTo(252, 102);
  ctx.lineTo(150, 106);
  ctx.closePath();
  strokeAndFill(ctx, diaGrad, '#04111c', 3.4, '#e0f2fe', 1.8, -1.5);

  // Extended arm thrusting gleaming faceted Diamond Pickaxe forward-right
  ctx.beginPath();
  ctx.moveTo(234, 224);
  ctx.lineTo(448, 188);
  ctx.lineTo(454, 228);
  ctx.lineTo(250, 278);
  ctx.closePath();
  strokeAndFill(ctx, '#e2b28e', '#04111c', 4.6, rim, 2, -2);

  // Pickaxe wooden shaft angled powerfully forward
  ctx.beginPath();
  ctx.moveTo(392, 238);
  ctx.lineTo(596, 150);
  ctx.lineTo(606, 170);
  ctx.lineTo(404, 258);
  ctx.closePath();
  strokeAndFill(ctx, '#78350f', '#04111c', 4);

  // Gleaming huge faceted DIAMOND PICKAXE HEAD at tip (cx~604, cy~164)
  ctx.beginPath();
  ctx.moveTo(526, 84);
  ctx.lineTo(618, 122);
  ctx.lineTo(656, 176);
  ctx.lineTo(628, 250);
  ctx.lineTo(600, 232);
  ctx.lineTo(612, 178);
  ctx.lineTo(584, 148);
  ctx.lineTo(516, 114);
  ctx.closePath();
  const pickGrad = ctx.createLinearGradient(520, 90, 654, 230);
  pickGrad.addColorStop(0, '#0284c7');
  pickGrad.addColorStop(0.45, '#22d3ee');
  pickGrad.addColorStop(0.75, '#e0f2fe');
  pickGrad.addColorStop(1, '#ffffff');
  strokeAndFill(ctx, pickGrad, '#04111c', 4.6, '#67e8f9', 3, -2);

  // Hand gripping shaft
  ctx.beginPath();
  ctx.moveTo(428, 186);
  ctx.lineTo(474, 178);
  ctx.lineTo(480, 224);
  ctx.lineTo(434, 232);
  ctx.closePath();
  strokeAndFill(ctx, '#e2b28e', '#04111c', 4, rim, 1.5, -1);
}

function drawPlumberHeroBust(ctx: CanvasRenderingContext2D): void {
  const rim = '#fb923c';
  // Red tunic + cobalt-blue overalls
  ctx.beginPath();
  ctx.moveTo(62, 226);
  ctx.lineTo(248, 196);
  ctx.lineTo(314, 244);
  ctx.lineTo(286, 394);
  ctx.lineTo(26, 394);
  ctx.closePath();
  const shirtGrad = ctx.createLinearGradient(40, 200, 280, 360);
  shirtGrad.addColorStop(0, '#991b1b');
  shirtGrad.addColorStop(0.55, '#ef4444');
  shirtGrad.addColorStop(1, '#fca5a5');
  strokeAndFill(ctx, shirtGrad, '#0b0505', 4.6, rim, 2.4, -2);

  // Blue overall straps + shiny gold button
  ctx.beginPath();
  ctx.moveTo(132, 214);
  ctx.lineTo(176, 208);
  ctx.lineTo(192, 394);
  ctx.lineTo(118, 394);
  ctx.closePath();
  strokeAndFill(ctx, '#1d4ed8', '#0b0505', 4);
  ctx.beginPath();
  ctx.arc(166, 284, 14, 0, Math.PI * 2);
  strokeAndFill(ctx, '#facc15', '#0b0505', 3.4);

  // Heroic anime face with classic bold mustache
  drawAnimeSideFace(ctx, '#f8d2ba', '#cc9270', '#3b82f6', rim, {
    browColor: '#29170f',
    mustache: true,
    smirk: true,
  });

  // Back brown hair tuft
  ctx.beginPath();
  ctx.moveTo(164, 158);
  ctx.lineTo(126, 168);
  ctx.lineTo(134, 144);
  ctx.lineTo(120, 128);
  ctx.lineTo(162, 114);
  ctx.closePath();
  strokeAndFill(ctx, '#3b2114', '#0b0505', 4);

  // Iconic crimson hero cap with sweeping bill + white star badge
  ctx.beginPath();
  ctx.moveTo(124, 118);
  ctx.bezierCurveTo(116, 46, 212, 30, 254, 88);
  ctx.lineTo(302, 102); // dynamic forward cap visor bill
  ctx.quadraticCurveTo(286, 120, 242, 118);
  ctx.lineTo(136, 128);
  ctx.closePath();
  const capGrad = ctx.createLinearGradient(125, 48, 285, 116);
  capGrad.addColorStop(0, '#991b1b');
  capGrad.addColorStop(0.55, '#ef4444');
  capGrad.addColorStop(1, '#f87171');
  strokeAndFill(ctx, capGrad, '#0b0505', 4.6, '#fde047', 2.6, -2.2);

  // White circular star emblem on cap front
  ctx.beginPath();
  ctx.ellipse(226, 86, 18, 16, -0.15, 0, Math.PI * 2);
  strokeAndFill(ctx, '#ffffff', '#0b0505', 3);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const b = a + Math.PI / 5;
    const ox = 226 + Math.cos(a) * 10.5;
    const oy = 86 + Math.sin(a) * 10.5;
    const ix = 226 + Math.cos(b) * 4.5;
    const iy = 86 + Math.sin(b) * 4.5;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();

  // Extended right red sleeve launching Fire Star
  ctx.beginPath();
  ctx.moveTo(236, 224);
  ctx.lineTo(506, 182);
  ctx.lineTo(512, 224);
  ctx.lineTo(250, 282);
  ctx.closePath();
  strokeAndFill(ctx, shirtGrad, '#0b0505', 4.6, rim, 2, -2);

  // Crisp white gloved open palm pushing Fire Star forward (~614, 178)
  ctx.beginPath();
  ctx.moveTo(496, 178);
  ctx.lineTo(548, 162);
  ctx.lineTo(582, 134);
  ctx.lineTo(596, 144);
  ctx.lineTo(582, 170);
  ctx.lineTo(622, 160);
  ctx.lineTo(626, 176);
  ctx.lineTo(592, 192);
  ctx.lineTo(614, 200);
  ctx.lineTo(604, 214);
  ctx.lineTo(548, 222);
  ctx.lineTo(502, 226);
  ctx.closePath();
  strokeAndFill(ctx, '#f8fafc', '#0b0505', 4.2, '#fde047', 2.8, -1.8);
}

function drawFallbackHeroBust(
  ctx: CanvasRenderingContext2D,
  primaryColor: string,
  rimColor: string
): void {
  // Dramatic silhouetted anime warrior bust if an external asset hasn't loaded yet
  ctx.beginPath();
  ctx.moveTo(46, 232);
  ctx.lineTo(246, 194);
  ctx.lineTo(312, 238);
  ctx.lineTo(286, 394);
  ctx.lineTo(18, 394);
  ctx.closePath();
  strokeAndFill(ctx, '#111827', '#04060d', 4.6, rimColor, 2.4, -2);

  drawAnimeSideFace(ctx, '#e2e8f0', '#94a3b8', primaryColor, rimColor);

  ctx.beginPath();
  ctx.moveTo(154, 148);
  ctx.lineTo(110, 120);
  ctx.lineTo(132, 92);
  ctx.lineTo(108, 56);
  ctx.lineTo(164, 68);
  ctx.lineTo(188, 34);
  ctx.lineTo(216, 68);
  ctx.lineTo(254, 62);
  ctx.lineTo(248, 112);
  ctx.lineTo(176, 120);
  ctx.closePath();
  strokeAndFill(ctx, '#1e293b', '#04060d', 4.4, rimColor, 2.5, -2);

  ctx.beginPath();
  ctx.moveTo(240, 222);
  ctx.lineTo(548, 170);
  ctx.lineTo(558, 208);
  ctx.lineTo(254, 276);
  ctx.closePath();
  strokeAndFill(ctx, '#111827', '#04060d', 4.4, rimColor, 2.2, -2);
}
