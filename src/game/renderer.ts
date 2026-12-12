import {
  drawCustomBeamSkill,
  drawCustomUltimateSkill,
  drawThemedUltTrench,
  type ThemedUltWakePath,
} from './characterSkillVfx';
import {
  drawAttackTitanForm,
  drawColossalTitanForm,
  drawErenTitanExplosion,
  drawFoundingTitanForm,
  drawFoundingTitanSkyAndRumbling,
} from './erenVfx';
import { GojoCutInEffect } from './gojoCutIn';
import { HeroCutInEffect } from './heroCutIn';
import { BIOMES, CUBE_SKINS, TILE } from './levels';
import { drawPixelCharacter, type PixelAnimState } from './pixelCharacter';
import {
  getHollowPurpleSphere,
  getKamehamehaCapsule,
  getObstacleDynamicY,
  HOLLOW_PURPLE_END_SCALE,
  HOLLOW_PURPLE_HALF_HEIGHT_PX,
  HOLLOW_PURPLE_RANGE_PX,
  HOLLOW_PURPLE_START_SCALE,
} from './physics';
import type {
  BiomePalette,
  CubeSkin,
  GameEvent,
  GamePhase,
  HollowPurpleState,
  KamehamehaState,
  Obstacle,
  SimulationState,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: 'square' | 'diamond' | 'shard';
}

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface TrailGhost {
  active: boolean;
  x: number;
  y: number;
  rotation: number;
  life: number;
  maxLife: number;
}

interface FloatingCallout {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface RockDebris {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  fill: string;
  highlight: string;
  rim: string;
  gravity: number;
  bounces: number;
  variant: number;
}

interface DustPlume {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PurpleLightPath {
  /** World X apex where the compact sphere launched */
  startX: number;
  /** Current world X front reached by the expanding sphere */
  endX: number;
  /** Target end of the full 60m corridor so the triangle slope & center bloom stay locked */
  expectedEndX: number;
  /** Narrow apex height (px above ground) at startX */
  startTopY: number;
  /** Towering base height (px above ground) at expectedEndX */
  endTopY: number;
  /** Sphere flight center Y at startX (narrow apex) */
  startCoreY: number;
  /** Sphere flight center Y at expectedEndX (wide 60m base) */
  endCoreY: number;
  /** Seconds elapsed since the orb finished carving this stretch */
  coolAge: number;
  /** True while the active Hollow Purple sphere is still extending this stretch */
  active: boolean;
}

const MAX_PARTICLES = 180;
const MAX_ROCKS = 48;
const MAX_DUST = 28;
const MAX_SHOCKWAVES = 20;
const MAX_TRAILS = 6;
const MAX_CALLOUTS = 8;
const MAX_PURPLE_PATHS = 2;

const DASH_EMPTY: number[] = [];
const DASH_4_6: number[] = [4, 6];
const DASH_5_5: number[] = [5, 5];
const DASH_6_5: number[] = [6, 5];
const DASH_8_5: number[] = [8, 5];
const DASH_10_6: number[] = [10, 6];

// Precomputed 24-vertex sawblade unit coordinates (zero Math.cos/sin per sawblade per frame)
const SAWBLADE_TEETH = 12;
const SAWBLADE_VERTS = new Float32Array(SAWBLADE_TEETH * 4);
for (let i = 0; i < SAWBLADE_TEETH * 2; i++) {
  const a = (Math.PI * i) / SAWBLADE_TEETH;
  const rad = i % 2 === 0 ? 1 : 0.72;
  SAWBLADE_VERTS[i * 2] = Math.cos(a) * rad;
  SAWBLADE_VERTS[i * 2 + 1] = Math.sin(a) * rad;
}

const SKIN_BY_ID = new Map<string, CubeSkin>(CUBE_SKINS.map((s) => [s.id, s]));
const ROCK_VX = new Float32Array(8);
const ROCK_VY = new Float32Array(8);

interface GroundSpan {
  start: number;
  end: number;
}

interface StaticGradCache {
  ctx: CanvasRenderingContext2D;
  ammoGlow: CanvasGradient;
  ammoSphere: CanvasGradient;
  energyGlow: CanvasGradient;
  energyCore: CanvasGradient;
  bridgedSlab: CanvasGradient;
  unitPurpleLamp: CanvasGradient;
  pitWarning: CanvasGradient;
}

// Precomputed jagged rock silhouettes (normalized vertex offsets, zero per-frame allocations)
const ROCK_SHAPES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [-0.95, 0.32],
    [-0.58, -0.82],
    [0.18, -0.96],
    [0.92, -0.25],
    [0.68, 0.78],
    [-0.24, 0.92],
  ],
  [
    [-1.05, 0.48],
    [-0.75, -0.45],
    [0.05, -0.78],
    [1.02, -0.32],
    [0.84, 0.56],
    [-0.18, 0.62],
  ],
  [
    [-0.82, 0.65],
    [-0.35, -1.04],
    [0.48, -0.62],
    [0.95, 0.24],
    [0.12, 0.88],
  ],
  [
    [-0.92, -0.15],
    [-0.25, -0.92],
    [0.72, -0.74],
    [0.98, 0.18],
    [0.42, 0.92],
    [-0.64, 0.72],
  ],
];

/**
 * Reusable crisp cartoon pixel-art humanoid renderer (compatible wrapper for previews & overlays).
 */
export function drawCubeSkin(
  ctx: CanvasRenderingContext2D,
  skin: CubeSkin,
  size: number,
  flashWhite = false,
  anim: PixelAnimState = 'idle',
  time = 0
): void {
  drawPixelCharacter(ctx, skin, size, { anim, time, flashWhite });
}

export class PrismDashRenderer {
  private particles: Particle[];
  private particleCursor = 0;
  private rocks: RockDebris[];
  private rockCursor = 0;
  private dust: DustPlume[];
  private dustCursor = 0;
  private shockwaves: Shockwave[];
  private shockwaveCursor = 0;
  private trails: TrailGhost[];
  private trailCursor = 0;
  private callouts: FloatingCallout[];
  private calloutCursor = 0;
  private trailTimer = 0;
  private rockTimer = 0;
  private ambientTime = 0;
  // Persistent glowing purple light & crater paths left behind wherever Hollow Purple traveled
  private purplePaths: PurpleLightPath[] = [];
  // Theme-matched persistent wake corridors for non-Gojo [Q] ultimates (Final Flash, Haki Fist, Spirit Bomb, etc.)
  private themedUltPaths: ThemedUltWakePath[] = [];
  // Top-of-screen Tulen Gojo Satoru style ultimate cut-in when casting Hollow Purple (Q)
  private gojoCutIn = new GojoCutInEffect();
  // Unified Tulen-style diagonal sumi-e ink-slash ultimate cut-in for all other hero skins
  private heroCutIn = new HeroCutInEffect();
  // Visual-only [Q]-style lightning pillar + hand-bite cut-in triggered when Eren presses [B]
  private erenBTransformVisual: HollowPurpleState | null = null;
  // Reusable per-frame scratch arrays & cached CanvasGradients to eliminate GC churn
  private nearbyOpenPits: Obstacle[] = [];
  private nearbyPitsMinX = 0;
  private nearbyPitsMaxX = -1;
  private visiblePits: Obstacle[] = [];
  private visibleOpenPits: Obstacle[] = [];
  private visibleBridgedPits: Obstacle[] = [];
  private groundSegments: GroundSpan[] = [];
  private trenchPits: Obstacle[] = [];
  private trenchSegs: GroundSpan[] = [];
  private gradCache: StaticGradCache | null = null;

  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 0.4,
      color: '#00f0ff',
      rotation: 0,
      vRot: 0,
      shape: 'square',
    }));

    this.rocks = Array.from({ length: MAX_ROCKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rx: 10,
      ry: 8,
      rotation: 0,
      vRot: 0,
      life: 0,
      maxLife: 0.8,
      fill: '#231f3a',
      highlight: '#4c466e',
      rim: '#c084fc',
      gravity: 1450,
      bounces: 0,
      variant: 0,
    }));

    this.dust = Array.from({ length: MAX_DUST }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 10,
      maxRadius: 48,
      life: 0,
      maxLife: 0.55,
      color: 'rgba(126, 34, 206, 0.35)',
    }));

    this.shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 10,
      maxRadius: 90,
      life: 0,
      maxLife: 0.35,
      color: '#00f0ff',
    }));

    this.trails = Array.from({ length: MAX_TRAILS }, () => ({
      active: false,
      x: 0,
      y: 0,
      rotation: 0,
      life: 0,
      maxLife: 0.22,
    }));

    this.callouts = Array.from({ length: MAX_CALLOUTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      text: '',
      color: '#ffb800',
      life: 0,
      maxLife: 0.55,
    }));
  }

  public resetEffects(): void {
    for (const p of this.particles) p.active = false;
    for (const r of this.rocks) r.active = false;
    for (const d of this.dust) d.active = false;
    for (const s of this.shockwaves) s.active = false;
    for (const t of this.trails) t.active = false;
    for (const c of this.callouts) c.active = false;
    this.trailTimer = 0;
    this.rockTimer = 0;
    this.purplePaths = [];
    this.themedUltPaths = [];
    this.erenBTransformVisual = null;
  }

  private spawnRock(
    x: number,
    y: number,
    vx: number,
    vy: number,
    rx: number,
    ry: number,
    maxLife: number,
    fill: string,
    highlight: string,
    rim: string,
    gravity = 1480
  ): void {
    const r = this.rocks[this.rockCursor];
    this.rockCursor = (this.rockCursor + 1) % MAX_ROCKS;
    r.active = true;
    r.x = x;
    r.y = y;
    r.vx = vx;
    r.vy = vy;
    r.rx = rx;
    r.ry = ry;
    r.rotation = Math.random() * Math.PI * 2;
    r.vRot = (Math.random() - 0.5) * 15;
    r.life = maxLife;
    r.maxLife = maxLife;
    r.fill = fill;
    r.highlight = highlight;
    r.rim = rim;
    r.gravity = gravity;
    r.bounces = 0;
    r.variant = Math.floor(Math.random() * ROCK_SHAPES.length);
  }

  private spawnDust(
    x: number,
    y: number,
    vx: number,
    vy: number,
    startRadius: number,
    maxRadius: number,
    maxLife: number,
    color: string
  ): void {
    const d = this.dust[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % MAX_DUST;
    d.active = true;
    d.x = x;
    d.y = y;
    d.vx = vx;
    d.vy = vy;
    d.radius = startRadius;
    d.maxRadius = maxRadius;
    d.life = maxLife;
    d.maxLife = maxLife;
    d.color = color;
  }

  private refreshNearbyOpenPits(obstacles: Obstacle[], minX: number, maxX: number): void {
    const out = this.nearbyOpenPits;
    out.length = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.kind === 'pit' && !o.bridged && o.x + o.w >= minX && o.x <= maxX) {
        out.push(o);
      }
    }
    this.nearbyPitsMinX = minX;
    this.nearbyPitsMaxX = maxX;
  }

  private getStaticGradients(ctx: CanvasRenderingContext2D): StaticGradCache {
    if (this.gradCache && this.gradCache.ctx === ctx) {
      return this.gradCache;
    }
    const ammoGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    ammoGlow.addColorStop(0, 'rgba(0, 240, 255, 0.55)');
    ammoGlow.addColorStop(0.55, 'rgba(2, 132, 199, 0.24)');
    ammoGlow.addColorStop(1, 'rgba(2, 132, 199, 0)');

    const ammoSphere = ctx.createRadialGradient(-3, -3, 2, 0, 0, 12.5);
    ammoSphere.addColorStop(0, '#ffffff');
    ammoSphere.addColorStop(0.45, '#38bdf8');
    ammoSphere.addColorStop(1, '#0284c7');

    const energyGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
    energyGlow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
    energyGlow.addColorStop(0.42, 'rgba(52, 211, 153, 0.42)');
    energyGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');

    const energyCore = ctx.createLinearGradient(-10, -14, 10, 14);
    energyCore.addColorStop(0, '#fef08a');
    energyCore.addColorStop(0.45, '#34d399');
    energyCore.addColorStop(1, '#059669');

    const bridgedSlab = ctx.createLinearGradient(0, 0, 0, 190);
    bridgedSlab.addColorStop(0, '#2e1065');
    bridgedSlab.addColorStop(0.28, '#1b1138');
    bridgedSlab.addColorStop(1, '#090717');

    const unitPurpleLamp = ctx.createRadialGradient(0, 0.08, 0.05, 0, -0.25, 1);
    unitPurpleLamp.addColorStop(0, 'rgba(250, 232, 255, 0.46)');
    unitPurpleLamp.addColorStop(0.48, 'rgba(217, 70, 239, 0.24)');
    unitPurpleLamp.addColorStop(1, 'rgba(88, 28, 135, 0)');

    const pitWarning = ctx.createLinearGradient(0, -40, 0, 2);
    pitWarning.addColorStop(0, 'rgba(9, 13, 26, 0)');
    pitWarning.addColorStop(1, 'rgba(9, 13, 26, 0.74)');

    this.gradCache = {
      ctx,
      ammoGlow,
      ammoSphere,
      energyGlow,
      energyCore,
      bridgedSlab,
      unitPurpleLamp,
      pitWarning,
    };
    return this.gradCache;
  }

  private isOverPit(worldX: number, obstacles: Obstacle[]): boolean {
    if (worldX >= this.nearbyPitsMinX && worldX <= this.nearbyPitsMaxX) {
      const pits = this.nearbyOpenPits;
      for (let i = 0; i < pits.length; i++) {
        const o = pits[i];
        if (!o.bridged && worldX >= o.x && worldX <= o.x + o.w) {
          return true;
        }
      }
      return false;
    }
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.kind === 'pit' && !o.bridged && worldX >= o.x && worldX <= o.x + o.w) {
        return true;
      }
    }
    return false;
  }

  private spawnCallout(x: number, y: number, text: string, color: string): void {
    const c = this.callouts[this.calloutCursor];
    this.calloutCursor = (this.calloutCursor + 1) % MAX_CALLOUTS;
    c.active = true;
    c.x = x;
    c.y = y;
    c.text = text;
    c.color = color;
    c.life = 0.55;
    c.maxLife = 0.55;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: Particle['shape'] = 'square'
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.rotation = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 14;
    p.shape = shape;
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, maxLife = 0.36): void {
    const s = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % MAX_SHOCKWAVES;
    s.active = true;
    s.x = x;
    s.y = y;
    s.radius = 12;
    s.maxRadius = maxRadius;
    s.life = maxLife;
    s.maxLife = maxLife;
    s.color = color;
  }

  private spawnTrail(x: number, y: number, rotation: number): void {
    const t = this.trails[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % MAX_TRAILS;
    t.active = true;
    t.x = x;
    t.y = y;
    t.rotation = rotation;
    t.life = 0.22;
    t.maxLife = 0.22;
  }

  public emitEvents(events: GameEvent[], skin: CubeSkin, biome: BiomePalette): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'jump':
          for (let i = 0; i < 6; i++) {
            this.spawnParticle(
              ev.x + (Math.random() - 0.5) * 24,
              ev.y + 2,
              -80 - Math.random() * 140,
              40 + Math.random() * 130,
              4 + Math.random() * 4,
              0.28 + Math.random() * 0.14,
              skin.primary,
              'square'
            );
          }
          break;
        case 'double_jump':
          this.spawnShockwave(ev.x, ev.y + 12, 108, '#ffb800', 0.38);
          this.spawnShockwave(ev.x, ev.y + 12, 68, '#00f0ff', 0.28);
          this.spawnCallout(ev.x, ev.y + 52, 'NHẢY ĐÔI!', '#ffd23f');
          for (let i = 0; i < 18; i++) {
            const angle = (Math.PI * 2 * i) / 18;
            const spd = 135 + Math.random() * 195;
            this.spawnParticle(
              ev.x,
              ev.y + 10,
              Math.cos(angle) * spd,
              Math.sin(angle) * spd,
              5.5 + Math.random() * 5,
              0.38 + Math.random() * 0.16,
              i % 2 === 0 ? '#ffb800' : '#00f0ff',
              'diamond'
            );
          }
          break;
        case 'duck':
          for (let i = 0; i < 8; i++) {
            this.spawnParticle(
              ev.x + (Math.random() - 0.5) * 26,
              ev.y + 4,
              -120 - Math.random() * 150,
              15 + Math.random() * 65,
              4 + Math.random() * 3,
              0.24,
              '#e85cff',
              'diamond'
            );
          }
          break;
        case 'land':
          for (let i = 0; i < 5; i++) {
            this.spawnParticle(
              ev.x + (Math.random() - 0.5) * 28,
              ev.y + 2,
              (Math.random() - 0.5) * 180,
              30 + Math.random() * 80,
              4 + Math.random() * 3,
              0.24,
              biome.accentPrimary,
              'square'
            );
          }
          break;
        case 'pad':
          this.spawnShockwave(ev.x, ev.y, 95, '#ffb800', 0.38);
          for (let i = 0; i < 14; i++) {
            this.spawnParticle(
              ev.x + (Math.random() - 0.5) * 32,
              ev.y,
              (Math.random() - 0.5) * 160,
              200 + Math.random() * 280,
              5 + Math.random() * 4,
              0.42,
              '#ffd23f',
              'diamond'
            );
          }
          break;
        case 'orb':
          this.spawnShockwave(ev.x, ev.y, 110, '#00f0ff', 0.4);
          for (let i = 0; i < 16; i++) {
            const a = (Math.PI * 2 * i) / 16;
            this.spawnParticle(
              ev.x,
              ev.y,
              Math.cos(a) * 220,
              Math.sin(a) * 220,
              5,
              0.36,
              i % 2 === 0 ? '#00f0ff' : '#ffffff',
              'diamond'
            );
          }
          break;
        case 'coin':
          this.spawnShockwave(ev.x, ev.y, 70, '#facc15', 0.32);
          this.spawnCallout(ev.x, ev.y + 30, '+1 XU', '#fde047');
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 85 + Math.random() * 170;
            this.spawnParticle(
              ev.x,
              ev.y,
              Math.cos(a) * s,
              Math.sin(a) * s,
              4.5,
              0.4,
              i % 3 === 0 ? '#ffffff' : '#fde047',
              'diamond'
            );
          }
          break;
        case 'energy': {
          const pct = Number(ev.detail ?? '20');
          const isFull = pct >= 100;
          this.spawnShockwave(ev.x, ev.y, isFull ? 132 : 76, isFull ? '#facc15' : '#34d399', isFull ? 0.46 : 0.34);
          if (isFull) {
            this.spawnShockwave(ev.x, ev.y, 92, '#34d399', 0.36);
            this.spawnCallout(ev.x, ev.y + 44, 'ĐẦY NĂNG LƯỢNG · BẤM [B]!', '#fde047');
          } else {
            this.spawnCallout(ev.x, ev.y + 34, `+20% NL (${pct}%)`, '#6ee7b7');
          }
          for (let i = 0; i < (isFull ? 18 : 12); i++) {
            const a = (Math.PI * 2 * i) / (isFull ? 18 : 12);
            const s = 95 + Math.random() * 165;
            this.spawnParticle(
              ev.x,
              ev.y,
              Math.cos(a) * s,
              Math.sin(a) * s,
              4.5 + Math.random() * 3,
              0.4,
              i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#34d399' : '#10b981',
              'diamond'
            );
          }
          break;
        }
        case 'invincible_start': {
          const isErenFounding = skin.variant === 'eren';
          const isArminColossal = skin.variant === 'armin';
          const isTitanBurst = isErenFounding || isArminColossal;
          const isNarutoSage = skin.variant === 'naruto';
          const formAura = skin.skills?.formAuraHex ?? '#facc15';
          const formLabel = isErenFounding
            ? 'RUNG CHẤN · TITAN THỦY TỔ!'
            : isArminColossal
              ? 'TITAN ĐẠI HÌNH!'
              : isNarutoSage
                ? 'TRẠNG THÁI HIỀN NHÂN!'
                : skin.skills
                  ? `${skin.skills.formShort.toUpperCase()}!`
                  : 'BẤT TỬ 10 GIÂY!';
          this.spawnShockwave(ev.x, ev.y, isErenFounding ? 340 : isArminColossal ? 310 : 240, formAura, 0.62);
          this.spawnShockwave(
            ev.x,
            ev.y,
            isErenFounding ? 240 : isArminColossal ? 215 : 165,
            isNarutoSage || isArminColossal ? '#fb923c' : skin.skills ? skin.glow : '#34d399',
            0.48
          );
          if (isTitanBurst) {
            this.spawnShockwave(ev.x, ev.y, isArminColossal ? 260 : 280, '#ef4444', 0.56);
          }
          this.spawnShockwave(ev.x, ev.y, isTitanBurst ? 160 : 110, '#ffffff', 0.34);
          this.spawnCallout(
            ev.x,
            ev.y + (isArminColossal ? 140 : isErenFounding ? 128 : 78),
            formLabel,
            skin.skills?.formColor ?? '#fef08a'
          );
          if (isNarutoSage) {
            // Iconic Mount Myoboku white Summoning Smoke Poof + warm crimson-orange Senjutsu dust!
            for (let i = 0; i < 14; i++) {
              const ang = (Math.PI * 2 * i) / 14;
              const spd = 80 + Math.random() * 140;
              this.spawnDust(
                ev.x + Math.cos(ang) * 18,
                ev.y + 18 + Math.sin(ang) * 14,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd * 0.6 + 65,
                16 + Math.random() * 12,
                46 + Math.random() * 28,
                0.52 + Math.random() * 0.25,
                i % 3 === 0 ? 'rgba(251, 146, 60, 0.42)' : 'rgba(255, 255, 255, 0.62)'
              );
            }
          }
          const pCount = isTitanBurst ? 46 : 32;
          for (let i = 0; i < pCount; i++) {
            const a = (Math.PI * 2 * i) / pCount;
            const s = (isTitanBurst ? 220 : 160) + Math.random() * 380;
            const c =
              i % 4 === 0
                ? '#ffffff'
                : i % 3 === 0
                  ? skin.skills?.formColor ?? '#34d399'
                  : isTitanBurst && i % 5 === 0
                    ? '#ef4444'
                    : i % 2 === 0
                      ? formAura
                      : '#38bdf8';
            this.spawnParticle(
              ev.x + (isTitanBurst ? (Math.random() - 0.5) * 90 : 0),
              ev.y + (isTitanBurst ? Math.random() * 50 : 0),
              Math.cos(a) * s,
              Math.sin(a) * s + (isTitanBurst ? 120 : 0),
              5.5 + Math.random() * 5.5,
              0.48 + Math.random() * 0.28,
              c,
              'diamond'
            );
          }
          if (isTitanBurst) {
            // Massive earth-splitting boulder & steam eruption around Eren Founding / Armin Colossal!
            for (let i = 0; i < 26; i++) {
              const rx = 8 + Math.random() * 13;
              this.spawnRock(
                ev.x + (Math.random() - 0.5) * 260,
                4 + Math.random() * 10,
                (Math.random() - 0.5) * 420,
                260 + Math.random() * 480,
                rx,
                rx * (0.55 + Math.random() * 0.45),
                0.75 + Math.random() * 0.5,
                '#1c1614',
                '#78350f',
                i % 3 === 0
                  ? '#ef4444'
                  : i % 2 === 0
                    ? '#facc15'
                    : isArminColossal
                      ? '#fb923c'
                      : '#4ade80',
                1480
              );
            }
            for (let i = 0; i < 16; i++) {
              this.spawnDust(
                ev.x + (Math.random() - 0.5) * 280,
                14 + Math.random() * 32,
                (Math.random() - 0.5) * 240,
                90 + Math.random() * 190,
                22 + Math.random() * 18,
                68 + Math.random() * 48,
                0.68 + Math.random() * 0.4,
                i % 3 === 0 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(255, 251, 235, 0.44)'
              );
            }
          }
          if (isErenFounding) {
            this.erenBTransformVisual = {
              active: true,
              x: ev.x,
              y: ev.y,
              launchX: ev.x,
              orbX: ev.x,
              prevOrbX: ev.x,
              orbY: 200,
              length: 300,
              maxRangePx: 300,
              halfHeightPx: 420,
              elapsed: 0,
              duration: 1.38,
              chargeDuration: 0.24,
              activeEnd: 0.88,
              phase: 'charge',
              isVerticalBlast: true,
              destroyedCount: 0,
            };
          }
          break;
        }
        case 'invincible_end':
          this.spawnShockwave(ev.x, ev.y, 92, '#fde047', 0.32);
          this.spawnCallout(ev.x, ev.y + 52, 'HẾT BẤT TỬ', '#e2e8f0');
          break;
        case 'ammo': {
          const count = Number(ev.detail ?? '0');
          const orbTag = skin.skills?.orbShort ?? 'HƯ THỨC TỬ';
          const beamTag = skin.skills?.beamShort ?? 'BẮN';
          const orbTint = skin.skills?.orbColor ?? '#a855f7';
          this.spawnShockwave(ev.x, ev.y, 68, '#00f0ff', 0.34);
          if (count === 5) {
            this.spawnShockwave(ev.x, ev.y, 138, orbTint, 0.48);
            this.spawnCallout(ev.x, ev.y + 46, `ĐỦ 5 ĐẠN · [Q] ${orbTag}!`, '#fde047');
          } else if (count === 3) {
            this.spawnShockwave(ev.x, ev.y, 118, '#ffffff', 0.42);
            this.spawnCallout(
              ev.x,
              ev.y + 42,
              `ĐỦ 3 ĐẠN · [F] ${beamTag}!`,
              skin.skills?.beamColor ?? '#38bdf8'
            );
          } else if (count > 5 && count % 5 === 0) {
            this.spawnShockwave(ev.x, ev.y, 138, orbTint, 0.46);
            this.spawnCallout(
              ev.x,
              ev.y + 46,
              `${count} ĐẠN · [Q] ×${Math.floor(count / 5)}!`,
              '#fde047'
            );
          } else if (count > 3 && count % 3 === 0) {
            this.spawnShockwave(ev.x, ev.y, 118, '#ffffff', 0.4);
            this.spawnCallout(
              ev.x,
              ev.y + 42,
              `${count} ĐẠN · [F] ×${Math.floor(count / 3)}!`,
              skin.skills?.beamColor ?? '#38bdf8'
            );
          } else {
            this.spawnCallout(ev.x, ev.y + 34, `+1 ĐẠN (${count})`, '#00f0ff');
          }
          for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.2;
            const s = 95 + Math.random() * 165;
            this.spawnParticle(
              ev.x,
              ev.y,
              Math.cos(a) * s,
              Math.sin(a) * s,
              4.5 + Math.random() * 3,
              0.38,
              i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#00f0ff' : '#38bdf8',
              'diamond'
            );
          }
          break;
        }
        case 'kamehameha': {
          const mode = ev.detail;
          if (mode === 'colossal_stomp') {
            const stompCenter = ev.x + 25;
            this.spawnShockwave(stompCenter, 12, 320, '#fb923c', 0.56);
            this.spawnShockwave(stompCenter, 12, 230, '#ef4444', 0.44);
            this.spawnShockwave(stompCenter, 12, 155, '#ffffff', 0.34);
            this.spawnCallout(stompCenter, ev.y + 175, 'GIẪM ĐẠP MARLEY!', '#fde047');
            for (let i = 0; i < 46; i++) {
              this.spawnParticle(
                stompCenter + (Math.random() - 0.5) * 280,
                4 + Math.random() * 26,
                (Math.random() - 0.5) * 360,
                260 + Math.random() * 540,
                6.5 + Math.random() * 8,
                0.45 + Math.random() * 0.28,
                i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#ef4444',
                i % 2 === 0 ? 'diamond' : 'shard'
              );
            }
            for (let i = 0; i < 16; i++) {
              const rx = 8 + Math.random() * 9;
              this.spawnRock(
                stompCenter + (Math.random() - 0.5) * 260,
                4,
                (Math.random() - 0.5) * 440,
                320 + Math.random() * 440,
                rx,
                rx * 0.68,
                0.7 + Math.random() * 0.36,
                '#1c1210',
                '#7c2d12',
                i % 2 === 0 ? '#fb923c' : '#fde047',
                1420
              );
            }
            for (let i = 0; i < 14; i++) {
              this.spawnDust(
                stompCenter + (Math.random() - 0.5) * 260,
                16 + Math.random() * 38,
                (Math.random() - 0.5) * 220,
                130 + Math.random() * 220,
                22 + Math.random() * 18,
                64 + Math.random() * 44,
                0.6 + Math.random() * 0.32,
                i % 2 === 0 ? 'rgba(69, 26, 18, 0.58)' : 'rgba(251, 146, 60, 0.44)'
              );
            }
          } else if (mode === 'warhammer_spikes') {
            this.spawnShockwave(ev.x + 36, 18, 250, '#bae6fd', 0.48);
            this.spawnShockwave(ev.x + 36, 18, 165, '#ffffff', 0.34);
            this.spawnCallout(ev.x + 84, ev.y + 148, 'BÚA CHIẾN · GAI ĐÁ!', '#bae6fd');
            for (let i = 0; i < 36; i++) {
              this.spawnParticle(
                ev.x + Math.random() * 360,
                6 + Math.random() * 24,
                80 + Math.random() * 260,
                260 + Math.random() * 460,
                5.5 + Math.random() * 6.5,
                0.38 + Math.random() * 0.24,
                i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#bae6fd' : '#38bdf8',
                'shard'
              );
            }
            for (let i = 0; i < 18; i++) {
              const rx = 7 + Math.random() * 8;
              this.spawnRock(
                ev.x + 30 + Math.random() * 360,
                4,
                90 + Math.random() * 260,
                360 + Math.random() * 480,
                rx,
                rx * 0.72,
                0.72 + Math.random() * 0.35,
                '#334155',
                '#cbd5e1',
                '#bae6fd',
                1380
              );
            }
          } else if (mode === 'founding_stampede') {
            this.spawnShockwave(ev.x + 40, 24, 290, '#4ade80', 0.52);
            this.spawnShockwave(ev.x + 40, 24, 210, '#fde047', 0.42);
            this.spawnCallout(ev.x + 92, ev.y + 156, 'TRIỆU HỒI TITAN VÔ TRI!', '#4ade80');
            for (let i = 0; i < 40; i++) {
              this.spawnParticle(
                ev.x + Math.random() * 400,
                8 + Math.random() * 140,
                160 + Math.random() * 380,
                80 + Math.random() * 320,
                6 + Math.random() * 7,
                0.42 + Math.random() * 0.25,
                i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#4ade80',
                'diamond'
              );
            }
            for (let i = 0; i < 14; i++) {
              this.spawnDust(
                ev.x + 20 + Math.random() * 380,
                12 + Math.random() * 24,
                120 + Math.random() * 240,
                65 + Math.random() * 140,
                20 + Math.random() * 16,
                56 + Math.random() * 36,
                0.56 + Math.random() * 0.28,
                'rgba(248, 250, 252, 0.38)'
              );
            }
          } else {
            const bColor = skin.skills?.beamColor ?? '#00f0ff';
            const bOuter = skin.skills?.beamOuter ?? '#38bdf8';
            const bText = (skin.skills?.beamName ?? 'KAMEHAMEHA').toUpperCase() + '!';
            this.spawnShockwave(ev.x + 12, ev.y + 18, 240, bColor, 0.48);
            this.spawnShockwave(ev.x + 12, ev.y + 18, 155, '#ffffff', 0.34);
            this.spawnCallout(
              ev.x + 58,
              ev.y + 132,
              bText,
              skin.skills?.beamStyle === 'red_reversal' ? '#fecdd3' : '#ffffff'
            );
            for (let i = 0; i < 40; i++) {
              const spread = (Math.random() - 0.5) * 1.25;
              const spd = 340 + Math.random() * 640;
              const backward = i < 12;
              this.spawnParticle(
                ev.x + (backward ? -10 : 14),
                ev.y + 18 + (Math.random() - 0.5) * 84,
                backward ? -Math.cos(spread) * spd * 0.5 : Math.cos(spread) * spd,
                Math.sin(spread) * spd * 0.65,
                6 + Math.random() * 8,
                0.36 + Math.random() * 0.24,
                i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? bColor : bOuter,
                i % 2 === 0 ? 'diamond' : 'shard'
              );
            }
          }
          break;
        }
        case 'hollow_purple_charge': {
          const isCustomOrb = Boolean(skin.skills && !skin.skills.showGojoCutIn);
          const isVerticalEren = skin.variant === 'eren' || skin.variant === 'armin';
          const cA = isCustomOrb ? skin.skills!.orbColor : '#38bdf8';
          const cB = isCustomOrb ? skin.skills!.orbOuter : '#ff2e63';
          const cText =
            skin.variant === 'armin'
              ? 'CẮN TAY HÓA ĐẠI HÌNH...'
              : skin.variant === 'eren'
                ? 'CẮN TAY HÓA TITAN...'
                : skin.skills?.orbChargeText ?? 'THƯƠNG · HÁCH...';
          const cx = isVerticalEren ? ev.x + 12 : ev.x + 78;
          const cy = isVerticalEren ? ev.y + 34 : ev.y + 52;
          this.spawnShockwave(cx, cy, isVerticalEren ? 120 : 165, cA, 0.36);
          this.spawnShockwave(cx, cy, isVerticalEren ? 120 : 165, cB, 0.36);
          this.spawnCallout(cx, ev.y + 122, cText, skin.skills?.orbCoreTint ?? '#f0abfc');
          for (let i = 0; i < 24; i++) {
            const a = (Math.PI * 2 * i) / 24;
            const r = (isVerticalEren ? 65 : 95) + Math.random() * 40;
            const isFirst = i % 2 === 0;
            this.spawnParticle(
              cx + Math.cos(a) * r,
              cy + Math.sin(a) * r,
              -Math.cos(a) * 220,
              -Math.sin(a) * 220,
              5.5 + Math.random() * 4,
              0.32,
              isFirst ? cA : cB,
              'diamond'
            );
          }
          // Initial gravity tremor lifts loose pebbles straight off the ground!
          for (let i = 0; i < 14; i++) {
            const rx = 4 + Math.random() * 6;
            this.spawnRock(
              cx + (Math.random() - 0.5) * (isVerticalEren ? 120 : 145),
              2 + Math.random() * 8,
              (Math.random() - 0.5) * 90,
              90 + Math.random() * 180,
              rx,
              rx * (0.65 + Math.random() * 0.45),
              0.52 + Math.random() * 0.25,
              '#221b38',
              '#4b426d',
              i % 2 === 0 ? cA : cB,
              -80 // brief anti-gravity pull before eruption!
            );
          }
          break;
        }
        case 'hollow_purple': {
          const isCustomOrb = Boolean(skin.skills && !skin.skills.showGojoCutIn);
          const ultStyle = skin.skills?.ultStyle ?? 'hollow_purple';
          const isVerticalBlast = ultStyle === 'titan_explosion' || ev.detail === 'VERTICAL';
          const oCol = isCustomOrb ? skin.skills!.orbColor : '#a855f7';
          const oOut = isCustomOrb ? skin.skills!.orbOuter : '#e879f9';
          const oCore = isCustomOrb ? skin.skills!.orbCoreTint : '#f5d0fe';
          const oLabel = (skin.skills?.orbName ?? 'HƯ THỨC TỬ').toUpperCase() + '!';
          // Massive radial eruption shockwaves right where the ultimate detonates!
          this.spawnShockwave(ev.x, ev.y, isVerticalBlast ? 260 : 440, oCol, 0.58);
          this.spawnShockwave(ev.x, ev.y, isVerticalBlast ? 190 : 310, oOut, 0.44);
          this.spawnShockwave(ev.x, ev.y, isVerticalBlast ? 130 : 195, '#ffffff', 0.32);
          this.spawnCallout(ev.x + (isVerticalBlast ? 0 : 30), ev.y + 185, oLabel, oCore);
          for (let i = 0; i < (isVerticalBlast ? 48 : 58); i++) {
            const a = isVerticalBlast
              ? Math.PI * 0.12 + Math.random() * Math.PI * 0.76
              : Math.random() * Math.PI * 2;
            const spd = 340 + Math.random() * 720;
            const color = isCustomOrb
              ? i % 3 === 0
                ? '#ffffff'
                : i % 2 === 0
                  ? oCol
                  : oOut
              : i % 7 === 0
                ? '#38bdf8'
                : i % 7 === 1
                  ? '#ff2e63'
                  : i % 3 === 0
                    ? '#ffffff'
                    : i % 2 === 0
                      ? '#c084fc'
                      : '#9333ea';
            this.spawnParticle(
              ev.x + (Math.random() - 0.5) * (isVerticalBlast ? 120 : 80),
              Math.max(4, ev.y + Math.random() * 60),
              isVerticalBlast ? (Math.random() - 0.5) * 420 : Math.cos(a) * spd + 180,
              isVerticalBlast ? 280 + Math.random() * 640 : Math.sin(a) * spd * 0.78 + 120,
              7 + Math.random() * 10,
              0.42 + Math.random() * 0.34,
              color,
              i % 2 === 0 ? 'diamond' : 'shard'
            );
          }
          // Heavy volcanic ground slab & boulder eruption directly underneath the detonation!
          const rockCount = isVerticalBlast ? 24 : 36;
          for (let i = 0; i < rockCount; i++) {
            const big = i < 9;
            const rx = big ? 11 + Math.random() * 10 : 5 + Math.random() * 7;
            const ry = rx * (0.52 + Math.random() * 0.52);
            const vx = isVerticalBlast
              ? (Math.random() - 0.5) * 520
              : (i % 3 === 0 ? -1 : 1) * (110 + Math.random() * 440) + (i % 3 === 0 ? -60 : 180);
            const vy = big ? 420 + Math.random() * 480 : 280 + Math.random() * 540;
            this.spawnRock(
              ev.x + (Math.random() - 0.5) * (isVerticalBlast ? 180 : 240),
              4 + Math.random() * 14,
              vx,
              vy,
              rx,
              ry,
              0.8 + Math.random() * 0.55,
              i % 3 === 0 ? '#1b162e' : i % 3 === 1 ? '#2e2948' : '#3d375c',
              i % 2 === 0 ? '#645c8a' : biome.groundLine,
              i % 4 === 0 ? oCore : i % 2 === 0 ? oCol : oOut,
              1480 + Math.random() * 420
            );
          }
          // Billowing launch steam / dust clouds along the floor
          for (let i = 0; i < 14; i++) {
            this.spawnDust(
              ev.x + (Math.random() - 0.5) * (isVerticalBlast ? 180 : 260),
              10 + Math.random() * 24,
              (Math.random() - (isVerticalBlast ? 0.5 : 0.65)) * 280,
              90 + Math.random() * 200,
              18 + Math.random() * 16,
              58 + Math.random() * 44,
              0.55 + Math.random() * 0.4,
              isVerticalBlast
                ? i % 2 === 0
                  ? 'rgba(255, 251, 235, 0.48)'
                  : 'rgba(250, 204, 21, 0.34)'
                : isCustomOrb
                  ? i % 2 === 0
                    ? 'rgba(30, 34, 52, 0.56)'
                    : `${oCol}42`
                  : i % 2 === 0
                    ? 'rgba(56, 38, 84, 0.62)'
                    : 'rgba(147, 51, 234, 0.36)'
            );
          }
          // Keep Gojo's giant purple void wall strictly for Hư Thức: Tử; vertical Titan blast creates NO forward horizontal wake corridor!
          for (const path of this.purplePaths) path.active = false;
          for (const path of this.themedUltPaths) path.active = false;
          if (!isVerticalBlast) {
            const startR = HOLLOW_PURPLE_HALF_HEIGHT_PX * HOLLOW_PURPLE_START_SCALE;
            const endR = HOLLOW_PURPLE_HALF_HEIGHT_PX * HOLLOW_PURPLE_END_SCALE;
            const launchCore = Math.max(38, ev.y);
            const finalCore = endR - 32;
            if (ultStyle === 'hollow_purple') {
              this.purplePaths.push({
                startX: ev.x - 16,
                endX: ev.x + startR * 1.4,
                expectedEndX: ev.x + HOLLOW_PURPLE_RANGE_PX,
                startTopY: Math.max(66, launchCore + startR * 0.52),
                endTopY: finalCore + endR,
                startCoreY: launchCore,
                endCoreY: finalCore,
                coolAge: 0,
                active: true,
              });
              if (this.purplePaths.length > MAX_PURPLE_PATHS) {
                this.purplePaths.shift();
              }
            } else {
              this.themedUltPaths.push({
                startX: ev.x - 16,
                endX: ev.x + startR * 1.4,
                expectedEndX: ev.x + HOLLOW_PURPLE_RANGE_PX,
                startTopY: Math.max(66, launchCore + startR * 0.52),
                endTopY: finalCore + endR,
                coolAge: 0,
                active: true,
                style: ultStyle,
                color: oCol,
                outer: oOut,
                core: oCore,
              });
              if (this.themedUltPaths.length > MAX_PURPLE_PATHS) {
                this.themedUltPaths.shift();
              }
            }
          }
          break;
        }
        case 'obstacle_destroy': {
          const isMovingPlat = ev.detail === 'moving_platform';
          const isBlock = ev.detail === 'block' || isMovingPlat;
          const isPurple = ev.color === '#c084fc';
          const isGoldenSmash = ev.color === '#facc15' || ev.color === '#2ceaa3';
          const primaryColor = isMovingPlat
            ? '#facc15'
            : isBlock
              ? biome.blockBorder
              : biome.hazardCore;
          const beamAccent = isPurple && skin.skills && !skin.skills.showGojoCutIn
            ? skin.skills.orbColor
            : !isPurple && !isGoldenSmash && skin.skills
              ? skin.skills.beamColor
              : ev.color ?? '#00f0ff';
          const bw = ev.w ?? 52;
          const bh = ev.h ?? 52;
          this.spawnShockwave(ev.x, ev.y, Math.max(85, Math.min(210, Math.max(bw, bh) * 1.35)), beamAccent, 0.38);
          this.spawnShockwave(ev.x, ev.y, 68, isGoldenSmash ? '#fef08a' : '#ffffff', 0.24);
          for (let i = 0; i < (isGoldenSmash ? 18 : 22); i++) {
            const ox = ev.x + (Math.random() - 0.5) * Math.min(bw, 140);
            const oy = ev.y + (Math.random() - 0.5) * Math.min(bh, 90);
            const vx = 180 + Math.random() * 480;
            const vy = (Math.random() - 0.32) * 460 + 110;
            this.spawnParticle(
              ox,
              oy,
              vx,
              vy,
              5 + Math.random() * 7,
              0.42 + Math.random() * 0.3,
              i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? beamAccent : primaryColor,
              isGoldenSmash ? 'diamond' : 'shard'
            );
          }
          const isTitanLaunch =
            ev.color === '#bae6fd' || ev.color === '#fb923c' || ev.color === '#4ade80';
          if (isPurple || isTitanLaunch) {
            // Shattered obstacle blasts tumbling jagged stone/crystal debris skyward!
            const count = isTitanLaunch ? 11 : isMovingPlat ? 12 : 9;
            for (let i = 0; i < count; i++) {
              const rx = 7 + Math.random() * 10;
              this.spawnRock(
                ev.x + (Math.random() - 0.5) * Math.min(bw, 110),
                Math.max(4, ev.y + (Math.random() - 0.5) * Math.min(bh, 80)),
                180 + Math.random() * 480,
                isTitanLaunch ? 360 + Math.random() * 520 : 220 + Math.random() * 460,
                rx,
                rx * (0.58 + Math.random() * 0.45),
                0.72 + Math.random() * 0.48,
                ev.color === '#fb923c' ? '#241410' : isBlock ? '#262142' : '#3b1534',
                primaryColor,
                ev.color ?? beamAccent,
                1420
              );
            }
          }
          break;
        }
        case 'pit_bridge': {
          const span = ev.w ?? 200;
          const accent = ev.color ?? '#c084fc';
          this.spawnShockwave(ev.x, 2, Math.min(180, span * 0.52), accent, 0.42);
          this.spawnCallout(ev.x, 62, 'XÂY ĐẤT BẢO HỘ!', '#f5d0fe');
          const count = Math.max(12, Math.min(28, Math.round(span / 20)));
          for (let i = 0; i < count; i++) {
            const frac = (i + 0.5) / count;
            const px = ev.x - span * 0.5 + span * frac;
            this.spawnParticle(
              px,
              4 + Math.random() * 6,
              (Math.random() - 0.5) * 90,
              140 + Math.random() * 210,
              4.5 + Math.random() * 4,
              0.38 + Math.random() * 0.22,
              i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#e879f9' : '#a855f7',
              'diamond'
            );
            if (i % 3 === 0) {
              const rx = 5 + Math.random() * 5;
              this.spawnRock(
                px,
                2,
                (Math.random() - 0.5) * 110,
                160 + Math.random() * 170,
                rx,
                rx * 0.65,
                0.48 + Math.random() * 0.22,
                '#261b47',
                '#7e22ce',
                '#f5d0fe',
                1380
              );
            }
          }
          break;
        }
        case 'portal':
          this.spawnShockwave(ev.x, ev.y, 170, '#ffffff', 0.45);
          for (let i = 0; i < 20; i++) {
            this.spawnParticle(
              ev.x,
              ev.y + (Math.random() - 0.5) * 180,
              140 + Math.random() * 260,
              (Math.random() - 0.5) * 160,
              5 + Math.random() * 5,
              0.48,
              i % 2 === 0 ? '#ffffff' : biome.accentPrimary,
              'shard'
            );
          }
          break;
        case 'crash':
          this.spawnShockwave(ev.x, ev.y, 140, biome.hazardCore, 0.46);
          for (let i = 0; i < 30; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 120 + Math.random() * 440;
            this.spawnParticle(
              ev.x,
              ev.y,
              Math.cos(a) * s,
              Math.sin(a) * s + 120,
              5 + Math.random() * 7,
              0.45 + Math.random() * 0.35,
              i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? skin.primary : biome.hazardCore,
              'shard'
            );
          }
          break;
        case 'victory': {
          this.spawnShockwave(ev.x, ev.y + 20, 260, '#facc15', 0.65);
          this.spawnShockwave(ev.x, ev.y + 20, 170, '#00f0ff', 0.46);
          const nextName = ev.detail ? ev.detail.toUpperCase() : '';
          this.spawnCallout(
            ev.x + 28,
            ev.y + 92,
            nextName ? `QUA MÀN! → ${nextName}` : 'QUA MÀN!',
            '#fef08a'
          );
          for (let i = 0; i < 32; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 140 + Math.random() * 420;
            this.spawnParticle(
              ev.x,
              ev.y + 20,
              Math.cos(a) * s,
              Math.sin(a) * s + 150,
              6 + Math.random() * 5,
              0.7 + Math.random() * 0.4,
              i % 3 === 0 ? '#00f0ff' : i % 2 === 0 ? '#facc15' : '#2ceaa3',
              'diamond'
            );
          }
          break;
        }
      }
    }
  }

  public updateEffects(dt: number, sim: SimulationState, phase: GamePhase, skin: CubeSkin): void {
    this.ambientTime += dt;
    if (phase !== 'title') {
      this.refreshNearbyOpenPits(sim.obstacles, sim.player.x - 600, sim.player.x + 2800);
    } else {
      this.nearbyOpenPits.length = 0;
      this.nearbyPitsMaxX = -1;
    }
    if (phase === 'playing' && sim.status === 'running' && sim.player.alive) {
      this.trailTimer += dt;
      if (this.trailTimer >= 0.042) {
        this.trailTimer = 0;
        const shouldFlipTrail = !sim.player.grounded && sim.player.usedDoubleJump && !sim.player.ducking;
        this.spawnTrail(sim.player.x, sim.player.y, shouldFlipTrail ? sim.player.rotation : 0);
        if (sim.player.grounded) {
          this.spawnParticle(
            sim.player.x + 6,
            sim.player.y + 3,
            -80 - Math.random() * 65,
            20 + Math.random() * 45,
            3 + Math.random() * 2,
            0.2,
            sim.invincibleTimer > 0 ? '#fde047' : 'rgba(226, 232, 240, 0.72)',
            'square'
          );
        }
        // Star-Power / Titan steam & sparkling pixel motes trailing behind active form!
        if (sim.invincibleTimer > 0 || (skin.variant === 'armin' && (sim.titanFormTimer ?? 0) > 0)) {
          if (skin.variant === 'armin') {
            // Billowing volcanic Colossal Titan steam clouds + blazing crimson-amber embers & pebbles!
            this.spawnDust(
              sim.player.x - 120 + Math.random() * 190,
              Math.max(12, sim.player.y + Math.random() * 240),
              -110 - Math.random() * 140,
              75 + Math.random() * 140,
              22 + Math.random() * 18,
              64 + Math.random() * 44,
              0.6 + Math.random() * 0.34,
              Math.random() < 0.32 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(248, 250, 252, 0.38)'
            );
            const arminColors = ['#fde047', '#fb923c', '#ef4444', '#ffffff'];
            for (let k = 0; k < 3; k++) {
              this.spawnParticle(
                sim.player.x - 100 + Math.random() * 180,
                sim.player.y + Math.random() * 340,
                -100 - Math.random() * 120,
                55 + Math.random() * 150,
                4.2 + Math.random() * 3.8,
                0.34 + Math.random() * 0.18,
                arminColors[Math.floor(Math.random() * arminColors.length)],
                'diamond'
              );
            }
            if (Math.random() < 0.4 && !this.isOverPit(sim.player.x, sim.obstacles)) {
              const rx = 4 + Math.random() * 5;
              this.spawnRock(
                sim.player.x + (Math.random() - 0.6) * 160,
                2,
                (Math.random() - 0.5) * 160,
                140 + Math.random() * 210,
                rx,
                rx * 0.72,
                0.48 + Math.random() * 0.2,
                '#29201c',
                '#78350f',
                Math.random() < 0.5 ? '#ef4444' : '#fb923c',
                1360
              );
            }
          } else if (skin.variant === 'eren') {
            // Rumbling steam clouds, golden-emerald Coordinate motes & ground tremor pebbles!
            this.spawnDust(
              sim.player.x - 180 + Math.random() * 240,
              Math.max(6, sim.player.y + Math.random() * 28),
              -120 - Math.random() * 140,
              55 + Math.random() * 110,
              18 + Math.random() * 14,
              52 + Math.random() * 34,
              0.55 + Math.random() * 0.3,
              Math.random() < 0.35 ? 'rgba(251, 146, 60, 0.28)' : 'rgba(248, 250, 252, 0.32)'
            );
            const erenColors = ['#fde047', '#4ade80', '#fb923c', '#ffffff'];
            for (let k = 0; k < 3; k++) {
              this.spawnParticle(
                sim.player.x - 160 + Math.random() * 230,
                sim.player.y + Math.random() * 220,
                -110 - Math.random() * 120,
                40 + Math.random() * 130,
                4 + Math.random() * 3.5,
                0.32 + Math.random() * 0.18,
                erenColors[Math.floor(Math.random() * erenColors.length)],
                'diamond'
              );
            }
            if (Math.random() < 0.45 && !this.isOverPit(sim.player.x, sim.obstacles)) {
              const rx = 4 + Math.random() * 5;
              this.spawnRock(
                sim.player.x + (Math.random() - 0.65) * 210,
                2,
                (Math.random() - 0.5) * 180,
                160 + Math.random() * 220,
                rx,
                rx * 0.72,
                0.48 + Math.random() * 0.2,
                '#29201c',
                '#78350f',
                Math.random() < 0.5 ? '#fde047' : '#4ade80',
                1360
              );
            }
          } else if (skin.variant === 'naruto') {
            const sageColors = ['#ef4444', '#fb923c', '#facc15', '#ffffff'];
            for (let k = 0; k < 2; k++) {
              this.spawnParticle(
                sim.player.x + Math.random() * sim.player.size,
                sim.player.y + Math.random() * sim.player.height,
                -95 - Math.random() * 95,
                40 + Math.random() * 115,
                3.8 + Math.random() * 3,
                0.3 + Math.random() * 0.14,
                sageColors[Math.floor(Math.random() * sageColors.length)],
                'diamond'
              );
            }
          } else {
            const starColors = ['#facc15', '#fef08a', '#34d399', '#38bdf8', '#f472b6'];
            for (let k = 0; k < 2; k++) {
              this.spawnParticle(
                sim.player.x + Math.random() * sim.player.size,
                sim.player.y + Math.random() * sim.player.height,
                -90 - Math.random() * 90,
                30 + Math.random() * 110,
                3.5 + Math.random() * 3,
                0.28 + Math.random() * 0.14,
                starColors[Math.floor(Math.random() * starColors.length)],
                'diamond'
              );
            }
          }
        }
        // Continuous sparks / embers / debris streaming off active [F] skill
        if (sim.kamehameha && sim.kamehameha.elapsed < sim.kamehameha.activeDuration) {
          const cap = getKamehamehaCapsule(sim.kamehameha);
          const mode = sim.kamehameha.titanSkillMode;
          if (mode === 'colossal_stomp') {
            for (let k = 0; k < 6; k++) {
              const t = Math.random();
              this.spawnParticle(
                cap.startX + (cap.endX - cap.startX) * t,
                6 + Math.random() * 42,
                (Math.random() - 0.5) * 140,
                260 + Math.random() * 440,
                6.5 + Math.random() * 6,
                0.34 + Math.random() * 0.2,
                k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#ef4444',
                'diamond'
              );
            }
            this.spawnDust(
              cap.startX + Math.random() * (cap.endX - cap.startX),
              18 + Math.random() * 60,
              (Math.random() - 0.5) * 90,
              150 + Math.random() * 230,
              20 + Math.random() * 16,
              58 + Math.random() * 38,
              0.48 + Math.random() * 0.26,
              Math.random() < 0.58 ? 'rgba(251, 146, 60, 0.44)' : 'rgba(41, 20, 16, 0.46)'
            );
          } else if (mode === 'warhammer_spikes') {
            for (let k = 0; k < 4; k++) {
              const t = Math.random();
              this.spawnParticle(
                cap.startX + (cap.endX - cap.startX) * t,
                14 + Math.random() * cap.halfH * 1.5,
                90 + Math.random() * 220,
                280 + Math.random() * 380,
                5 + Math.random() * 4.5,
                0.26 + Math.random() * 0.16,
                k % 2 === 0 ? '#ffffff' : '#bae6fd',
                'shard'
              );
            }
          } else if (mode === 'founding_stampede') {
            for (let k = 0; k < 4; k++) {
              const t = Math.random();
              this.spawnParticle(
                cap.startX + (cap.endX - cap.startX) * t,
                12 + Math.random() * cap.halfH * 1.5,
                220 + Math.random() * 340,
                90 + Math.random() * 240,
                5 + Math.random() * 4.5,
                0.26 + Math.random() * 0.14,
                k % 2 === 0 ? '#fde047' : '#4ade80',
                'diamond'
              );
            }
          } else {
            const beamSparkColor = skin.skills?.beamColor ?? '#00f0ff';
            for (let k = 0; k < 4; k++) {
              const t = Math.random();
              this.spawnParticle(
                cap.startX + (cap.endX - cap.startX) * t,
                cap.centerY + (Math.random() - 0.5) * cap.halfH * 1.9,
                420 + Math.random() * 440,
                (Math.random() - 0.5) * 220,
                5 + Math.random() * 4.5,
                0.2 + Math.random() * 0.14,
                k % 2 === 0 ? '#ffffff' : beamSparkColor,
                'diamond'
              );
            }
          }
        }
        // Continuous energy sparks & wake corridor around the active [Q] ultimate
        if (sim.hollowPurple && sim.hollowPurple.active) {
          const hp = sim.hollowPurple;
          const sp = getHollowPurpleSphere(hp);
          const ultStyle = skin.skills?.ultStyle ?? 'hollow_purple';
          const isCustomUlt = ultStyle !== 'hollow_purple';
          const uCol = isCustomUlt ? skin.skills!.orbColor : '#a855f7';
          const uOut = isCustomUlt ? skin.skills!.orbOuter : '#e879f9';
          const uCore = isCustomUlt ? skin.skills!.orbCoreTint : '#f5d0fe';
          if (hp.phase === 'charge') {
            for (let k = 0; k < 4; k++) {
              const a = Math.random() * Math.PI * 2;
              const r = 75 + Math.random() * 60;
              this.spawnParticle(
                sp.cx + Math.cos(a) * r,
                sp.cy + Math.sin(a) * r,
                -Math.cos(a) * 210,
                -Math.sin(a) * 210,
                4.5 + Math.random() * 3.5,
                0.22,
                isCustomUlt
                  ? k === 0
                    ? '#ffffff'
                    : k === 1
                      ? uCore
                      : uCol
                  : k === 0
                    ? '#38bdf8'
                    : k === 1
                      ? '#ff2e63'
                      : '#e879f9',
                'diamond'
              );
            }
          } else if (hp.phase === 'beam') {
            // Extend the active wake path smoothly behind the growing ultimate
            const tipGroundX = sp.cx + sp.radius * 0.68;
            const startR = hp.halfHeightPx * HOLLOW_PURPLE_START_SCALE;
            const endR = hp.halfHeightPx * HOLLOW_PURPLE_END_SCALE;
            const launchCore = Math.max(38, hp.y >= 0 ? Math.max(hp.y, startR - 14) : 38);
            const finalCore = endR - 32;
            const targetEnd = hp.launchX + hp.maxRangePx;
            if (!isCustomUlt) {
              const activePath = this.purplePaths[this.purplePaths.length - 1];
              if (activePath && activePath.active) {
                activePath.startX = Math.min(activePath.startX, hp.launchX - 16);
                activePath.endX = Math.max(activePath.endX, tipGroundX);
                activePath.expectedEndX = Math.max(activePath.expectedEndX, targetEnd, tipGroundX);
                activePath.endTopY = Math.max(activePath.endTopY, finalCore + endR, sp.cy + sp.radius);
                activePath.coolAge = 0;
              } else {
                this.purplePaths.push({
                  startX: hp.launchX - 16,
                  endX: tipGroundX,
                  expectedEndX: Math.max(targetEnd, tipGroundX),
                  startTopY: Math.max(66, launchCore + startR * 0.52),
                  endTopY: Math.max(finalCore + endR, sp.cy + sp.radius),
                  startCoreY: launchCore,
                  endCoreY: finalCore,
                  coolAge: 0,
                  active: true,
                });
                if (this.purplePaths.length > MAX_PURPLE_PATHS) {
                  this.purplePaths.shift();
                }
              }
            } else if (!hp.isVerticalBlast) {
              const activeThemed = this.themedUltPaths[this.themedUltPaths.length - 1];
              if (activeThemed && activeThemed.active) {
                activeThemed.startX = Math.min(activeThemed.startX, hp.launchX - 16);
                activeThemed.endX = Math.max(activeThemed.endX, tipGroundX);
                activeThemed.expectedEndX = Math.max(activeThemed.expectedEndX, targetEnd, tipGroundX);
                activeThemed.endTopY = Math.max(activeThemed.endTopY, finalCore + endR, sp.cy + sp.radius);
                activeThemed.coolAge = 0;
              } else {
                this.themedUltPaths.push({
                  startX: hp.launchX - 16,
                  endX: tipGroundX,
                  expectedEndX: Math.max(targetEnd, tipGroundX),
                  startTopY: Math.max(66, launchCore + startR * 0.52),
                  endTopY: Math.max(finalCore + endR, sp.cy + sp.radius),
                  coolAge: 0,
                  active: true,
                  style: ultStyle,
                  color: uCol,
                  outer: uOut,
                  core: uCore,
                });
                if (this.themedUltPaths.length > MAX_PURPLE_PATHS) {
                  this.themedUltPaths.shift();
                }
              }
            }

            // Sparks peeling off the active [Q] ultimate (vertical skyward plume for Eren!)
            for (let k = 0; k < 7; k++) {
              if (hp.isVerticalBlast) {
                const px = sp.cx + (Math.random() - 0.5) * sp.radius * 1.4;
                const py = Math.max(6, Math.random() * 440);
                this.spawnParticle(
                  px,
                  py,
                  (Math.random() - 0.5) * 180,
                  260 + Math.random() * 520,
                  5.5 + Math.random() * 6,
                  0.26 + Math.random() * 0.2,
                  k === 0 ? '#ffffff' : k % 3 === 0 ? uCore : k % 2 === 0 ? uCol : uOut,
                  k % 2 === 0 ? 'diamond' : 'shard'
                );
              } else {
                const a = Math.random() * Math.PI * 2;
                const dist = sp.radius * (0.72 + Math.random() * 0.45);
                const px = sp.cx + Math.cos(a) * dist;
                const py = Math.max(4, sp.cy + Math.sin(a) * dist);
                const color = isCustomUlt
                  ? k === 0
                    ? '#ffffff'
                    : k % 3 === 0
                      ? uCore
                      : k % 2 === 0
                        ? uCol
                        : uOut
                  : k === 0
                    ? '#ffffff'
                    : k === 1
                      ? '#e879f9'
                      : k === 2
                        ? '#38bdf8'
                        : k === 3
                          ? '#ff2e63'
                          : '#a855f7';
                this.spawnParticle(
                  px,
                  py,
                  -260 - Math.random() * 440,
                  (Math.random() - 0.45) * 340,
                  5.5 + Math.random() * 6.5,
                  0.28 + Math.random() * 0.2,
                  color,
                  k % 2 === 0 ? 'diamond' : 'shard'
                );
              }
            }
          }
        }
      }

      // Dedicated high-density ground rock & dust churner beneath the active [Q] ultimate
      if (sim.hollowPurple && sim.hollowPurple.active) {
        const hp = sim.hollowPurple;
        const sp = getHollowPurpleSphere(hp);
        const biome = BIOMES[sim.biomeIndex % BIOMES.length];
        const isCustomUlt = (skin.skills?.ultStyle ?? 'hollow_purple') !== 'hollow_purple';
        const rimMain = isCustomUlt ? skin.skills!.orbColor : '#c084fc';
        const rimCore = isCustomUlt ? skin.skills!.orbCoreTint : '#f5d0fe';
        const dustTint = hp.isVerticalBlast
          ? 'rgba(255, 251, 235, 0.36)'
          : isCustomUlt
            ? `${skin.skills!.orbColor}3a`
            : 'rgba(147, 51, 234, 0.32)';
        const dustDark = hp.isVerticalBlast
          ? 'rgba(250, 204, 21, 0.24)'
          : isCustomUlt
            ? 'rgba(30, 34, 52, 0.54)'
            : 'rgba(46, 32, 72, 0.58)';
        this.rockTimer += dt;
        const interval = hp.phase === 'charge' ? 0.055 : hp.phase === 'beam' ? 0.036 : 0.075;
        while (this.rockTimer >= interval) {
          this.rockTimer -= interval;
          if (hp.phase === 'charge') {
            // Levitating pebbles pulled up by energy distortion during charge
            const gx = sp.cx + (Math.random() - 0.5) * 140;
            if (!this.isOverPit(gx, sim.obstacles)) {
              const sz = 4 + Math.random() * 5.5;
              this.spawnRock(
                gx,
                2,
                (sp.cx - gx) * 0.8 + (Math.random() - 0.5) * 40,
                85 + Math.random() * 145,
                sz,
                sz * 0.72,
                0.42 + Math.random() * 0.2,
                '#251f3e',
                '#574f7d',
                isCustomUlt ? (Math.random() > 0.5 ? rimCore : rimMain) : Math.random() > 0.5 ? '#38bdf8' : '#ff4d6d',
                -110
              );
            }
          } else if (hp.phase === 'beam') {
            if (hp.isVerticalBlast) {
              // Vertical explosion debris & Titan steam billowing around ground zero (`sp.cx`)
              const gx = sp.cx + (Math.random() - 0.5) * sp.radius * 1.5;
              if (!this.isOverPit(gx, sim.obstacles)) {
                const rx = 5 + Math.random() * 8;
                this.spawnRock(
                  gx,
                  3 + Math.random() * 8,
                  (Math.random() - 0.5) * 320,
                  260 + Math.random() * 440,
                  rx,
                  rx * 0.7,
                  0.65 + Math.random() * 0.4,
                  '#29201c',
                  '#78350f',
                  Math.random() < 0.4 ? rimCore : rimMain,
                  1480
                );
                this.spawnDust(
                  gx,
                  12 + Math.random() * 24,
                  (Math.random() - 0.5) * 180,
                  95 + Math.random() * 160,
                  16 + Math.random() * 12,
                  48 + Math.random() * 36,
                  0.48 + Math.random() * 0.3,
                  Math.random() < 0.6 ? dustTint : dustDark
                );
              }
            } else {
              // Scale rock & dust intensity smoothly with the expanding radius!
              const gScale = Math.max(0.42, Math.min(1.3, sp.radius / HOLLOW_PURPLE_HALF_HEIGHT_PX));
              const burstCount = gScale > 0.72 ? 3 : 2;
              for (let b = 0; b < burstCount; b++) {
                const isFrontPlow = b === 0;
                const gx = isFrontPlow
                  ? sp.cx + sp.radius * (0.28 + Math.random() * 0.68)
                  : sp.cx + (Math.random() - 0.65) * sp.radius * 1.45;
                if (this.isOverPit(gx, sim.obstacles)) continue;
                const isHuge = Math.random() < 0.22 + gScale * 0.2;
                const rx = (isHuge ? 10 + Math.random() * 11 : 4.5 + Math.random() * 6.5) * (0.55 + gScale * 0.55);
                const ry = rx * (0.48 + Math.random() * 0.55);
                const vx = isFrontPlow
                  ? (170 + Math.random() * 440) * (0.65 + gScale * 0.45)
                  : (-100 - Math.random() * 360) * (0.65 + gScale * 0.45);
                const vy = (isHuge ? 310 + Math.random() * 420 : 200 + Math.random() * 460) * (0.6 + gScale * 0.5);
                this.spawnRock(
                  gx,
                  3 + Math.random() * 8,
                  vx,
                  vy,
                  rx,
                  ry,
                  0.72 + Math.random() * 0.55,
                  b === 0 ? '#1b1630' : b === 1 ? '#2d284a' : '#3f3860',
                  isHuge ? biome.groundLine : '#6b6296',
                  Math.random() < 0.35 ? rimCore : rimMain,
                  1560 + Math.random() * 420
                );
              }
              // Ground dust & plasma smoke billowing up along the plowed earth
              const dustX = sp.cx + (Math.random() - 0.35) * sp.radius * 1.3;
              if (!this.isOverPit(dustX, sim.obstacles)) {
                this.spawnDust(
                  dustX,
                  6 + Math.random() * (14 * gScale),
                  -130 - Math.random() * 220,
                  45 + Math.random() * (120 * gScale),
                  (12 + Math.random() * 12) * (0.55 + gScale * 0.55),
                  (42 + Math.random() * 38) * (0.55 + gScale * 0.6),
                  0.45 + Math.random() * 0.32,
                  Math.random() < 0.58 ? dustDark : dustTint
                );
              }
            }
          } else if (hp.phase === 'fade' && Math.random() < 0.65) {
            // Settling rubble during ultimate dissipation
            const gx = sp.cx + (Math.random() - 0.5) * 160;
            if (!this.isOverPit(gx, sim.obstacles)) {
              const rx = 5 + Math.random() * 8;
              this.spawnRock(
                gx,
                4,
                (Math.random() - 0.5) * 320,
                180 + Math.random() * 320,
                rx,
                rx * 0.7,
                0.6 + Math.random() * 0.35,
                '#211c36',
                '#574f7d',
                rimMain,
                1480
              );
            }
          }
        }
      } else {
        this.rockTimer = 0;
      }
    }

    if (this.erenBTransformVisual) {
      const bt = this.erenBTransformVisual;
      if (skin.variant !== 'eren' || sim.invincibleTimer <= 0 || sim.time < 0.05) {
        this.erenBTransformVisual = null;
      } else {
        const prevPhase = bt.phase;
        bt.elapsed += dt;
        if (bt.elapsed < bt.chargeDuration) {
          bt.phase = 'charge';
          bt.x = sim.player.x + sim.player.size * 0.5;
          bt.launchX = bt.x;
          bt.prevOrbX = bt.orbX;
          bt.orbX = bt.x;
        } else if (bt.elapsed < bt.activeEnd) {
          bt.phase = 'beam';
          if (prevPhase === 'charge') {
            bt.launchX = sim.player.x + sim.player.size * 0.5;
            bt.prevOrbX = bt.orbX;
            bt.orbX = bt.launchX;
            this.spawnShockwave(bt.orbX, 0, 320, '#fef08a', 0.56);
            this.spawnShockwave(bt.orbX, 0, 220, '#ffffff', 0.42);
            for (let i = 0; i < 24; i++) {
              this.spawnParticle(
                bt.orbX + (Math.random() - 0.5) * 90,
                Math.random() * 140,
                (Math.random() - 0.5) * 260,
                320 + Math.random() * 480,
                5 + Math.random() * 5,
                0.42 + Math.random() * 0.25,
                i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#4ade80',
                'diamond'
              );
            }
          }
        } else if (bt.elapsed < bt.duration) {
          bt.phase = 'fade';
        } else {
          this.erenBTransformVisual = null;
        }
      }
    }

    const isHollowFlying = Boolean(sim.hollowPurple && sim.hollowPurple.phase === 'beam');
    const pruneBeforeX = sim.player.x - 2200;
    if (this.purplePaths.length > 0) {
      for (const path of this.purplePaths) {
        if (path.active && !isHollowFlying) {
          path.active = false;
          path.expectedEndX = Math.max(path.endX, path.startX + 120);
        }
        if (!path.active) {
          path.coolAge += dt;
        }
      }
      // Keep paths permanently lit across the visible run; only prune once far off-screen behind player
      if (this.purplePaths[0] && !this.purplePaths[0].active && this.purplePaths[0].endX < pruneBeforeX) {
        this.purplePaths = this.purplePaths.filter((p) => p.active || p.endX >= pruneBeforeX);
      }
    }
    if (this.themedUltPaths.length > 0) {
      for (const path of this.themedUltPaths) {
        if (path.active && !isHollowFlying) {
          path.active = false;
          path.expectedEndX = Math.max(path.endX, path.startX + 120);
        }
        if (!path.active) {
          path.coolAge += dt;
        }
      }
      if (this.themedUltPaths[0] && !this.themedUltPaths[0].active && this.themedUltPaths[0].endX < pruneBeforeX) {
        this.themedUltPaths = this.themedUltPaths.filter((p) => p.active || p.endX >= pruneBeforeX);
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 560 * dt;
      p.rotation += p.vRot * dt;
    }

    // Update bouncing polygonal rock debris & ground slabs
    for (const r of this.rocks) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy -= r.gravity * dt;
      r.rotation += r.vRot * dt;
      // Crisp floor bounce when slamming back onto solid ground (gravity > 0)
      if (r.gravity > 0 && r.y < r.ry * 0.45 && r.vy < 0 && r.bounces < 2) {
        if (!this.isOverPit(r.x, sim.obstacles)) {
          r.y = r.ry * 0.45;
          r.vy = -r.vy * (0.34 + Math.random() * 0.12);
          r.vx *= 0.68;
          r.vRot = (Math.random() - 0.5) * 18;
          r.bounces += 1;
          if (Math.abs(r.vy) > 95) {
            this.spawnParticle(
              r.x,
              3,
              r.vx * 0.4 + (Math.random() - 0.5) * 140,
              60 + Math.random() * 110,
              3.5 + Math.random() * 3,
              0.22,
              r.rim,
              'square'
            );
          }
        }
      }
    }

    // Update billowing ground dust clouds
    for (const d of this.dust) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.max(0, 1 - dt * 2.2);
      d.vy *= Math.max(0, 1 - dt * 1.4);
      const prog = 1 - d.life / d.maxLife;
      d.radius = d.radius + (d.maxRadius - d.radius) * Math.min(1, dt * 6 + prog * 0.08);
    }

    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.radius = 12 + (s.maxRadius - 12) * (1 - (1 - prog) * (1 - prog));
    }

    for (const t of this.trails) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
      }
    }

    for (const c of this.callouts) {
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      c.y += 62 * dt;
    }

    // Prune completed ultimate trenches far behind the camera so they stop iterating
    const cullX = sim.player.x - 1400;
    if (this.purplePaths.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < this.purplePaths.length; i++) {
        const p = this.purplePaths[i];
        if (p.active || p.endX >= cullX) {
          this.purplePaths[writeIdx++] = p;
        }
      }
      this.purplePaths.length = writeIdx;
    }
    if (this.themedUltPaths.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < this.themedUltPaths.length; i++) {
        const p = this.themedUltPaths[i];
        if (p.active || p.endX >= cullX) {
          this.themedUltPaths[writeIdx++] = p;
        }
      }
      this.themedUltPaths.length = writeIdx;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    sim: SimulationState,
    phase: GamePhase,
    skinId: string,
    bpm: number
  ): void {
    const skin = SKIN_BY_ID.get(skinId) ?? CUBE_SKINS[0];
    const biome = BIOMES[sim.biomeIndex % BIOMES.length];

    // Beat pulse (0..1 sawtooth decay synced to BPM)
    const beatPeriod = 60 / Math.max(90, bpm);
    const beatPhase = (this.ambientTime % beatPeriod) / beatPeriod;
    const beatPulse = Math.pow(1 - beatPhase, 3);

    // Camera coordinate framing: ground sits cleanly in lower quarter (leaving ample sky for jumps)
    const isCompact = width < 768;
    const scale = isCompact ? Math.max(0.68, Math.min(0.92, width / 560)) : Math.max(0.85, Math.min(1.12, height / 760));
    const groundScreenY = Math.round(height * (phase === 'title' ? 0.8 : 0.76));
    const playerAnchorScreenX = Math.round(width * (isCompact ? 0.24 : 0.26));

    // Title mode runs a live parallax attract pan; playing locks cleanly onto the player
    const attractX = this.ambientTime * 210;
    const cameraX = phase === 'title' ? attractX : sim.player.x - playerAnchorScreenX / scale;

    // Trauma-squared screen shake
    const shakeMag = sim.shakeTrauma * sim.shakeTrauma * 14;
    const shakeX = shakeMag > 0.2 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.2 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Sky backdrop & beat-reactive horizon aura
    this.drawSkyAndParallax(ctx, width, height, groundScreenY, cameraX, biome, beatPulse);

    // 1b. Eren Yeager [B] Founding Titan Rumbling sky, Paths Tree of Light & March of Wall Titans
    if (phase !== 'title' && skin.variant === 'eren' && sim.invincibleTimer > 0) {
      drawFoundingTitanSkyAndRumbling(
        ctx,
        width,
        height,
        groundScreenY,
        cameraX,
        this.ambientTime,
        sim.invincibleTimer,
        sim.invincibleDuration
      );
    }

    // 2. World-space layer (ground, obstacles, particles, player)
    ctx.save();
    ctx.translate(0, groundScreenY);
    ctx.scale(scale, scale);

    const worldViewLeft = cameraX - 160;
    const worldViewRight = cameraX + width / scale + 220;

    // Ground & Pits
    const activeObstacles = phase === 'title' ? [] : sim.obstacles;
    this.drawGround(ctx, worldViewLeft, worldViewRight, cameraX, height / scale, biome, activeObstacles, beatPulse, sim.time);

    // Persistent glowing purple neon lighting & cracked crater trench along every Hollow Purple path
    if (phase !== 'title' && this.purplePaths.length > 0) {
      this.drawHollowPurpleTrench(
        ctx,
        worldViewLeft,
        worldViewRight,
        cameraX,
        activeObstacles,
        sim.hollowPurple,
        sim.player.x + sim.player.size * 0.5,
        this.ambientTime,
        beatPulse
      );
    }
    // Theme-matched luminous wake corridor for non-Gojo [Q] ultimates
    if (phase !== 'title' && this.themedUltPaths.length > 0) {
      drawThemedUltTrench(
        ctx,
        worldViewLeft,
        worldViewRight,
        cameraX,
        activeObstacles,
        this.themedUltPaths,
        this.ambientTime,
        beatPulse
      );
    }

    if (phase === 'title') {
      this.drawTitleShowcase(ctx, cameraX, width / scale, skin, biome, beatPulse);
    } else {
      // Upcoming finish portal gate at levelLength (for non-endless levels)
      if (!sim.isEndless && sim.levelLength >= worldViewLeft && sim.levelLength <= worldViewRight) {
        this.drawFinishGate(ctx, sim.levelLength - cameraX, biome, this.ambientTime);
      }

      // Draw Obstacles
      for (const obs of sim.obstacles) {
        if (obs.destroyed) continue;
        if (obs.x + obs.w < worldViewLeft || obs.x > worldViewRight) continue;
        this.drawObstacle(ctx, obs, cameraX, sim.time, biome, beatPulse);
      }

      // Resolve current pixel-art animation state for player & afterimages
      const pState = sim.player;
      const isEren = skin.variant === 'eren';
      const isArmin = skin.variant === 'armin';
      const isErenFounding = isEren && sim.invincibleTimer > 0;
      const isErenAttackTitan = isEren && !isErenFounding && (sim.titanFormTimer ?? 0) > 0;
      const isArminColossal = isArmin && (sim.invincibleTimer > 0 || (sim.titanFormTimer ?? 0) > 0);
      const isTitanGiant = isErenFounding || isErenAttackTitan || isArminColossal;
      const isOdmDashing = (isEren || isArmin) && !isTitanGiant && Boolean(sim.kamehameha && sim.kamehameha.active);
      const isInvincible = sim.invincibleTimer > 0 || isErenAttackTitan || isArminColossal;
      const isCasting = Boolean(sim.kamehameha || sim.hollowPurple);
      const castStyle: 'kamehameha' | 'purple' = sim.hollowPurple ? 'purple' : 'kamehameha';
      const playerAnim: PixelAnimState = pState.ducking
        ? 'duck'
        : isCasting
          ? 'cast'
          : !pState.grounded
            ? pState.usedDoubleJump
              ? 'double_jump'
              : pState.vy >= -40
                ? 'jump_up'
                : 'fall'
            : phase === 'warmup'
              ? 'idle'
              : 'run';

      // Draw Player Pixel-Art Afterimage Ghost Trails (vibrant rainbow-gold during 10s invincibility!)
      const rainbowTrail = ['#facc15', '#34d399', '#38bdf8', '#f472b6', '#fb923c'];
      for (let ti = 0; ti < (isTitanGiant || isOdmDashing ? 0 : this.trails.length); ti++) {
        const t = this.trails[ti];
        if (!t.active) continue;
        if (t.x + pState.size < worldViewLeft || t.x > worldViewRight) continue;
        const lifeFrac = t.life / t.maxLife;
        const alpha = lifeFrac * (isInvincible ? 0.34 : 0.16);
        if (alpha < 0.03) continue;
        const sx = t.x - cameraX + pState.size * 0.5;
        const sy = -(t.y + pState.size * 0.5);
        ctx.save();
        ctx.translate(sx, sy);
        if (t.rotation !== 0) ctx.rotate(t.rotation);
        ctx.globalAlpha = alpha;
        const tint = isInvincible
          ? rainbowTrail[(ti + Math.floor(this.ambientTime * 14)) % rainbowTrail.length]
          : skin.primary;
        drawPixelCharacter(ctx, skin, pState.size, {
          anim: playerAnim,
          time: this.ambientTime - (t.maxLife - t.life),
          silhouetteColor: tint,
        });
        ctx.restore();
      }

      // Draw Pixel-Art Humanoid Player (feet anchored firmly to floor, smooth cartoon animations!)
      if (sim.player.alive) {
        const p = sim.player;
        const sx = p.x - cameraX + p.size * 0.5;
        // Soft ground shadow directly under player's feet
        const heightAboveFloor = Math.max(0, p.y);
        if (heightAboveFloor < 180) {
          const shScale = Math.max(0.35, 1 - heightAboveFloor / 210);
          ctx.save();
          ctx.fillStyle = isInvincible ? 'rgba(250, 204, 21, 0.38)' : 'rgba(4, 8, 20, 0.42)';
          ctx.beginPath();
          ctx.ellipse(sx, 0, p.size * 0.42 * shScale, 4.2 * shScale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Floating energy floor bar beneath feet over open pits while invincible (gold) or in Training Room (emerald)!
        if ((isInvincible || sim.isTraining) && p.y <= 8) {
          ctx.save();
          const barGrad = ctx.createLinearGradient(sx - 34, 0, sx + 34, 0);
          if (isInvincible) {
            barGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
            barGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.95)');
            barGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
          } else {
            barGrad.addColorStop(0, 'rgba(44, 234, 163, 0)');
            barGrad.addColorStop(0.5, 'rgba(110, 231, 183, 0.85)');
            barGrad.addColorStop(1, 'rgba(44, 234, 163, 0)');
          }
          ctx.fillStyle = barGrad;
          ctx.fillRect(sx - 34, -2, 68, isInvincible ? 5 : 3.5);
          ctx.restore();
        }

        const syCenter = -(p.y + p.height * 0.5);

        // Star-Power / Anime Transformation 10-second invincibility halo & shield ring (giant Titan forms draw their own epic aura)
        if (isInvincible && !isTitanGiant) {
          const isWarn = sim.invincibleTimer < 2.5;
          const ringAlpha = isWarn && Math.floor(this.ambientTime * 16) % 2 === 0 ? 0.3 : 0.85;
          const formRingColor = skin.skills?.formAuraHex ?? '#facc15';
          ctx.save();
          ctx.translate(sx, syCenter);
          const starR = p.size * 0.96 + beatPulse * 5;
          // Lightweight 2-layer glow discs (zero per-frame createRadialGradient allocation)
          ctx.fillStyle = formRingColor;
          ctx.globalAlpha = ringAlpha * 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, starR * 1.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = ringAlpha * 0.22;
          ctx.beginPath();
          ctx.arc(0, 0, starR * 0.72, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isWarn ? '#fef08a' : formRingColor;
          ctx.globalAlpha = ringAlpha * 0.86;
          ctx.lineWidth = 2.5;
          ctx.setLineDash(DASH_8_5);
          ctx.beginPath();
          ctx.arc(0, 0, starR * 0.84, -this.ambientTime * 6, -this.ambientTime * 6 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash(DASH_EMPTY);

          // Naruto Sage Mode: subtle second warm amber-orange inner Senjutsu ring + 3 nature-energy orbs
          if (skin.variant === 'naruto') {
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(0, 0, starR * 0.68, this.ambientTime * 4.5, this.ambientTime * 4.5 + Math.PI * 1.45);
            ctx.stroke();
            for (let k = 0; k < 3; k++) {
              const ang = this.ambientTime * 5.2 + (k * Math.PI * 2) / 3;
              const ox = Math.cos(ang) * starR * 0.86;
              const oy = Math.sin(ang) * starR * 0.86;
              ctx.fillStyle = k === 0 ? '#fde047' : '#ef4444';
              ctx.beginPath();
              ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Diegetic ki aura: beam color (>=3 bullets) or ultimate orb color (>=5 bullets / active [Q])
        const readyCharges = Math.floor(sim.ammo / 3);
        const purpleReady = sim.ammo >= 5;
        if (readyCharges > 0 || sim.kamehameha || sim.hollowPurple) {
          ctx.save();
          ctx.translate(sx, syCenter);
          const isPurple = purpleReady || Boolean(sim.hollowPurple);
          const customBeamCol = skin.skills?.beamColor ?? '#00f0ff';
          const customOrbCol = skin.skills?.orbColor ?? '#c084fc';
          const customOrbOuter = skin.skills?.orbOuter ?? '#7e22ce';
          const auraR =
            p.size *
              (sim.hollowPurple
                ? 1.15
                : sim.kamehameha
                  ? 0.96
                  : isPurple
                    ? 0.92
                    : 0.78) +
            beatPulse * 4;
          // Lightweight 2-ring translucent ki aura (avoids per-frame radial gradient creation)
          ctx.fillStyle = isPurple ? customOrbOuter : customBeamCol;
          ctx.globalAlpha = isPurple ? 0.16 : 0.11;
          ctx.beginPath();
          ctx.arc(0, 0, auraR * 1.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isPurple ? customOrbCol : customBeamCol;
          ctx.globalAlpha = isPurple ? 0.22 : 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, auraR * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          const orbCount = isPurple ? 4 : 2;
          for (let i = 0; i < orbCount; i++) {
            const ang =
              this.ambientTime * (isPurple ? 6.8 : 4.6) + (Math.PI * 2 * i) / orbCount;
            const ox = Math.cos(ang) * (p.size * 0.74);
            const oy = Math.sin(ang) * (p.size * 0.54);
            ctx.fillStyle = isPurple
              ? skin.skills && !skin.skills.showGojoCutIn
                ? i % 2 === 0
                  ? '#ffffff'
                  : customOrbCol
                : i === 0
                  ? '#38bdf8'
                  : i === 2
                    ? '#ff2e63'
                    : '#e879f9'
              : i % 2 === 0
                ? '#ffffff'
                : customBeamCol;
            ctx.beginPath();
            ctx.arc(ox, oy, isPurple ? 3.6 : 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Subtle air-jump-ready diegetic halo when airborne so player knows 2 ngón is charged!
        if (!p.grounded && p.airJumpAvailable && !isInvincible) {
          ctx.save();
          ctx.translate(sx, syCenter);
          ctx.strokeStyle = 'rgba(255, 184, 0, 0.48)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash(DASH_6_5);
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.72 + beatPulse * 3, this.ambientTime * 4, this.ambientTime * 4 + Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Aerodynamic violet slide streaks while ducking (Lép xuống)
        if (p.ducking) {
          ctx.save();
          ctx.strokeStyle = '#e85cff';
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.moveTo(sx - 46, syCenter - 5);
          ctx.lineTo(sx - 18, syCenter - 5);
          ctx.moveTo(sx - 58, syCenter + 2);
          ctx.lineTo(sx - 24, syCenter + 2);
          ctx.moveTo(sx - 38, syCenter + 7);
          ctx.lineTo(sx - 16, syCenter + 7);
          ctx.stroke();
          ctx.restore();
        }

        if (isErenFounding) {
          // Strictly Eren Yeager [B]: Colossal ~5.9x Founding Titan (Titan Thủy Tổ)
          drawFoundingTitanForm(
            ctx,
            sx,
            p.y,
            p.size,
            this.ambientTime,
            sim.invincibleTimer,
            sim.invincibleDuration,
            p.flashTimer > 0
          );
        } else if (isErenAttackTitan) {
          // Strictly Eren Yeager [Q]: Giant ~3.6x Attack Titan (Titan Tiến Công)
          const isWarHammerCast = Boolean(
            sim.kamehameha?.active && sim.kamehameha.titanSkillMode === 'warhammer_spikes'
          );
          drawAttackTitanForm(
            ctx,
            sx,
            p.y,
            p.size,
            playerAnim,
            this.ambientTime,
            sim.titanFormTimer ?? 0,
            sim.titanFormDuration ?? 6.5,
            p.flashTimer > 0,
            isWarHammerCast
          );
        } else if (isArminColossal) {
          // Strictly Armin Arlert [Q] & extended [B]: Colossal Titan (9.0x = 2.5x Attack Titan height!)
          const isExtendedB = sim.invincibleTimer > 0;
          const stompProgress =
            sim.kamehameha?.active && sim.kamehameha.titanSkillMode === 'colossal_stomp'
              ? sim.kamehameha.elapsed / Math.max(0.05, sim.kamehameha.duration)
              : null;
          drawColossalTitanForm(
            ctx,
            sx,
            p.y,
            p.size,
            playerAnim,
            this.ambientTime,
            isExtendedB ? sim.invincibleTimer : (sim.titanFormTimer ?? 0),
            isExtendedB ? sim.invincibleDuration : (sim.titanFormDuration ?? 6.5),
            p.flashTimer > 0,
            isExtendedB,
            stompProgress
          );
        } else if (!isOdmDashing) {
          // Draw crisp animated pixel humanoid anchored at exact feet position (-p.y)
          ctx.save();
          if (playerAnim === 'double_jump') {
            // Brisk tucked forward somersault flip ONLY during double jump!
            ctx.translate(sx, -(p.y + p.size * 0.5));
            ctx.rotate(p.rotation);
          } else {
            // Subtle landing/takeoff squash & stretch WITHOUT crushing the duck pixel sprite
            const softSX = p.ducking ? 1 : 1 + (p.scaleX - 1) * 0.45;
            const softSY = p.ducking ? 1 : 1 + (p.scaleY - 1) * 0.45;
            const tilt =
              playerAnim === 'run'
                ? 0.06
                : playerAnim === 'jump_up'
                  ? -0.05
                  : playerAnim === 'fall'
                    ? 0.05
                    : 0;
            ctx.translate(sx, -p.y);
            ctx.rotate(tilt);
            ctx.scale(softSX, softSY);
            ctx.translate(0, -p.size * 0.5);
          }
          drawPixelCharacter(ctx, skin, p.size, {
            anim: playerAnim,
            time: this.ambientTime,
            flashWhite: p.flashTimer > 0,
            invincible: isInvincible,
            invincibleTimeLeft: sim.invincibleTimer,
            castStyle,
          });
          ctx.restore();
        }
      }

      // Draw Active [F] Signature Skill (exact 1:1 20m capsule, custom procedural VFX per character!)
      if (sim.kamehameha && sim.kamehameha.active) {
        if (!drawCustomBeamSkill(ctx, sim.kamehameha, cameraX, this.ambientTime, skin, isTitanGiant)) {
          this.drawKamehameha(ctx, sim.kamehameha, cameraX, this.ambientTime, skin);
        }
      }

      // Draw Billowing Ground Dust Clouds (viewport-culled, no per-item save/restore)
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        if (!d.active) continue;
        if (d.x + d.radius < worldViewLeft || d.x - d.radius > worldViewRight) continue;
        const ratio = d.life / d.maxLife;
        ctx.globalAlpha = ratio * Math.sqrt(Math.sqrt(ratio));
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x - cameraX, -d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Active [Q] Colossal Ultimate (dedicated movie-accurate VFX per character, exact 1:1 60m scale!)
      if (sim.hollowPurple && sim.hollowPurple.active) {
        if (!drawCustomUltimateSkill(ctx, sim.hollowPurple, cameraX, this.ambientTime, skin)) {
          this.drawHollowPurple(ctx, sim.hollowPurple, cameraX, this.ambientTime);
        }
      }

      // Draw Eren-only [B] Founding Titan [Q]-style vertical Titan lightning explosion pillar
      if (
        this.erenBTransformVisual &&
        this.erenBTransformVisual.active &&
        !sim.hollowPurple?.active &&
        skin.variant === 'eren'
      ) {
        const bt = this.erenBTransformVisual;
        const chargeT =
          bt.phase === 'charge' ? Math.min(1, bt.elapsed / Math.max(0.01, bt.chargeDuration)) : 1;
        let fadeT = 0;
        let fadeScale = 1;
        let alpha = 1;
        if (bt.phase === 'fade') {
          fadeT = Math.min(1, (bt.elapsed - bt.activeEnd) / Math.max(0.01, bt.duration - bt.activeEnd));
          fadeScale = Math.max(0.04, (1 - fadeT) * (1 - fadeT));
          alpha = Math.max(0, 1 - fadeT);
        }
        drawErenTitanExplosion(
          ctx,
          bt,
          bt.launchX - cameraX,
          bt.orbX - cameraX,
          -bt.orbY,
          150,
          chargeT,
          fadeT,
          fadeScale,
          alpha,
          this.ambientTime,
          false
        );
      }

      // Draw Shockwaves (viewport-culled, no per-item save/restore)
      for (let i = 0; i < this.shockwaves.length; i++) {
        const s = this.shockwaves[i];
        if (!s.active) continue;
        if (s.x + s.radius < worldViewLeft || s.x - s.radius > worldViewRight) continue;
        const alpha = s.life / s.maxLife;
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 3 * alpha + 1;
        ctx.beginPath();
        ctx.arc(s.x - cameraX, -s.y, s.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Draw Tumbling Jagged Ground Rock Debris & Slabs (foreground layer for tactile weight!)
      this.drawRockDebris(ctx, cameraX, worldViewLeft, worldViewRight);

      // Draw Pooled Particles (viewport-culled, direct rotated vertices without save/restore)
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (!pt.active) continue;
        const padX = pt.size * 1.6;
        if (pt.x + padX < worldViewLeft || pt.x - padX > worldViewRight) continue;
        const alpha = pt.life / pt.maxLife;
        const px = pt.x - cameraX;
        const py = -pt.y;
        const sz = pt.size * (0.4 + 0.6 * alpha);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        const rot = pt.rotation;
        if (pt.shape === 'square' && rot === 0) {
          ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
          continue;
        }
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        if (pt.shape === 'diamond') {
          const rx = sz * 0.8;
          ctx.beginPath();
          ctx.moveTo(px + sin * sz, py - cos * sz);
          ctx.lineTo(px + cos * rx, py + sin * rx);
          ctx.lineTo(px - sin * sz, py + cos * sz);
          ctx.lineTo(px - cos * rx, py - sin * rx);
          ctx.closePath();
          ctx.fill();
        } else if (pt.shape === 'shard') {
          const sy1 = sz * 0.5;
          const sy3 = sz * 0.6;
          ctx.beginPath();
          ctx.moveTo(px - sz * cos - sy1 * sin, py - sz * sin + sy1 * cos);
          ctx.lineTo(px + sz * sin, py - sz * cos);
          ctx.lineTo(px + sz * cos - sy3 * sin, py + sz * sin + sy3 * cos);
          ctx.closePath();
          ctx.fill();
        } else {
          const h = sz * 0.5;
          const hc = h * cos;
          const hs = h * sin;
          ctx.beginPath();
          ctx.moveTo(px - hc + hs, py - hs - hc);
          ctx.lineTo(px + hc + hs, py + hs - hc);
          ctx.lineTo(px + hc - hs, py + hs + hc);
          ctx.lineTo(px - hc - hs, py - hs + hc);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // Draw Floating Kinetic Callouts (e.g., NHẢY ĐÔI!)
      for (const c of this.callouts) {
        if (!c.active) continue;
        const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#060a16';
        ctx.strokeText(c.text, c.x - cameraX, -c.y);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x - cameraX, -c.y);
        ctx.restore();
      }
    }

    ctx.restore();

    // Brief dramatic themed screen flash on [F] beam ignition
    if (phase !== 'title' && sim.kamehameha && sim.kamehameha.elapsed < 0.2) {
      const flashAlpha = (1 - sim.kamehameha.elapsed / 0.2) * 0.26;
      const beamRgb = skin.skills?.beamGlowRgba ?? '0, 229, 255';
      ctx.save();
      ctx.fillStyle = `rgba(${beamRgb}, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Ultimate [Q] atmosphere & eruption flash during Hollow Purple / Anime Signature Orb
    if (phase !== 'title' && sim.hollowPurple && sim.hollowPurple.active) {
      const hp = sim.hollowPurple;
      const customSkills = skin.skills && !skin.skills.showGojoCutIn ? skin.skills : null;
      ctx.save();
      if (hp.phase === 'charge') {
        const t = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
        ctx.fillStyle = `rgba(12, 4, 28, ${(t * 0.34).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else {
        const beamElapsed = hp.elapsed - hp.chargeDuration;
        if (beamElapsed < 0.22) {
          const flash = (1 - beamElapsed / 0.22) * 0.38;
          ctx.globalAlpha = flash;
          ctx.fillStyle = customSkills ? customSkills.orbCoreTint : '#d8b4fe';
          ctx.fillRect(0, 0, width, height);
        } else {
          const fadeOut =
            hp.phase === 'fade'
              ? 1 - (hp.elapsed - hp.activeEnd) / Math.max(0.01, hp.duration - hp.activeEnd)
              : 1;
          ctx.globalAlpha = 0.14 * Math.max(0, fadeOut);
          ctx.fillStyle = customSkills ? customSkills.orbOuter : '#581c87';
          ctx.fillRect(0, 0, width, height);
        }
      }
      ctx.restore();
    }

    // Eren-only [B] Founding Titan transformation flash matching [Q]
    if (
      phase !== 'title' &&
      this.erenBTransformVisual &&
      this.erenBTransformVisual.active &&
      !sim.hollowPurple?.active &&
      skin.variant === 'eren'
    ) {
      const bt = this.erenBTransformVisual;
      ctx.save();
      if (bt.phase === 'charge') {
        const t = Math.min(1, bt.elapsed / Math.max(0.01, bt.chargeDuration));
        ctx.fillStyle = `rgba(18, 12, 4, ${(t * 0.34).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else {
        const beamElapsed = bt.elapsed - bt.chargeDuration;
        if (beamElapsed < 0.22) {
          const flash = (1 - beamElapsed / 0.22) * 0.38;
          ctx.globalAlpha = flash;
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(0, 0, width, height);
        } else {
          const fadeOut =
            bt.phase === 'fade'
              ? 1 - (bt.elapsed - bt.activeEnd) / Math.max(0.01, bt.duration - bt.activeEnd)
              : 1;
          ctx.globalAlpha = 0.14 * Math.max(0, fadeOut);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(0, 0, width, height);
        }
      }
      ctx.restore();
    }

    ctx.restore();

    // Lazily preload only the active hero's [Q] cut-in portrait so it snaps in instantaneously on press
    if (!skin.skills || skin.skills.showGojoCutIn) {
      this.gojoCutIn.preload();
    } else {
      this.heroCutIn.preloadSkin(skin.id, skin);
    }

    // Screen-anchored ultimate cut-in across the upper screen during [Q]
    if (phase !== 'title' && sim.hollowPurple && sim.hollowPurple.active) {
      if (!skin.skills || skin.skills.showGojoCutIn) {
        this.gojoCutIn.render(ctx, width, height, sim.hollowPurple, this.ambientTime);
      } else {
        this.heroCutIn.render(ctx, width, height, sim.hollowPurple, skin, this.ambientTime);
      }
    }

    // Eren-only [B] Founding Titan anime hand-bite cut-in matching [Q]
    if (
      phase !== 'title' &&
      this.erenBTransformVisual &&
      this.erenBTransformVisual.active &&
      !sim.hollowPurple?.active &&
      skin.variant === 'eren'
    ) {
      this.heroCutIn.render(ctx, width, height, this.erenBTransformVisual, skin, this.ambientTime, {
        chargeMain: 'THỦY TỔ · RUNG CHẤN',
        chargeSub: 'EREN YEAGER · TỌA ĐỘ',
        main: 'RUNG CHẤN THỦY TỔ',
        sub: 'EREN YEAGER · TỌA ĐỘ',
      });
    }
  }

  private skyGradCache: { key: string; sky: CanvasGradient; glow: CanvasGradient } | null = null;

  private drawSkyAndParallax(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    groundScreenY: number,
    cameraX: number,
    biome: BiomePalette,
    beatPulse: number
  ): void {
    const cacheKey = `${biome.id}_${groundScreenY}`;
    if (!this.skyGradCache || this.skyGradCache.key !== cacheKey) {
      const sky = ctx.createLinearGradient(0, 0, 0, groundScreenY);
      sky.addColorStop(0, biome.skyTop);
      sky.addColorStop(1, biome.skyBottom);

      const glow = ctx.createLinearGradient(0, groundScreenY - 190, 0, groundScreenY);
      glow.addColorStop(0, 'rgba(0,0,0,0)');
      glow.addColorStop(1, biome.horizonGlow);
      this.skyGradCache = { key: cacheKey, sky, glow };
    }

    ctx.fillStyle = this.skyGradCache.sky;
    ctx.fillRect(0, 0, width, height);

    // Subtle geometric horizon glow
    ctx.save();
    ctx.globalAlpha = 0.14 + beatPulse * 0.09;
    ctx.fillStyle = this.skyGradCache.glow;
    ctx.fillRect(0, groundScreenY - 190, width, 190);
    ctx.restore();

    // Iconic beat-reactive geometric Prism Sun emblem in calm upper-right sky
    const sunX = width * 0.8;
    const sunY = Math.max(115, groundScreenY * 0.28);
    const sunR = Math.min(width, height) * 0.075 + beatPulse * 6;
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.globalAlpha = 0.14 + beatPulse * 0.08;
    ctx.strokeStyle = biome.accentPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -sunR * 1.45);
    ctx.lineTo(sunR * 1.45, 0);
    ctx.lineTo(0, sunR * 1.45);
    ctx.lineTo(-sunR * 1.45, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.rotate(this.ambientTime * 0.12);
    ctx.strokeStyle = biome.accentSecondary;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-sunR * 0.72, -sunR * 0.72, sunR * 1.44, sunR * 1.44);
    ctx.restore();

    // Subtle drifting geometric starlight motes in upper sky (single alpha pass)
    ctx.save();
    ctx.fillStyle = biome.accentPrimary;
    ctx.globalAlpha = 0.22 + beatPulse * 0.08;
    const spanW = width + 80;
    const skySpan = Math.max(120, groundScreenY - 180);
    for (let i = 0; i < 14; i++) {
      const seed = i * 197.3;
      const mx = (((seed * 13 - cameraX * (0.04 + (i % 3) * 0.02)) % spanW) + spanW) % spanW - 40;
      const my = 44 + ((seed * 7) % skySpan);
      const ms = 2 + (i % 3);
      ctx.fillRect(mx, my, ms, ms);
    }
    ctx.restore();

    // Subtle background architectural grid lines (distant parallax)
    const bgGridSize = 96;
    const bgOffsetX = -(cameraX * 0.08) % bgGridSize;
    ctx.strokeStyle = biome.gridLine;
    ctx.lineWidth = 1;
    ctx.save();
    ctx.globalAlpha = 0.25 + beatPulse * 0.1;
    ctx.beginPath();
    for (let x = bgOffsetX; x < width; x += bgGridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, groundScreenY);
    }
    for (let y = groundScreenY - bgGridSize; y > 0; y -= bgGridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.restore();

    // Far geometric peaks (0.12x parallax)
    ctx.fillStyle = biome.mountainFar;
    const farSpan = 340;
    const farStart = Math.floor((cameraX * 0.12) / farSpan) - 1;
    const farCount = Math.ceil(width / farSpan) + 3;
    ctx.beginPath();
    ctx.moveTo(0, groundScreenY);
    for (let i = 0; i < farCount; i++) {
      const idx = farStart + i;
      const baseX = idx * farSpan - cameraX * 0.12;
      const peakH = 120 + ((Math.abs(idx * 73) % 5) * 28);
      ctx.lineTo(baseX, groundScreenY);
      ctx.lineTo(baseX + farSpan * 0.5, groundScreenY - peakH);
      ctx.lineTo(baseX + farSpan, groundScreenY);
    }
    ctx.lineTo(width, groundScreenY);
    ctx.closePath();
    ctx.fill();

    // Midground architectural monolith towers (0.26x parallax — 2 batched passes to avoid state churn)
    const nearSpan = 220;
    const nearStart = Math.floor((cameraX * 0.26) / nearSpan) - 1;
    const nearCount = Math.ceil(width / nearSpan) + 3;
    const nearScroll = cameraX * 0.26;
    ctx.fillStyle = biome.mountainNear;
    for (let i = 0; i < nearCount; i++) {
      const idx = nearStart + i;
      const bx = idx * nearSpan - nearScroll;
      const bw = 72 + ((Math.abs(idx * 37) % 3) * 24);
      const bh = 68 + ((Math.abs(idx * 53) % 4) * 32) + beatPulse * 6;
      ctx.fillRect(bx, groundScreenY - bh, bw, bh);
    }
    ctx.fillStyle = biome.accentPrimary;
    ctx.globalAlpha = 0.28 + beatPulse * 0.2;
    for (let i = 0; i < nearCount; i++) {
      const idx = nearStart + i;
      const bx = idx * nearSpan - nearScroll;
      const bw = 72 + ((Math.abs(idx * 37) % 3) * 24);
      const bh = 68 + ((Math.abs(idx * 53) % 4) * 32) + beatPulse * 6;
      ctx.fillRect(bx, groundScreenY - bh, bw, 3);
    }
    ctx.globalAlpha = 1;
  }

  private drawGround(
    ctx: CanvasRenderingContext2D,
    viewLeft: number,
    viewRight: number,
    cameraX: number,
    worldHeightBelow: number,
    biome: BiomePalette,
    obstacles: Obstacle[],
    beatPulse: number,
    simTime: number
  ): void {
    // Split base ground around all pits using reusable scratch arrays (zero per-frame array allocations)
    const allPits = this.visiblePits;
    const pits = this.visibleOpenPits;
    const bridgedPits = this.visibleBridgedPits;
    const segments = this.groundSegments;
    allPits.length = 0;
    pits.length = 0;
    bridgedPits.length = 0;
    segments.length = 0;

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.kind === 'pit' && o.x + o.w >= viewLeft && o.x <= viewRight) {
        allPits.push(o);
        if (o.bridged) bridgedPits.push(o);
        else pits.push(o);
      }
    }
    if (allPits.length > 1) {
      allPits.sort((a, b) => a.x - b.x);
    }

    let cursor = viewLeft;
    for (let i = 0; i < allPits.length; i++) {
      const pit = allPits[i];
      if (pit.x > cursor) {
        segments.push({ start: cursor, end: pit.x });
      }
      cursor = Math.max(cursor, pit.x + pit.w);
    }
    if (cursor < viewRight) {
      segments.push({ start: cursor, end: viewRight });
    }

    // Draw void glow inside open pits
    if (pits.length > 0) {
      ctx.globalAlpha = 0.28 + beatPulse * 0.14;
      ctx.fillStyle = biome.hazardCore;
      for (let i = 0; i < pits.length; i++) {
        const pit = pits[i];
        ctx.fillRect(pit.x - cameraX, 20, pit.w, 160);
      }
      ctx.globalAlpha = 1;
    }

    // Draw solid ground segments (no ctx.clip overhead!)
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const sx = seg.start - cameraX;
      const sw = seg.end - seg.start;

      ctx.fillStyle = biome.groundFill;
      ctx.fillRect(sx, 0, sw, worldHeightBelow + 240);

      // Floor geometric tile pattern clamped strictly inside segment
      ctx.strokeStyle = biome.gridLine;
      ctx.lineWidth = 1.5;
      const firstTile = Math.ceil(seg.start / TILE) * TILE;
      ctx.beginPath();
      for (let gx = firstTile; gx <= seg.end; gx += TILE) {
        const lx = gx - cameraX;
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, 240);
      }
      for (let gy = TILE; gy <= 208; gy += TILE) {
        ctx.moveTo(sx, gy);
        ctx.lineTo(sx + sw, gy);
      }
      ctx.stroke();

      // Top crisp neon ground rail
      ctx.fillStyle = biome.groundLine;
      ctx.fillRect(sx, 0, sw, 4);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.65 + beatPulse * 0.35;
      ctx.fillRect(sx, 0, sw, 1.5);
      ctx.globalAlpha = 1;
    }

    // Draw distinctive rising protective earth bridges over every sealed pit (xây đất bảo hộ dưới chân)
    if (bridgedPits.length > 0) {
      const grads = this.getStaticGradients(ctx);
      for (let i = 0; i < bridgedPits.length; i++) {
        const pit = bridgedPits[i];
        const bx = pit.x - cameraX;
        const bw = pit.w;
        const age = Math.max(0, simTime - (pit.bridgedAt ?? 0));
        const riseT = Math.min(1, age / 0.22);
        const riseEase = 1 - Math.pow(1 - riseT, 3);
        const yOffset = (1 - riseEase) * 52;
        const freshFlash = age < 0.35 ? 1 - age / 0.35 : 0;

        // Deep reconstructed violet crystalline basalt slab (reuse cached gradient when settled)
        if (yOffset <= 0.05) {
          ctx.fillStyle = grads.bridgedSlab;
        } else {
          const slabGrad = ctx.createLinearGradient(0, yOffset, 0, yOffset + 190);
          slabGrad.addColorStop(0, '#2e1065');
          slabGrad.addColorStop(0.28, '#1b1138');
          slabGrad.addColorStop(1, '#090717');
          ctx.fillStyle = slabGrad;
        }
        ctx.fillRect(bx, yOffset, bw, worldHeightBelow + 220);

        // Crystalline protective brick grid
        ctx.strokeStyle = '#c084fc';
        ctx.globalAlpha = Math.min(1, 0.36 + beatPulse * 0.14 + freshFlash * 0.35);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const step = TILE;
        for (let ox = step; ox < bw; ox += step) {
          ctx.moveTo(bx + ox, yOffset);
          ctx.lineTo(bx + ox, yOffset + 180);
        }
        for (let oy = 26; oy <= 160; oy += 32) {
          ctx.moveTo(bx, yOffset + oy);
          ctx.lineTo(bx + bw, yOffset + oy);
        }
        ctx.stroke();

        // Diagonal geometric reinforcement trusses along the top deck
        ctx.strokeStyle = '#e879f9';
        ctx.globalAlpha = Math.min(1, 0.28 + freshFlash * 0.4);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let ox = 0; ox < bw - 8; ox += step) {
          const segW = Math.min(step, bw - ox);
          ctx.moveTo(bx + ox, yOffset + 26);
          ctx.lineTo(bx + ox + segW * 0.5, yOffset + 5);
          ctx.lineTo(bx + ox + segW, yOffset + 26);
        }
        ctx.stroke();

        // Glowing seam anchor pillars on left & right chasm walls
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(bx - 2, yOffset, 4, 54);
        ctx.fillRect(bx + bw - 2, yOffset, 4, 54);

        // Solid luminous protective runway top rail
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(bx, yOffset, bw, 6.5);
        ctx.fillStyle = '#f5d0fe';
        ctx.fillRect(bx, yOffset, bw, 3);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.78 + beatPulse * 0.22;
        ctx.fillRect(bx, yOffset, bw, 1.4);

        // Brief rising light aura right as the protective earth snaps into place
        if (freshFlash > 0.02) {
          const upGlow = ctx.createLinearGradient(0, yOffset - 38, 0, yOffset + 2);
          upGlow.addColorStop(0, 'rgba(232, 121, 249, 0)');
          upGlow.addColorStop(1, 'rgba(245, 208, 254, 0.55)');
          ctx.globalAlpha = freshFlash;
          ctx.fillStyle = upGlow;
          ctx.fillRect(bx, yOffset - 38, bw, 40);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawTitleShowcase(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    worldViewWidth: number,
    skin: CubeSkin,
    biome: BiomePalette,
    beatPulse: number
  ): void {
    // Stage the animated pixel-art hero cleanly in the open center-right spotlight
    const anchorOffset = worldViewWidth > 900 ? worldViewWidth * 0.61 : worldViewWidth * 0.76;
    const demoWorldX = cameraX + anchorOffset;

    // Synchronize spike positions with hero jump arc so the showcase character heroically vaults every spike!
    const spacing = 360;
    const phaseInSpan = ((demoWorldX % spacing) + spacing) % spacing;
    const jumpStart = 75;
    const jumpSpan = 210;
    let jumpArc = 0;
    let demoAnim: PixelAnimState = 'run';
    if (phaseInSpan >= jumpStart && phaseInSpan <= jumpStart + jumpSpan) {
      const t = (phaseInSpan - jumpStart) / jumpSpan;
      jumpArc = Math.sin(t * Math.PI) * 116;
      demoAnim = t < 0.52 ? 'jump_up' : 'fall';
    }

    const firstCluster = Math.floor(cameraX / spacing) - 1;
    const clusterCount = Math.ceil(worldViewWidth / spacing) + 3;
    for (let i = 0; i < clusterCount; i++) {
      const wx = (firstCluster + i) * spacing + 180 - TILE * 0.5;
      const sx = wx - cameraX;
      this.drawSingleFacetedSpike(ctx, sx, 0, TILE, TILE, biome);
    }

    const heroScreenX = demoWorldX - cameraX;
    const heroSize = 54;
    const heroScreenY = -(jumpArc + heroSize * 0.5);

    // Ground shadow
    const shScale = Math.max(0.38, 1 - jumpArc / 190);
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 20, 0.45)';
    ctx.beginPath();
    ctx.ellipse(heroScreenX, 0, 22 * shScale, 4.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(heroScreenX, heroScreenY);
    ctx.strokeStyle = skin.primary;
    ctx.globalAlpha = 0.28 + beatPulse * 0.25;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 40 + beatPulse * 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawPixelCharacter(ctx, skin, heroSize, {
      anim: demoAnim,
      time: this.ambientTime,
    });
    ctx.restore();
  }

  private drawSingleFacetedSpike(
    ctx: CanvasRenderingContext2D,
    sx: number,
    syBottom: number,
    w: number,
    h: number,
    biome: BiomePalette,
    isTall = false
  ): void {
    const topX = sx + w * 0.5;
    const topY = syBottom - h;

    // Dark crisp silhouette
    ctx.beginPath();
    ctx.moveTo(sx - 1.5, syBottom);
    ctx.lineTo(topX, topY - 2);
    ctx.lineTo(sx + w + 1.5, syBottom);
    ctx.closePath();
    ctx.fillStyle = '#060a16';
    ctx.fill();

    // Left bright specular crystal facet
    ctx.beginPath();
    ctx.moveTo(sx + 1, syBottom);
    ctx.lineTo(topX, topY);
    ctx.lineTo(topX, syBottom);
    ctx.closePath();
    ctx.fillStyle = biome.hazardCore;
    ctx.fill();

    // Right deep shadow facet
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(sx + w - 1, syBottom);
    ctx.lineTo(topX, syBottom);
    ctx.closePath();
    ctx.fillStyle = '#8f133b';
    ctx.fill();

    // Luminous white-pink edge highlight
    ctx.strokeStyle = biome.hazardEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 2, syBottom - 1);
    ctx.lineTo(topX, topY + 1);
    ctx.lineTo(sx + w - 2, syBottom - 1);
    ctx.stroke();

    // Tall spire double-chevron crest cue (signals Xòe tay / Double Jump!)
    if (isTall) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2.2;
      const cy = syBottom - h * 0.38;
      ctx.beginPath();
      ctx.moveTo(topX - 8, cy + 5);
      ctx.lineTo(topX, cy - 3);
      ctx.lineTo(topX + 8, cy + 5);
      ctx.moveTo(topX - 6, cy + 13);
      ctx.lineTo(topX, cy + 5);
      ctx.lineTo(topX + 6, cy + 13);
      ctx.stroke();
    }
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    obs: Obstacle,
    cameraX: number,
    simTime: number,
    biome: BiomePalette,
    beatPulse: number
  ): void {
    const sx = obs.x - cameraX;
    const worldY = getObstacleDynamicY(obs, simTime);
    const syBottom = -worldY;

    switch (obs.kind) {
      case 'spike':
        this.drawSingleFacetedSpike(ctx, sx, syBottom, obs.w, obs.h, biome);
        break;
      case 'double_spike':
        this.drawSingleFacetedSpike(ctx, sx, syBottom, obs.w * 0.5, obs.h, biome);
        this.drawSingleFacetedSpike(ctx, sx + obs.w * 0.5, syBottom, obs.w * 0.5, obs.h, biome);
        break;
      case 'triple_spike': {
        const w3 = obs.w / 3;
        this.drawSingleFacetedSpike(ctx, sx, syBottom, w3, obs.h, biome);
        this.drawSingleFacetedSpike(ctx, sx + w3, syBottom, w3, obs.h, biome);
        this.drawSingleFacetedSpike(ctx, sx + w3 * 2, syBottom, w3, obs.h, biome);
        break;
      }
      case 'tall_spike':
        this.drawSingleFacetedSpike(ctx, sx, syBottom, obs.w, obs.h, biome, true);
        break;
      case 'block':
      case 'moving_platform': {
        // Optional motion rail for moving platforms
        if (obs.kind === 'moving_platform' && obs.moveAmpY) {
          const cx = sx + obs.w * 0.5;
          const topRail = -(obs.y + obs.moveAmpY + obs.h * 0.5);
          const botRail = -(obs.y - obs.moveAmpY + obs.h * 0.5);
          ctx.save();
          ctx.strokeStyle = biome.accentSecondary;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 2;
          ctx.setLineDash(DASH_5_5);
          ctx.beginPath();
          ctx.moveTo(cx, topRail);
          ctx.lineTo(cx, botRail);
          ctx.stroke();
          ctx.restore();
        }

        const topY = syBottom - obs.h;
        ctx.fillStyle = '#050814';
        ctx.fillRect(sx - 2, topY - 2, obs.w + 4, obs.h + 4);
        ctx.fillStyle = biome.blockFill;
        ctx.fillRect(sx, topY, obs.w, obs.h);

        // Inner chamfered architectural frame
        ctx.strokeStyle = obs.kind === 'moving_platform' ? biome.accentSecondary : biome.blockBorder;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sx + 1.5, topY + 1.5, obs.w - 3, obs.h - 3);

        // Bright safe landing rail on top edge
        ctx.fillStyle = obs.kind === 'moving_platform' ? '#ffd23f' : biome.accentPrimary;
        ctx.fillRect(sx + 1, topY, obs.w - 2, 4);

        // Inner geometric cross-details
        ctx.strokeStyle = biome.gridLine;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 9, topY + 10, Math.max(4, obs.w - 18), Math.max(4, obs.h - 18));
        break;
      }
      case 'sawblade': {
        const cx = sx + obs.w * 0.5;
        const cy = syBottom - obs.h * 0.5;
        const r = obs.w * 0.48;

        // Vertical guide line if oscillating
        if (obs.moveAmpY) {
          ctx.save();
          ctx.strokeStyle = biome.hazardEdge;
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = 2;
          ctx.setLineDash(DASH_4_6);
          ctx.beginPath();
          ctx.moveTo(cx, -(obs.y + obs.moveAmpY + obs.h * 0.5));
          ctx.lineTo(cx, -(obs.y - obs.moveAmpY + obs.h * 0.5));
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(simTime * 5.2);

        ctx.beginPath();
        for (let i = 0; i < SAWBLADE_TEETH * 2; i++) {
          const x = SAWBLADE_VERTS[i * 2] * r;
          const y = SAWBLADE_VERTS[i * 2 + 1] * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = '#090d1a';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = biome.hazardCore;
        ctx.stroke();

        // Inner metallic hub
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = biome.hazardCore;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'overhead_beam': {
        const topY = syBottom - obs.h;
        // Support ceiling pylons
        ctx.fillStyle = '#1b1029';
        ctx.fillRect(sx + 6, topY - 260, 10, 260);
        ctx.fillRect(sx + obs.w - 16, topY - 260, 10, 260);

        // Main hazard housing
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, topY - 2, obs.w + 4, obs.h + 4);
        ctx.fillStyle = '#2b0b20';
        ctx.fillRect(sx, topY, obs.w, obs.h);

        // Caution diagonal stripes (analytically clamped to beam rect — zero ctx.clip() overhead!)
        ctx.strokeStyle = biome.hazardCore;
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        const beamH = obs.h;
        for (let dx = -beamH; dx < obs.w + beamH; dx += 24) {
          const xA = Math.max(0, dx);
          const xB = Math.min(obs.w, dx + beamH);
          if (xB <= xA) continue;
          ctx.moveTo(sx + xA, topY + beamH - (xA - dx));
          ctx.lineTo(sx + xB, topY + beamH - (xB - dx));
        }
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Glowing crimson bottom laser edge
        ctx.fillStyle = biome.hazardCore;
        ctx.fillRect(sx, syBottom - 7, obs.w, 7);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.7 + beatPulse * 0.3;
        ctx.fillRect(sx + 4, syBottom - 4, obs.w - 8, 2);
        ctx.globalAlpha = 1;

        // Clear visual label for low laser ducking corridor
        ctx.fillStyle = '#e85cff';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('XÒE TAY · LÉP XUỐNG', sx + obs.w * 0.5, topY - 10);
        break;
      }
      case 'jump_pad': {
        const topY = syBottom - obs.h;
        // Base dock
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(sx - 2, topY + 4, obs.w + 4, obs.h - 4);
        ctx.fillStyle = '#ffb800';
        ctx.beginPath();
        ctx.moveTo(sx, syBottom);
        ctx.lineTo(sx + 8, topY);
        ctx.lineTo(sx + obs.w - 8, topY);
        ctx.lineTo(sx + obs.w, syBottom);
        ctx.closePath();
        ctx.fill();

        // Animated upward chevrons above pad
        const lift = (simTime * 28) % 16;
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 1 - lift / 16;
        ctx.beginPath();
        ctx.moveTo(sx + obs.w * 0.25, topY - 6 - lift);
        ctx.lineTo(sx + obs.w * 0.5, topY - 15 - lift);
        ctx.lineTo(sx + obs.w * 0.75, topY - 6 - lift);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'jump_orb': {
        const cx = sx + obs.w * 0.5;
        const cy = syBottom - obs.h * 0.5;
        const r = obs.w * 0.48 + beatPulse * 4;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha = obs.consumed ? 0.25 : 1;

        // Rotating outer dashed energy ring
        ctx.save();
        ctx.rotate(simTime * 3.5);
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.setLineDash(DASH_10_6);
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Core glowing sphere
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb800';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Inner diamond
        ctx.fillStyle = '#090d1a';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'portal': {
        const topY = syBottom - obs.h;
        const targetPalette = BIOMES[(obs.targetBiome ?? 0) % BIOMES.length];
        ctx.save();
        // Vertical glowing prism beam
        ctx.fillStyle = targetPalette.accentPrimary;
        ctx.globalAlpha = 0.22 + beatPulse * 0.14;
        ctx.fillRect(sx, topY, obs.w, obs.h);
        ctx.globalAlpha = 1;

        // Portal arch frame
        ctx.strokeStyle = targetPalette.accentPrimary;
        ctx.lineWidth = 4;
        ctx.strokeRect(sx + 4, topY + 4, obs.w - 8, obs.h - 8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 10, topY + 12, obs.w - 20, obs.h - 24);

        // Speed chevron inside portal
        const midY = topY + obs.h * 0.5;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + obs.w * 0.3, midY - 14);
        ctx.lineTo(sx + obs.w * 0.65, midY);
        ctx.lineTo(sx + obs.w * 0.3, midY + 14);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'coin': {
        if (obs.consumed) return;
        const cx = sx + obs.w * 0.5;
        const cy = syBottom - obs.h * 0.5 + Math.sin(simTime * 4.5 + obs.x) * 6;
        const spinScale = 0.55 + 0.45 * Math.abs(Math.cos(simTime * 3.2));

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(spinScale, 1);

        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fillStyle = '#090d1a';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();

        // Inner 4-point star
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(3, -3);
        ctx.lineTo(8, 0);
        ctx.lineTo(3, 3);
        ctx.lineTo(0, 8);
        ctx.lineTo(-3, 3);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-3, -3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'ammo': {
        if (obs.consumed) return;
        const cx = sx + obs.w * 0.5;
        const cy = syBottom - obs.h * 0.5 + Math.sin(simTime * 5.2 + obs.x * 0.05) * 5;
        const pulse = 1 + beatPulse * 0.12;

        ctx.save();
        ctx.translate(cx, cy);

        const grads = this.getStaticGradients(ctx);

        // Soft electric-cyan Ki halo (reuses cached radial gradient via scale)
        ctx.save();
        ctx.scale(pulse, pulse);
        ctx.fillStyle = grads.ammoGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Rotating 3-arc energy containment ring (batched into 1 stroke)
        ctx.save();
        ctx.rotate(-simTime * 4.2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a0 = (i * Math.PI * 2) / 3;
          ctx.moveTo(Math.cos(a0) * 17.5, Math.sin(a0) * 17.5);
          ctx.arc(0, 0, 17.5, a0, a0 + 1.25);
        }
        ctx.stroke();
        ctx.restore();

        // High-contrast dark rim
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#050915';
        ctx.fill();

        // Glowing Ki energy bullet sphere
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fillStyle = grads.ammoSphere;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#e0f2fe';
        ctx.stroke();

        // Sleek stylized bullet chevron silhouette pointing right (+1 Ki)
        ctx.fillStyle = '#06152e';
        ctx.beginPath();
        ctx.moveTo(-5, -4);
        ctx.lineTo(1.5, -4);
        ctx.lineTo(6.5, 0);
        ctx.lineTo(1.5, 4);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3.5, -1.6, 5, 1.4);

        ctx.restore();
        break;
      }
      case 'energy': {
        if (obs.consumed) return;
        const cx = sx + obs.w * 0.5;
        const cy = syBottom - obs.h * 0.5 + Math.sin(simTime * 5.8 + obs.x * 0.04) * 5.5;
        const pulse = 1 + beatPulse * 0.14;

        ctx.save();
        ctx.translate(cx, cy);

        const grads = this.getStaticGradients(ctx);

        // Radiant emerald-gold invincibility energy halo (reuses cached radial gradient via scale)
        ctx.save();
        ctx.scale(pulse, pulse);
        ctx.fillStyle = grads.energyGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Orbiting faceted diamond ring
        ctx.save();
        ctx.rotate(simTime * 3.4);
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-14, -14, 28, 28);
        ctx.restore();

        // Crisp dark-bordered emerald-gold hexagon/diamond energy core
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(14, 0);
        ctx.lineTo(0, 17);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fillStyle = '#041410';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11.5, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-11.5, 0);
        ctx.closePath();
        ctx.fillStyle = grads.energyCore;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#fef9c3';
        ctx.stroke();

        // Crisp pixel lightning bolt inside core
        ctx.fillStyle = '#041410';
        ctx.beginPath();
        ctx.moveTo(2, -7.5);
        ctx.lineTo(-4.5, 1);
        ctx.lineTo(-0.2, 1);
        ctx.lineTo(-2, 7.5);
        ctx.lineTo(4.5, -1);
        ctx.lineTo(0.2, -1);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        break;
      }
      case 'signpost': {
        const cx = sx + obs.w * 0.5;
        const label =
          obs.hint === 'double_jump'
            ? '2 NGÓN · NHẢY ĐÔI'
            : obs.hint === 'duck'
              ? 'XÒE TAY · LÉP XUỐNG'
              : obs.hint === 'run'
                ? 'NẮM TAY · CHẠY'
                : '1 NGÓN · NHẢY';
        const color =
          obs.hint === 'double_jump'
            ? '#ffb800'
            : obs.hint === 'duck'
              ? '#e85cff'
              : obs.hint === 'run'
                ? '#2ceaa3'
                : '#00f0ff';

        ctx.save();
        // Slender holographic stem
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, -92);
        ctx.stroke();

        // Crisp diegetic placard
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(8, 14, 30, 0.92)';
        const boxW = 148;
        const boxH = 28;
        ctx.fillRect(cx - boxW * 0.5, -120, boxW, boxH);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - boxW * 0.5, -120, boxW, boxH);

        ctx.fillStyle = color;
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, -106);
        ctx.restore();
        break;
      }
    }
  }

  private drawFinishGate(
    ctx: CanvasRenderingContext2D,
    sx: number,
    biome: BiomePalette,
    time: number
  ): void {
    ctx.save();
    const gateH = 340;
    const grad = ctx.createLinearGradient(sx, -gateH, sx, 0);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.35)');
    grad.addColorStop(1, biome.accentPrimary);
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 18, -gateH, 36, gateH);

    // Checkered victory pillar line
    for (let y = 0; y < gateH; y += 20) {
      ctx.fillStyle = ((y / 20) % 2 === 0 ? '#ffffff' : '#facc15');
      ctx.fillRect(sx - 3, -y - 20, 6, 10);
    }

    ctx.fillStyle = '#facc15';
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ĐÍCH ĐẾN', sx, -gateH - 12 + Math.sin(time * 4) * 4);
    ctx.restore();
  }

  private drawKamehameha(
    ctx: CanvasRenderingContext2D,
    beam: KamehamehaState,
    cameraX: number,
    time: number,
    skin?: CubeSkin
  ): void {
    // Use the exact same shared capsule geometry as physics.ts so visual == hitbox 1:1!
    const beamRgb = skin?.skills?.beamGlowRgba ?? '0, 229, 255';
    const beamBody = skin?.skills?.beamColor ?? '#00d8ff';
    const beamOuter = skin?.skills?.beamOuter ?? '#38bdf8';
    const cap = getKamehamehaCapsule(beam);
    const startX = cap.startX - cameraX;
    const endX = cap.endX - cameraX;
    const centerY = -cap.centerY;
    const originY = -(beam.y >= 0 ? Math.max(beam.y, 38) : beam.y);
    const len = Math.max(cap.halfH, endX - startX);

    // Taper smoothly during fade-out while keeping active solid cylinder flush with cap.halfH & endX
    let fadeScale = 1;
    let alpha = 1;
    if (beam.elapsed > beam.activeDuration) {
      const fadeT = Math.min(
        1,
        (beam.elapsed - beam.activeDuration) / Math.max(0.01, beam.duration - beam.activeDuration)
      );
      fadeScale = Math.max(0.05, (1 - fadeT) * (1 - fadeT));
      alpha = Math.max(0, 1 - fadeT);
    }

    const midHalf = cap.halfH * fadeScale; // EXACT solid cylinder half-height (= 68px active)
    const outerHalf = midHalf * 1.42; // Soft outer glow bloom feather
    const innerHalf = midHalf * 0.56;
    const coreHalf = midHalf * 0.28;
    const pulseWave = beam.elapsed <= beam.activeDuration ? 1 : fadeScale;

    // Exact semicircle centers so EVERY rounded tip terminates cleanly at endX (zero overhang!)
    const midArcX = Math.max(startX, endX - midHalf);
    const outerArcX = Math.max(startX, endX - outerHalf * 0.86);
    const innerArcX = Math.max(startX, endX - innerHalf);
    const coreArcX = Math.max(startX, endX - coreHalf);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Soft outer plasma glow feather (themed per active anime skin!)
    const auraGrad = ctx.createLinearGradient(0, centerY - outerHalf, 0, centerY + outerHalf);
    auraGrad.addColorStop(0, `rgba(${beamRgb}, 0)`);
    auraGrad.addColorStop(0.24, `rgba(${beamRgb}, 0.42)`);
    auraGrad.addColorStop(0.5, `rgba(${beamRgb}, 0.74)`);
    auraGrad.addColorStop(0.76, `rgba(${beamRgb}, 0.42)`);
    auraGrad.addColorStop(1, `rgba(${beamRgb}, 0)`);

    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.moveTo(startX, centerY - outerHalf);
    ctx.lineTo(outerArcX, centerY - outerHalf);
    ctx.arc(outerArcX, centerY, outerHalf, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(startX, centerY + outerHalf);
    ctx.closePath();
    ctx.fill();

    // 2. Solid wavy energy beam body (exact 1:1 hitbox contour ending strictly at endX!)
    ctx.fillStyle = beamBody;
    ctx.beginPath();
    const segs = 22;
    const shaftLen = Math.max(0, midArcX - startX);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = startX + shaftLen * t;
      const wave = Math.sin(t * 20 - time * 56) * 2.8 * pulseWave;
      const y = centerY - midHalf - wave;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.arc(midArcX, centerY, midHalf, -Math.PI * 0.5, Math.PI * 0.5);
    for (let i = segs; i >= 0; i--) {
      const t = i / segs;
      const x = startX + shaftLen * t;
      const wave = Math.cos(t * 20 - time * 56) * 2.8 * pulseWave;
      ctx.lineTo(x, centerY + midHalf + wave);
    }
    ctx.closePath();
    ctx.fill();

    // Crisp luminous rim tracing the exact solid hitbox boundary
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Bright sky-white inner shaft
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(startX, centerY - innerHalf);
    ctx.lineTo(innerArcX, centerY - innerHalf);
    ctx.arc(innerArcX, centerY, innerHalf, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(startX, centerY + innerHalf);
    ctx.closePath();
    ctx.fill();

    // 4. Blinding pure-white energy core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(startX, centerY - coreHalf);
    ctx.lineTo(coreArcX, centerY - coreHalf);
    ctx.arc(coreArcX, centerY, coreHalf, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(startX, centerY + coreHalf);
    ctx.closePath();
    ctx.fill();

    // 5. Fast-streaming horizontal speed lines inside the blast
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 3 * Math.max(0.4, fadeScale);
    for (let i = 0; i < 10; i++) {
      const phase = (time * 13 + i * 0.29) % 1;
      const lx = startX + phase * Math.max(12, shaftLen - 32);
      const lw = 48 + (i % 4) * 24;
      const ly = centerY + ((i - 4.5) / 4.5) * (midHalf * 0.8);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(Math.min(endX - 12, lx + lw), ly);
      ctx.stroke();
    }

    // 6. Twin spiraling Ki helix ribbons
    for (let strand = 0; strand < 2; strand++) {
      ctx.strokeStyle = strand === 0 ? '#ffffff' : beamOuter;
      ctx.lineWidth = 4 * Math.max(0.4, fadeScale);
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const x = startX + Math.max(8, len - midHalf * 0.35) * t;
        const y =
          centerY +
          Math.sin(t * Math.PI * 7.5 - time * 40 + strand * Math.PI) * (midHalf * 0.9);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;

    // 7. Elliptical compression shock-rings racing toward the exact nosecone tip
    for (let r = 0; r < 5; r++) {
      const rp = (time * 5.6 + r / 5) % 1;
      const rx = startX + 20 + rp * Math.max(12, midArcX - startX);
      const ry = midHalf * (0.86 + rp * 0.24);
      ctx.strokeStyle = r % 2 === 0 ? '#ffffff' : beamBody;
      ctx.globalAlpha = alpha * (1 - rp * 0.45) * 0.88;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(rx, centerY, 10 + rp * 7, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;

    // 8. Crackling jagged electric lightning arcs staying tight along beam flanks
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let b = 0; b < 3; b++) {
      const sign = b === 0 ? -1 : b === 1 ? 1 : 0;
      ctx.beginPath();
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = startX + shaftLen * t;
        const jitter =
          Math.sin(i * 19.7 + Math.floor(time * 32) * 7.3 + b * 5.1) * 10 * fadeScale;
        const by = centerY + sign * (midHalf * 0.94) + jitter;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }

    // 9. Blazing origin charge sphere & starburst right in front of character
    const orbR = 68 * fadeScale;
    const orbGrad = ctx.createRadialGradient(startX, originY, 6, startX, originY, orbR * 1.35);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.38, beamBody);
    orbGrad.addColorStop(0.68, `rgba(${beamRgb}, 0.85)`);
    orbGrad.addColorStop(1, `rgba(${beamRgb}, 0)`);
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(startX, originY, orbR * 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(startX, originY);
    ctx.rotate(time * 9.5);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -5 * fadeScale);
      ctx.lineTo(orbR * 1.05, 0);
      ctx.lineTo(0, 5 * fadeScale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 10. Crisp nosecone glow centered strictly inside the rounded tip (midArcX)
    const tipGrad = ctx.createRadialGradient(midArcX + midHalf * 0.35, centerY, 6, midArcX + midHalf * 0.25, centerY, midHalf * 1.15);
    tipGrad.addColorStop(0, '#ffffff');
    tipGrad.addColorStop(0.55, `rgba(${beamRgb}, 0.68)`);
    tipGrad.addColorStop(1, `rgba(${beamRgb}, 0)`);
    ctx.fillStyle = tipGrad;
    ctx.beginPath();
    ctx.arc(midArcX + midHalf * 0.25, centerY, midHalf * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Ground-scraping plasma rail glow clamped strictly to [startX, endX]
    if (beam.y < 140) {
      const groundAlpha = alpha * (1 - Math.max(0, beam.y) / 140) * 0.78;
      ctx.fillStyle = `rgba(${beamRgb}, ${groundAlpha.toFixed(3)})`;
      ctx.fillRect(startX, -4, len, 10);
      ctx.fillStyle = `rgba(255, 255, 255, ${(groundAlpha * 0.85).toFixed(3)})`;
      ctx.fillRect(startX, -2, len, 3.5);
    }

    ctx.restore();
  }

  /** Renders tumbling jagged rock chunks & ground slabs kicked up by Hollow Purple. */
  private drawRockDebris(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    viewLeft: number,
    viewRight: number
  ): void {
    for (let ri = 0; ri < this.rocks.length; ri++) {
      const r = this.rocks[ri];
      if (!r.active) continue;
      const bound = (r.rx > r.ry ? r.rx : r.ry) * 1.2;
      if (r.x + bound < viewLeft || r.x - bound > viewRight) continue;
      const lifeRatio = r.life / r.maxLife;
      const alpha = lifeRatio < 0.25 ? lifeRatio / 0.25 : 1;
      const shape = ROCK_SHAPES[r.variant % ROCK_SHAPES.length];
      const len = shape.length;
      const cx = r.x - cameraX;
      const cy = -r.y;
      const cos = Math.cos(r.rotation);
      const sin = Math.sin(r.rotation);

      for (let i = 0; i < len; i++) {
        const lx = shape[i][0] * r.rx;
        const ly = shape[i][1] * r.ry;
        ROCK_VX[i] = cx + lx * cos - ly * sin;
        ROCK_VY[i] = cy + lx * sin + ly * cos;
      }

      // Main jagged obsidian/stone body + crisp dark outline (single path!)
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(ROCK_VX[0], ROCK_VY[0]);
      for (let i = 1; i < len; i++) {
        ctx.lineTo(ROCK_VX[i], ROCK_VY[i]);
      }
      ctx.closePath();
      ctx.fillStyle = r.fill;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#050814';
      ctx.stroke();

      // Upper specular rock facet (gives crisp geometric volume)
      ctx.beginPath();
      ctx.moveTo(ROCK_VX[0], ROCK_VY[0]);
      ctx.lineTo(ROCK_VX[1], ROCK_VY[1]);
      ctx.lineTo(ROCK_VX[2], ROCK_VY[2]);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fillStyle = r.highlight;
      ctx.globalAlpha = alpha * 0.68;
      ctx.fill();

      // Glowing purple-scorched rim edge (skip on tiny pebbles for speed)
      if (r.rx >= 6) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = r.rim;
        ctx.beginPath();
        ctx.moveTo(ROCK_VX[1], ROCK_VY[1]);
        ctx.lineTo(ROCK_VX[2], ROCK_VY[2]);
        ctx.lineTo(ROCK_VX[3], ROCK_VY[3]);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Renders a Tulen Satoru Gojo (Liên Quân × JJK) inspired EXPANDING TRIANGULAR / WEDGE
   * cosmic-purple energy wall matching the exact growing trajectory of Hollow Purple:
   * narrow at the launch apex and towering >4x wider at the 60m far end. Luminance blooms
   * smoothly along the diagonal centerline and peaks near the horizontal middle of the path,
   * while cleanly breaking floor layers over pits so chasms stay unmistakably readable.
   */
  private drawHollowPurpleTrench(
    ctx: CanvasRenderingContext2D,
    viewLeft: number,
    viewRight: number,
    cameraX: number,
    obstacles: Obstacle[],
    hp: HollowPurpleState | null,
    playerCenterX: number,
    time: number,
    beatPulse: number
  ): void {
    const breath = 0.93 + Math.sin(time * 2.9) * 0.05 + beatPulse * 0.08;
    ctx.save();

    for (const path of this.purplePaths) {
      const startW = Math.max(viewLeft, path.startX);
      const endW = Math.min(viewRight, path.endX);
      if (endW <= startW) continue;

      const freshHeat = path.active ? 1 : Math.max(0, 1 - path.coolAge / 1.6);
      const corridorEnd = path.active ? Math.max(path.expectedEndX, path.endX) : path.endX;
      const corridorSpan = Math.max(240, corridorEnd - path.startX);

      // Linear expanding triangle envelope: narrow apex at startX -> giant towering wall at corridorEnd
      const uAt = (wx: number): number =>
        Math.max(0, Math.min(1, (wx - path.startX) / corridorSpan));
      const topAt = (wx: number): number => {
        const u = uAt(wx);
        const base = path.startTopY + (path.endTopY - path.startTopY) * u;
        return base + (freshHeat * 14 + beatPulse * 7) * (0.35 + 0.65 * u);
      };
      const coreAt = (wx: number): number => {
        const u = uAt(wx);
        return path.startCoreY + (path.endCoreY - path.startCoreY) * u;
      };

      const x0 = startW - cameraX;
      const x1 = endW - cameraX;
      const fullW = x1 - x0;
      const h0 = topAt(startW);
      const h1 = topAt(endW);
      const maxVisH = Math.max(h0, h1);

      const corridorStartScreen = path.startX - cameraX;
      const corridorEndScreen = corridorEnd - cameraX;
      const corridorMidX = path.startX + corridorSpan * 0.5;
      const corridorMidScreen = corridorMidX - cameraX;
      const midCoreScreenY = -coreAt(corridorMidX);

      const startCoreScreen = -path.startCoreY;
      const endCoreScreen = -path.endCoreY;
      const startTopFull = path.startTopY + freshHeat * 5;
      const endTopFull = path.endTopY + freshHeat * 14;
      const axisAngle = Math.atan2(endCoreScreen - startCoreScreen, corridorSpan);

      // Helper to trace a radiating diagonal wedge band fanning cleanly from apex to wide far end
      const fillFanWedge = (
        loFrac: number,
        hiFrac: number,
        fillStyle: string | CanvasGradient
      ): void => {
        const syLo = startCoreScreen - startTopFull * loFrac;
        const syHi = startCoreScreen - startTopFull * hiFrac;
        const eyLo = endCoreScreen - endTopFull * loFrac;
        const eyHi = endCoreScreen - endTopFull * hiFrac;
        ctx.fillStyle = fillStyle;
        ctx.beginPath();
        ctx.moveTo(corridorStartScreen, syLo);
        ctx.lineTo(corridorEndScreen, eyLo);
        ctx.lineTo(corridorEndScreen, eyHi);
        ctx.lineTo(corridorStartScreen, syHi);
        ctx.closePath();
        ctx.fill();
      };

      // ── A. EXPANDING TRIANGULAR TULEN GOJO PURPLE WALL (behind obstacles & player) ──
      // Slanted atmospheric ultraviolet bloom strictly perpendicular to the diagonal hypotenuse
      const segDx = x1 - x0;
      const segDy = -(h1 - h0);
      const segLen = Math.hypot(segDx, segDy);
      if (segLen > 1) {
        const slopeAng = Math.atan2(segDy, segDx);
        const halo0 = 36 + uAt(startW) * 66;
        const halo1 = 36 + uAt(endW) * 66;
        const maxHalo = Math.max(halo0, halo1);
        ctx.save();
        ctx.translate(x0, -h0);
        ctx.rotate(slopeAng);
        const topHalo = ctx.createLinearGradient(0, -maxHalo, 0, 2);
        topHalo.addColorStop(0, 'rgba(46, 16, 101, 0)');
        topHalo.addColorStop(0.55, `rgba(109, 40, 217, ${(0.24 * breath).toFixed(3)})`);
        topHalo.addColorStop(0.86, `rgba(168, 85, 247, ${(0.46 * breath).toFixed(3)})`);
        topHalo.addColorStop(1, `rgba(217, 70, 239, ${(0.64 * breath).toFixed(3)})`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = topHalo;
        ctx.beginPath();
        ctx.moveTo(0, -halo0);
        ctx.lineTo(segLen, -halo1);
        ctx.lineTo(segLen, 2);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Clip all interior purple wall layers cleanly inside the expanding triangular polygon!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, 2);
      ctx.lineTo(x0, -h0);
      ctx.lineTo(x1, -h1);
      ctx.lineTo(x1, 2);
      ctx.closePath();
      ctx.clip();

      // 1) Deep velvety cosmic-indigo void outer envelope filling the entire triangle
      const baseGrad = ctx.createLinearGradient(0, -maxVisH, 0, 2);
      baseGrad.addColorStop(0, `rgba(34, 6, 74, ${Math.min(0.92, (0.78 + freshHeat * 0.1) * breath).toFixed(3)})`);
      baseGrad.addColorStop(0.55, `rgba(76, 20, 130, ${Math.min(0.93, (0.82 + freshHeat * 0.1) * breath).toFixed(3)})`);
      baseGrad.addColorStop(1, `rgba(107, 33, 168, ${Math.min(0.95, (0.88 + freshHeat * 0.08) * breath).toFixed(3)})`);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(x0, -maxVisH, fullW, maxVisH + 2);

      // 2) Smoothly radiating layered purple cone bands widening from narrow launch apex -> wide 60m end
      fillFanWedge(-0.46, 0.46, `rgba(107, 33, 168, ${(0.48 * breath).toFixed(3)})`);
      fillFanWedge(-0.32, 0.32, `rgba(147, 51, 234, ${(0.5 * breath).toFixed(3)})`);
      fillFanWedge(-0.2, 0.2, `rgba(192, 38, 211, ${(0.5 * breath).toFixed(3)})`);

      // 3) Horizontal edge vignetting — deeper dark-void purple near apex & far tail so center pops cleanly
      const edgeVig = ctx.createLinearGradient(corridorStartScreen, 0, corridorEndScreen, 0);
      edgeVig.addColorStop(0, 'rgba(18, 3, 42, 0.48)');
      edgeVig.addColorStop(0.15, 'rgba(30, 5, 66, 0.2)');
      edgeVig.addColorStop(0.5, 'rgba(30, 5, 66, 0)');
      edgeVig.addColorStop(0.85, 'rgba(30, 5, 66, 0.22)');
      edgeVig.addColorStop(1, 'rgba(18, 3, 42, 0.52)');
      ctx.fillStyle = edgeVig;
      ctx.fillRect(x0, -maxVisH, fullW, maxVisH + 2);

      // 4) Additive Tulen Gojo luminance bloom: gets brighter BOTH toward the center axis AND toward corridor midX!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Tapered glowing core cones fanning right along the sphere's diagonal center flight line!
      fillFanWedge(-0.18, 0.18, `rgba(192, 132, 252, ${((0.14 + freshHeat * 0.08) * breath).toFixed(3)})`);
      fillFanWedge(-0.1, 0.1, `rgba(240, 171, 252, ${((0.22 + freshHeat * 0.12) * breath).toFixed(3)})`);
      fillFanWedge(-0.04, 0.04, `rgba(250, 232, 255, ${((0.28 + freshHeat * 0.14) * breath).toFixed(3)})`);

      // Tilted elliptical radiance pool centered dead in the heart of the diagonal corridor!
      const rx = corridorSpan * 0.44;
      const ry = topAt(corridorMidX) * 0.44;
      ctx.save();
      ctx.translate(corridorMidScreen, midCoreScreenY);
      ctx.rotate(axisAngle);
      ctx.scale(1, ry / Math.max(1, rx));
      const heartGrad = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
      heartGrad.addColorStop(0, `rgba(250, 232, 255, ${((0.24 + freshHeat * 0.12) * breath).toFixed(3)})`);
      heartGrad.addColorStop(0.42, `rgba(232, 121, 249, ${((0.18 + freshHeat * 0.1) * breath).toFixed(3)})`);
      heartGrad.addColorStop(0.78, `rgba(147, 51, 234, ${(0.07 * breath).toFixed(3)})`);
      heartGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = heartGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Active flying orb illuminates the growing triangle immediately behind it
      if (path.active && hp && hp.phase === 'beam') {
        const sp = getHollowPurpleSphere(hp);
        const orbX = sp.cx - cameraX;
        const orbY = -sp.cy;
        const flyGrad = ctx.createRadialGradient(orbX, orbY, sp.radius * 0.2, orbX, orbY, sp.radius * 1.9);
        flyGrad.addColorStop(0, 'rgba(250, 245, 255, 0.46)');
        flyGrad.addColorStop(0.45, 'rgba(232, 121, 249, 0.28)');
        flyGrad.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = flyGrad;
        ctx.beginPath();
        ctx.arc(orbX, orbY, sp.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5) Sleek vertical fluted energy curtain columns (growing taller along the triangle & brighter near center)
      const ribStep = 128;
      const firstRib = Math.floor(startW / ribStep) - 1;
      const lastRib = Math.ceil(endW / ribStep) + 1;
      for (let i = firstRib; i <= lastRib; i++) {
        const ai = Math.abs(i);
        const wx = i * ribStep;
        const u = uAt(wx);
        const localH = topAt(wx);
        const centerWeight = 0.45 + 0.55 * Math.sin(u * Math.PI);
        const rxScreen = wx - cameraX;
        const pulse = 0.72 + Math.sin(time * 2.5 + i * 1.37) * 0.28;
        const colAlpha = (ai % 2 === 0 ? 0.11 : 0.055) * pulse * centerWeight * breath;
        ctx.fillStyle =
          ai % 5 === 0
            ? `rgba(245, 208, 254, ${colAlpha.toFixed(3)})`
            : `rgba(192, 132, 252, ${colAlpha.toFixed(3)})`;
        ctx.fillRect(rxScreen, -localH - 8, ribStep * 0.36, localH + 10);

        ctx.fillStyle = `rgba(250, 232, 255, ${(0.075 * pulse * centerWeight * breath).toFixed(3)})`;
        ctx.fillRect(rxScreen, -localH - 8, 1.6, localH + 10);
      }

      // 6) Radiating Limitless cone threads: Blue (Thương) upper ray, Red (Hách) lower ray, pearlescent center ray
      const rayFracs = [0.36, 0.19, 0, -0.19, -0.34];
      ctx.lineCap = 'round';
      for (let s = 0; s < rayFracs.length; s++) {
        const rf = rayFracs[s];
        const wobble = Math.sin(time * 2.4 + s * 1.9) * 3;
        const yA = startCoreScreen - startTopFull * rf + wobble * 0.35;
        const yB = endCoreScreen - endTopFull * rf + wobble;
        ctx.beginPath();
        ctx.moveTo(corridorStartScreen, yA);
        ctx.lineTo(corridorEndScreen, yB);
        if (s === 2) {
          ctx.strokeStyle = `rgba(255, 245, 255, ${((0.36 + freshHeat * 0.22) * breath).toFixed(3)})`;
          ctx.lineWidth = 2.6;
        } else if (s === 0) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.18 * breath).toFixed(3)})`;
          ctx.lineWidth = 2.0;
        } else if (s === 4) {
          ctx.strokeStyle = `rgba(251, 113, 133, ${(0.18 * breath).toFixed(3)})`;
          ctx.lineWidth = 2.0;
        } else {
          ctx.strokeStyle = `rgba(216, 180, 254, ${((0.16 + freshHeat * 0.08) * breath).toFixed(3)})`;
          ctx.lineWidth = 2.0;
        }
        ctx.stroke();
      }

      // 7) Tulen-style crackling violet-white lightning filaments angled along the diagonal center axis
      const arcStep = 260;
      const firstArc = Math.floor(startW / arcStep);
      const lastArc = Math.ceil(endW / arcStep);
      const tick = Math.floor(time * 9);
      for (let i = firstArc; i <= lastArc; i++) {
        const wx0 = i * arcStep + 35;
        const u = uAt(wx0);
        const cw = Math.sin(u * Math.PI);
        if (cw < 0.08) continue;
        const flicker = Math.abs(Math.sin(i * 17.3 + tick * 2.13));
        if (flicker < 0.36) continue;
        const arcLen = (54 + (Math.abs(i) % 3) * 30) * (0.65 + u * 0.55);
        const spreadFrac = Math.sin(i * 9.7 + tick * 0.7) * 0.2;
        const aiArc = Math.abs(i);
        const isBrightArc = aiArc % 4 === 0;
        ctx.strokeStyle = isBrightArc ? '#fffaff' : '#f0abfc';
        ctx.globalAlpha = (isBrightArc ? 0.38 : 0.34) * cw * flicker;
        ctx.lineWidth = (isBrightArc ? 1.7 : 1.3) * (0.75 + u * 0.45);
        ctx.beginPath();
        for (let step = 0; step <= 4; step++) {
          const swx = wx0 + (arcLen * step) / 4;
          const localTop = topAt(swx);
          const jitter = step === 0 ? 0 : Math.sin(step * 11.4 + i * 5.2 + tick * 3.1) * (6 + u * 12);
          const sy = -coreAt(swx) + spreadFrac * localTop + jitter;
          if (step === 0) ctx.moveTo(swx - cameraX, sy);
          else ctx.lineTo(swx - cameraX, sy);
        }
        ctx.stroke();
      }

      // 8) Delicate 4-point anime starlight glints suspended inside the expanding triangle height
      const glintStep = 170;
      const firstGlint = Math.floor(startW / glintStep);
      const lastGlint = Math.ceil(endW / glintStep);
      for (let i = firstGlint; i <= lastGlint; i++) {
        const ai = Math.abs(i);
        const h1 = Math.abs(Math.sin(i * 31.71) * 14921.3) % 1;
        const h2 = Math.abs(Math.sin(i * 63.19) * 28173.7) % 1;
        const wx = i * glintStep + h1 * 56;
        if (wx < startW + 6 || wx > endW - 6) continue;
        const u = uAt(wx);
        const localH = topAt(wx);
        if (localH < 36) continue;
        const cw = 0.4 + 0.6 * Math.sin(u * Math.PI);
        const driftX = ((time * (14 + h2 * 18) + h1 * 120) % 48) - 24;
        const gx = wx + driftX - cameraX;
        const gy = -(14 + h2 * (localH - 28));
        const twinkle = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(time * (2.6 + h1 * 3.2) + i * 2.7), 2);
        const sz = (2.8 + (ai % 3) * 1.9) * (0.65 + u * 0.45 + cw * 0.25);
        const mod6 = ai % 6;
        if (mod6 === 0) {
          ctx.fillStyle = '#bae6fd';
          ctx.globalAlpha = 0.56 * twinkle * cw;
        } else if (mod6 === 3) {
          ctx.fillStyle = '#fecdd3';
          ctx.globalAlpha = 0.52 * twinkle * cw;
        } else {
          ctx.fillStyle = '#fff8ff';
          ctx.globalAlpha = 0.7 * twinkle * cw;
        }
        ctx.beginPath();
        ctx.moveTo(gx, gy - sz);
        ctx.lineTo(gx + sz * 0.24, gy - sz * 0.24);
        ctx.lineTo(gx + sz, gy);
        ctx.lineTo(gx + sz * 0.24, gy + sz * 0.24);
        ctx.lineTo(gx, gy + sz);
        ctx.lineTo(gx - sz * 0.24, gy + sz * 0.24);
        ctx.lineTo(gx - sz, gy);
        ctx.lineTo(gx - sz * 0.24, gy - sz * 0.24);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore(); // end 'lighter' blend
      ctx.restore(); // end triangular polygon clip

      // Crisp luminous DIAGONAL top neon cornice rail along the expanding hypotenuse (x0, -h0) -> (x1, -h1)
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x0, -h0);
      ctx.lineTo(x1, -h1);
      ctx.strokeStyle = `rgba(217, 70, 239, ${Math.min(1, 0.36 * breath).toFixed(3)})`;
      ctx.lineWidth = 22;
      ctx.stroke();
      ctx.strokeStyle = `rgba(240, 171, 252, ${Math.min(1, 0.72 * breath).toFixed(3)})`;
      ctx.lineWidth = 8.5;
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 250, 255, ${(0.82 + freshHeat * 0.16).toFixed(3)})`;
      ctx.lineWidth = 1.7;
      ctx.stroke();
      ctx.restore();

      // Compact glowing launch apex marker at startX (matching the narrow start height)
      if (path.startX >= viewLeft - 52 && path.startX <= viewRight + 52) {
        const edgeX = path.startX - cameraX;
        const apexH = topAt(path.startX);
        const leftGlow = ctx.createLinearGradient(edgeX - 30, 0, edgeX + 26, 0);
        leftGlow.addColorStop(0, 'rgba(126, 34, 206, 0)');
        leftGlow.addColorStop(0.54, `rgba(232, 121, 249, ${(0.82 * breath).toFixed(3)})`);
        leftGlow.addColorStop(1, 'rgba(147, 51, 234, 0)');
        ctx.fillStyle = leftGlow;
        ctx.fillRect(edgeX - 30, -apexH - 6, 56, apexH + 8);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.fillRect(edgeX - 3.2, -apexH, 1.8, apexH);
        ctx.fillStyle = 'rgba(255, 250, 255, 0.9)';
        ctx.fillRect(edgeX - 1.3, -apexH - 2, 2.6, apexH + 3);
      }

      // Towering luminous rift-pillar at the wide 60m far end of the triangle once flight completes
      if (!path.active && path.endX >= viewLeft - 64 && path.endX <= viewRight + 64) {
        const edgeX = path.endX - cameraX;
        const endH = topAt(path.endX);
        const rightGlow = ctx.createLinearGradient(edgeX - 36, 0, edgeX + 48, 0);
        rightGlow.addColorStop(0, 'rgba(147, 51, 234, 0)');
        rightGlow.addColorStop(0.42, `rgba(232, 121, 249, ${(0.82 * breath).toFixed(3)})`);
        rightGlow.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = rightGlow;
        ctx.fillRect(edgeX - 36, -endH - 10, 84, endH + 12);
        ctx.fillStyle = 'rgba(251, 113, 133, 0.56)';
        ctx.fillRect(edgeX + 2.0, -endH, 2.0, endH);
        ctx.fillStyle = 'rgba(255, 250, 255, 0.9)';
        ctx.fillRect(edgeX - 1.5, -endH - 2, 3.0, endH + 3);
      }

      // ── B. GROUND-SEGMENTED LIGHTING, CRACKS & RAIL (reuses scratch arrays + cached gradients!) ──
      const grads = this.getStaticGradients(ctx);
      const pits = this.trenchPits;
      const segs = this.trenchSegs;
      pits.length = 0;
      segs.length = 0;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (o.kind === 'pit' && !o.bridged && o.x + o.w >= startW && o.x <= endW) {
          pits.push(o);
        }
      }
      if (pits.length > 1) {
        pits.sort((a, b) => a.x - b.x);
      }

      let cur = startW;
      for (let i = 0; i < pits.length; i++) {
        const pit = pits[i];
        if (pit.x > cur) segs.push({ start: cur, end: pit.x });
        cur = Math.max(cur, pit.x + pit.w);
      }
      if (cur < endW) segs.push({ start: cur, end: endW });

      // Darken pit gap thresholds right at y=0 so players spot chasms immediately against the luminous wall
      if (pits.length > 0) {
        ctx.fillStyle = grads.pitWarning;
        for (let i = 0; i < pits.length; i++) {
          const pit = pits[i];
          const px = Math.max(startW, pit.x) - cameraX;
          const pw = Math.min(endW, pit.x + pit.w) - Math.max(startW, pit.x);
          if (pw <= 0) continue;
          ctx.fillRect(px, -40, pw, 42);
        }
      }

      const orbWorldX = path.active && hp && hp.phase === 'beam' ? hp.orbX : -999999;

      for (let si = 0; si < segs.length; si++) {
        const seg = segs[si];
        const sx = seg.start - cameraX;
        const sw = seg.end - seg.start;
        const u0 = uAt(seg.start);
        const u1 = uAt(seg.end);
        const segMidU = (u0 + u1) * 0.5;

        // 1. Expanding downward violet glow tinting the underground floor grid (deeper as the sphere grows!)
        const downDepth0 = 62 + u0 * 88;
        const downDepth1 = 62 + u1 * 88;
        const maxDown = Math.max(downDepth0, downDepth1);
        const downGlow = ctx.createLinearGradient(0, 0, 0, maxDown);
        downGlow.addColorStop(0, `rgba(192, 38, 211, ${((0.56 + segMidU * 0.18 + freshHeat * 0.16) * breath).toFixed(3)})`);
        downGlow.addColorStop(0.4, `rgba(126, 34, 206, ${((0.32 + segMidU * 0.12 + freshHeat * 0.12) * breath).toFixed(3)})`);
        downGlow.addColorStop(1, 'rgba(30, 5, 56, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = downGlow;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + sw, 0);
        ctx.lineTo(sx + sw, downDepth1);
        ctx.lineTo(sx, downDepth0);
        ctx.closePath();
        ctx.fill();

        // 2. Spaced purple ground-lamp light pools (reuses cached unitPurpleLamp gradient via scale!)
        const lampStep = 204;
        const firstLamp = Math.floor(seg.start / lampStep);
        const lastLamp = Math.ceil(seg.end / lampStep);
        ctx.fillStyle = grads.unitPurpleLamp;
        for (let i = firstLamp; i <= lastLamp; i++) {
          const wx = i * lampStep + 40;
          if (wx < seg.start + 12 || wx > seg.end - 12) continue;
          const u = uAt(wx);
          const cw = 0.65 + 0.35 * Math.sin(u * Math.PI);
          const lx = wx - cameraX;
          const flicker = 0.82 + Math.sin(time * 4.0 + i * 2.17) * 0.18;
          const poolR = 44 + u * 54 + (Math.abs(i) % 2) * 14;
          const rx = poolR * 1.15;
          const ry = Math.min(topAt(wx) * 0.85, poolR * 0.88);
          if (ry <= 2) continue;
          ctx.save();
          ctx.globalAlpha = Math.min(1, flicker * cw * breath);
          ctx.translate(lx, -6);
          ctx.scale(rx, ry);
          ctx.beginPath();
          ctx.arc(0, 0, 1, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 3. Expanding charred excavation groove (shallower near launch -> deeper crater groove far out!)
        ctx.globalAlpha = 1;
        const groove0 = 9 + u0 * 11;
        const groove1 = 9 + u1 * 11;
        ctx.fillStyle = 'rgba(13, 4, 28, 0.84)';
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + sw, 0);
        ctx.lineTo(sx + sw, groove1);
        ctx.lineTo(sx, groove0);
        ctx.closePath();
        ctx.fill();

        // 4. Persistent upturned jagged slabs (batched into 1 fill + 1 stroke!) & pulsing purple fissure cracks
        const slabStep = 54;
        const firstSlab = Math.floor(seg.start / slabStep);
        const lastSlab = Math.ceil(seg.end / slabStep);
        ctx.fillStyle = '#1b1232';
        ctx.strokeStyle = freshHeat > 0.3 ? '#fae8ff' : '#e879f9';
        ctx.lineWidth = 1.2 + segMidU * 0.5;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        for (let i = firstSlab; i <= lastSlab; i++) {
          const wx = i * slabStep;
          if (wx < seg.start + 6 || wx > seg.end - 18) continue;
          const u = uAt(wx);
          const scaleFactor = 0.55 + u * 0.72;
          const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
          const hash2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1;
          const lx = wx - cameraX;
          const slabW = (11 + hash * 14) * (0.7 + u * 0.45);
          const slabH = (3.5 + hash2 * 7.5) * scaleFactor;
          ctx.moveTo(lx, 2);
          ctx.lineTo(lx + slabW * 0.35, -slabH);
          ctx.lineTo(lx + slabW * 0.82, -slabH * 0.55);
          ctx.lineTo(lx + slabW, 2);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();

        for (let i = firstSlab; i <= lastSlab; i++) {
          const wx = i * slabStep;
          if (wx < seg.start + 6 || wx > seg.end - 18) continue;
          const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
          if (hash <= 0.25) continue;
          const u = uAt(wx);
          const scaleFactor = 0.55 + u * 0.72;
          const hash2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1;
          const lx = wx - cameraX;
          const slabW = (11 + hash * 14) * (0.7 + u * 0.45);
          const depth = (14 + hash2 * 44) * scaleFactor;
          const distFromOrb = Math.abs(wx - orbWorldX);
          const orbHot = distFromOrb < 520 ? 1 - distFromOrb / 520 : 0;
          const cw = 0.72 + 0.28 * Math.sin(u * Math.PI);
          const pulse = (0.58 + Math.sin(time * 3.8 + i * 1.3) * 0.15 + beatPulse * 0.14) * cw;
          const intensity = Math.min(1, Math.max(pulse, freshHeat * 0.88, orbHot));
          ctx.strokeStyle = orbHot > 0.5 || freshHeat > 0.65 || cw > 0.94 ? '#fae8ff' : '#e879f9';
          ctx.globalAlpha = intensity * 0.94;
          ctx.lineWidth = orbHot > 0.5 ? 2.8 : 1.4 + u * 0.9;
          ctx.beginPath();
          ctx.moveTo(lx + slabW * 0.4, 2);
          ctx.lineTo(lx + slabW * 0.4 + (hash - 0.5) * 26 * scaleFactor, depth * 0.52);
          ctx.lineTo(lx + slabW * 0.4 + (hash2 - 0.5) * 38 * scaleFactor, depth);
          ctx.stroke();
        }

        // 5. Tapered neon-purple floor rail (thickens subtly as the path expands!)
        ctx.globalAlpha = 1;
        const railGlow = ctx.createLinearGradient(0, -14, 0, 28);
        railGlow.addColorStop(0, 'rgba(232, 121, 249, 0)');
        railGlow.addColorStop(0.32, `rgba(240, 171, 252, ${Math.min(1, 0.92 * breath).toFixed(3)})`);
        railGlow.addColorStop(0.55, `rgba(192, 38, 211, ${Math.min(1, 0.94 * breath).toFixed(3)})`);
        railGlow.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = railGlow;
        ctx.fillRect(sx, -14, sw, 42);

        const railH0 = 3.5 + u0 * 4.2;
        const railH1 = 3.5 + u1 * 4.2;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.moveTo(sx, -1.5);
        ctx.lineTo(sx + sw, -1.5);
        ctx.lineTo(sx + sw, -1.5 + railH1);
        ctx.lineTo(sx, -1.5 + railH0);
        ctx.closePath();
        ctx.fill();

        const filH0 = 1.6 + u0 * 1.8;
        const filH1 = 1.6 + u1 * 1.8;
        ctx.fillStyle = '#fffaff';
        ctx.globalAlpha = Math.min(1, 0.86 + freshHeat * 0.14 + beatPulse * 0.1);
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + sw, 0);
        ctx.lineTo(sx + sw, filH1);
        ctx.lineTo(sx, filH0);
        ctx.closePath();
        ctx.fill();

        // 6. Floating cursed-energy purple & white motes soaring up inside each x's local triangle height
        const moteStep = 88;
        const firstMote = Math.floor(seg.start / moteStep);
        const lastMote = Math.ceil(seg.end / moteStep);
        for (let i = firstMote; i <= lastMote; i++) {
          const ai = Math.abs(i);
          const seed = Math.abs(Math.sin(i * 45.164) * 21783.31) % 1;
          const rise = (time * (0.2 + seed * 0.2) + seed * 7.3) % 1;
          const wx = i * moteStep + seed * 42 + Math.sin(time * 2.2 + i) * 10;
          if (wx < seg.start + 6 || wx > seg.end - 6) continue;
          const u = uAt(wx);
          const localH = topAt(wx);
          const cw = 0.65 + 0.35 * Math.sin(u * Math.PI);
          const my = -(6 + rise * Math.max(24, localH * 0.88));
          const ma = Math.sin(rise * Math.PI) * (0.65 + freshHeat * 0.25) * cw;
          const ms = (1.8 + (ai % 3) * 1.1) * (0.72 + u * 0.45);
          ctx.globalAlpha = ma;
          ctx.fillStyle = ai % 4 === 0 ? '#ffffff' : ai % 2 === 0 ? '#f5d0fe' : '#e879f9';
          ctx.beginPath();
          ctx.arc(wx - cameraX, my, ms, 0, Math.PI * 2);
          ctx.fill();
        }

        // 7. Purple bounce-light reflection under the player cube — intensifies softly toward corridor center!
        if (playerCenterX >= seg.start && playerCenterX <= seg.end) {
          const pu = uAt(playerCenterX);
          const pCenter = Math.sin(pu * Math.PI);
          const px = playerCenterX - cameraX;
          const bRad = 68 + pu * 24 + pCenter * 34;
          const bounceGrad = ctx.createRadialGradient(px, 0, 4, px, 0, bRad);
          bounceGrad.addColorStop(0, `rgba(255, 250, 255, ${(0.62 + pCenter * 0.3).toFixed(3)})`);
          bounceGrad.addColorStop(0.45, `rgba(232, 121, 249, ${(0.42 + pCenter * 0.26).toFixed(3)})`);
          bounceGrad.addColorStop(1, 'rgba(126, 34, 206, 0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = bounceGrad;
          ctx.beginPath();
          ctx.ellipse(px, 0, bRad, 16 + pCenter * 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 9. Upturned earth plow wave under the flying sphere — scales bigger as the sphere inflates!
    if (hp && hp.phase === 'beam') {
      const sp = getHollowPurpleSphere(hp);
      const contactX = sp.cx + sp.radius * 0.42;
      if (!this.isOverPit(contactX, obstacles)) {
        const gScale = Math.max(0.38, Math.min(1.28, sp.radius / HOLLOW_PURPLE_HALF_HEIGHT_PX));
        const px = contactX - cameraX;
        const pulse = (1 + Math.sin(time * 48) * 0.12) * gScale;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#140f26';
        ctx.beginPath();
        ctx.moveTo(px - 68 * gScale, 4);
        ctx.lineTo(px - 22 * gScale, -46 * pulse);
        ctx.lineTo(px + 18 * gScale, -32 * pulse);
        ctx.lineTo(px + 54 * gScale, -56 * pulse);
        ctx.lineTo(px + 96 * gScale, -18 * pulse);
        ctx.lineTo(px + 118 * gScale, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 1.8 + gScale * 1.2;
        ctx.stroke();

        // Scorching contact hotspot right where the growing sphere grinds the earth
        const hotGrad = ctx.createRadialGradient(sp.cx - cameraX, 2, 6 * gScale, sp.cx - cameraX, 2, sp.radius * 0.96);
        hotGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        hotGrad.addColorStop(0.32, 'rgba(232, 121, 249, 0.78)');
        hotGrad.addColorStop(0.7, 'rgba(126, 34, 206, 0.35)');
        hotGrad.addColorStop(1, 'rgba(59, 7, 100, 0)');
        ctx.fillStyle = hotGrad;
        ctx.beginPath();
        ctx.ellipse(sp.cx - cameraX, 2, sp.radius * 0.96, 16 + gScale * 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Renders Gojo Satoru's Hollow Purple (Hư Thức: Tử · 虚式「茈」):
   * Phase 1 ('charge'): Electric Blue (Thương) & Crimson Red (Hách) spiral inward and fuse.
   * Phase 2 ('beam'): A COLOSSAL DETACHED SPINNING IMAGINARY-MASS SPHERE (408px solid, 648px aura)
   *                   hurtling forward across 60m (1440px), ripping a crater trench & vortex wake!
   * Phase 3 ('fade'): High-energy void implosion and expanding shockwave collapse.
   */
  private drawHollowPurple(
    ctx: CanvasRenderingContext2D,
    hp: HollowPurpleState,
    cameraX: number,
    time: number
  ): void {
    const sp = getHollowPurpleSphere(hp);
    const orbScreenX = sp.cx - cameraX;
    const orbScreenY = -sp.cy;
    const launchScreenX = sp.launchX - cameraX;

    ctx.save();

    if (hp.phase === 'charge') {
      const t = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
      const easeIn = t * t;
      const orbitDist = (1 - easeIn) * 94;
      const angle = time * 15 + t * Math.PI * 4;

      // Ground gravity-depression glow directly beneath the converging Blue & Red
      const gGrad = ctx.createRadialGradient(orbScreenX, 0, 6, orbScreenX, 0, 125);
      gGrad.addColorStop(0, `rgba(192, 132, 252, ${(0.25 + t * 0.55).toFixed(3)})`);
      gGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.ellipse(orbScreenX, 0, 125, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Converging dark-violet distortion rings
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.35 + t * 0.65).toFixed(3)})`;
      ctx.lineWidth = 3 + t * 4.5;
      ctx.beginPath();
      ctx.arc(orbScreenX, orbScreenY, (1 - t * 0.42) * 124, 0, Math.PI * 2);
      ctx.stroke();

      // Cursed Technique Lapse: BLUE (Thương · 蒼)
      const blueX = orbScreenX + Math.cos(angle) * orbitDist;
      const blueY = orbScreenY + Math.sin(angle) * orbitDist;
      const orbR = 32 + t * 26;
      const blueGrad = ctx.createRadialGradient(blueX, blueY, 4, blueX, blueY, orbR * 1.9);
      blueGrad.addColorStop(0, '#ffffff');
      blueGrad.addColorStop(0.32, '#38bdf8');
      blueGrad.addColorStop(0.65, 'rgba(2, 132, 199, 0.85)');
      blueGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = blueGrad;
      ctx.beginPath();
      ctx.arc(blueX, blueY, orbR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Cursed Technique Reversal: RED (Hách · 赫)
      const redX = orbScreenX - Math.cos(angle) * orbitDist;
      const redY = orbScreenY - Math.sin(angle) * orbitDist;
      const redGrad = ctx.createRadialGradient(redX, redY, 4, redX, redY, orbR * 1.9);
      redGrad.addColorStop(0, '#ffffff');
      redGrad.addColorStop(0.32, '#ff4d6d');
      redGrad.addColorStop(0.65, 'rgba(225, 29, 72, 0.88)');
      redGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = redGrad;
      ctx.beginPath();
      ctx.arc(redX, redY, orbR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Crackling violet-white fusion arc between Blue & Red
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 2.5 + t * 3.5;
      ctx.beginPath();
      ctx.moveTo(blueX, blueY);
      ctx.lineTo(
        orbScreenX + (Math.random() - 0.5) * 28,
        orbScreenY + (Math.random() - 0.5) * 28
      );
      ctx.lineTo(redX, redY);
      ctx.stroke();

      // Nascent purple singularity flashing & expanding right before launch
      if (t > 0.3) {
        const pt = (t - 0.3) / 0.7;
        const pR = 24 + pt * 84;
        const pGrad = ctx.createRadialGradient(orbScreenX, orbScreenY, 3, orbScreenX, orbScreenY, pR);
        pGrad.addColorStop(0, '#ffffff');
        pGrad.addColorStop(0.35, '#e879f9');
        pGrad.addColorStop(0.7, 'rgba(126, 34, 206, 0.94)');
        pGrad.addColorStop(1, 'rgba(76, 29, 149, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(orbScreenX, orbScreenY, pR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return;
    }

    // Phase 2 ('beam' = flying sphere) & Phase 3 ('fade' = implosion collapse)
    const beamElapsed = hp.elapsed - hp.chargeDuration;
    let fadeScale = 1;
    let alpha = 1;
    let implosionRingT = 0;
    if (hp.phase === 'fade') {
      const fadeT = Math.min(
        1,
        (hp.elapsed - hp.activeEnd) / Math.max(0.01, hp.duration - hp.activeEnd)
      );
      // Slight dramatic swell on first 18% of fade, then violent inward void implosion!
      fadeScale = fadeT < 0.18
        ? 1 + Math.sin((fadeT / 0.18) * Math.PI) * 0.12
        : Math.max(0.02, Math.pow(1 - (fadeT - 0.18) / 0.82, 2.2));
      alpha = Math.max(0, 1 - Math.pow(fadeT, 1.35));
      implosionRingT = fadeT;
    }

    // Smooth bell-curve boost (0 at launch/end -> peaks at 1 in the center of the 60m path)
    // Gives the sphere a rich Tulen Gojo Satoru purple luminance swell as it glides through mid-corridor
    const travelT = Math.max(0, Math.min(1, (sp.cx - hp.launchX) / Math.max(1, hp.maxRangePx)));
    const centerBoost = hp.phase === 'beam' ? Math.sin(travelT * Math.PI) : 0;

    const r = sp.radius * fadeScale; // 204px solid radius (408px diameter = 3x Kamehameha!)
    const outerR = r * (1.588 + centerBoost * 0.2); // Gently swells luminous aura through center path
    const wakeLen = Math.max(0, orbScreenX - launchScreenX);

    // 1. Expanding recoil rings left stationary at the launch point (sells detachment from player!)
    if (beamElapsed < 0.52) {
      const lt = beamElapsed / 0.52;
      const lAlpha = (1 - lt) * 0.85;
      ctx.save();
      ctx.globalAlpha = lAlpha;
      const launchStartR = hp.halfHeightPx * HOLLOW_PURPLE_START_SCALE;
      const launchYScreen = -(hp.y >= 0 ? Math.max(hp.y, launchStartR - 14) : hp.y);
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = (1 - lt) * 6 + 1.5;
      ctx.beginPath();
      ctx.ellipse(launchScreenX + 18, launchYScreen, 16 + lt * 34, 38 + lt * 92, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (1 - lt) * 3.5 + 1;
      ctx.beginPath();
      ctx.ellipse(launchScreenX + 44, launchYScreen, 12 + lt * 26, 26 + lt * 68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Conical swirling VACUUM WAKE tapering straight back toward the narrow launch apex!
    const visibleWake = Math.min(wakeLen, r * 3.2);
    if (visibleWake > 16 && hp.phase === 'beam') {
      const wakeTailX = orbScreenX - visibleWake;
      const launchStartR = hp.halfHeightPx * HOLLOW_PURPLE_START_SCALE;
      const launchYScreen = -(hp.y >= 0 ? Math.max(hp.y, launchStartR - 14) : hp.y);
      const tailFrac = Math.max(0, Math.min(1, visibleWake / Math.max(1, wakeLen)));
      const wakeTailY = orbScreenY + (launchYScreen - orbScreenY) * tailFrac;
      const tailHalf = Math.max(10, r * (1 - tailFrac * 0.86));
      ctx.save();
      const wakeGrad = ctx.createLinearGradient(wakeTailX, wakeTailY, orbScreenX, orbScreenY);
      wakeGrad.addColorStop(0, 'rgba(59, 7, 100, 0)');
      wakeGrad.addColorStop(0.5, 'rgba(126, 34, 206, 0.18)');
      wakeGrad.addColorStop(1, 'rgba(217, 70, 239, 0.46)');
      ctx.fillStyle = wakeGrad;
      ctx.beginPath();
      ctx.moveTo(wakeTailX, wakeTailY - tailHalf);
      ctx.lineTo(orbScreenX - r * 0.12, orbScreenY - r * 0.96);
      ctx.lineTo(orbScreenX - r * 0.12, orbScreenY + r * 0.96);
      ctx.lineTo(wakeTailX, wakeTailY + tailHalf);
      ctx.closePath();
      ctx.fill();

      // Delicate counter-spiraling BLUE (Thương) & RED (Hách) + lavender vortex wisps fanning along the cone
      const wispColors = ['#38bdf8', '#ff2e63', '#f0abfc'];
      for (let s = 0; s < 3; s++) {
        ctx.strokeStyle = wispColors[s];
        ctx.lineWidth = s === 2 ? 3.5 : 2.5;
        ctx.globalAlpha = 0.6 * alpha;
        ctx.beginPath();
        const pts = 26;
        for (let i = 0; i <= pts; i++) {
          const u = i / pts; // 0 = narrow tail tip, 1 = wide back of sphere
          const wx = wakeTailX + visibleWake * u;
          const cyLine = wakeTailY + (orbScreenY - wakeTailY) * u;
          const amp = (tailHalf + (r * 0.92 - tailHalf) * u);
          const wy =
            cyLine +
            Math.sin(u * Math.PI * 5 - time * 26 + (s * Math.PI * 2) / 3) * amp;
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }

      // Scattered air-shear pressure rings tapering smaller back toward the launch apex
      for (let k = 1; k <= 4; k++) {
        const ringDist = k * 105 + ((time * 260) % 105);
        if (ringDist > visibleWake) continue;
        const frac = 1 - ringDist / visibleWake;
        const ryLine = wakeTailY + (orbScreenY - wakeTailY) * frac;
        const ringHalf = tailHalf + (r * 0.96 - tailHalf) * frac;
        ctx.strokeStyle = k % 2 === 0 ? '#e879f9' : 'rgba(255,255,255,0.85)';
        ctx.globalAlpha = frac * 0.5 * alpha;
        ctx.lineWidth = 1.6 + frac * 3;
        ctx.beginPath();
        ctx.ellipse(
          orbScreenX - ringDist,
          ryLine,
          10 + frac * 18,
          ringHalf,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      // Fast horizontal wind-rush streaks peeling off top & bottom of the sphere
      ctx.strokeStyle = 'rgba(245, 208, 254, 0.65)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const p = (time * 6.5 + i * 0.17) % 1;
        const sy = orbScreenY + ((i - 3.5) / 3.5) * r * 1.05;
        const sx = orbScreenX - r * 0.2 - p * Math.max(40, visibleWake * 0.85);
        const sl = 48 + (i % 3) * 34;
        ctx.globalAlpha = (1 - p) * 0.55 * alpha;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - sl, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. THE COLOSSAL FLYING HOLLOW PURPLE SPHERE (408px solid, 648px outer lensing aura!)
    ctx.globalAlpha = alpha;

    // 3a. Outer deep-ultraviolet gravitational lensing halo (brightens & blooms purple near path center)
    const auraR = outerR * (1 + centerBoost * 0.08);
    const auraGrad = ctx.createRadialGradient(
      orbScreenX,
      orbScreenY,
      r * 0.42,
      orbScreenX,
      orbScreenY,
      auraR
    );
    auraGrad.addColorStop(0, `rgba(240, 171, 252, ${Math.min(1, 0.9 + centerBoost * 0.1).toFixed(3)})`);
    auraGrad.addColorStop(0.36, `rgba(192, 85, 247, ${(0.68 + centerBoost * 0.18).toFixed(3)})`);
    auraGrad.addColorStop(0.72, `rgba(107, 33, 168, ${(0.32 + centerBoost * 0.14).toFixed(3)})`);
    auraGrad.addColorStop(1, 'rgba(30, 5, 56, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(orbScreenX, orbScreenY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 3b. Turbulent spinning dark-obsidian outer corona flames rippling all 360°
    ctx.save();
    ctx.translate(orbScreenX, orbScreenY);
    ctx.fillStyle = '#1b0436';
    ctx.beginPath();
    const coronaPts = 32;
    for (let i = 0; i <= coronaPts; i++) {
      const a = (i / coronaPts) * Math.PI * 2;
      const spike =
        Math.sin(a * 9 - time * 24) * 14 * fadeScale +
        Math.cos(a * 15 + time * 34) * 8 * fadeScale +
        Math.sin(a * 5 + time * 12) * 6 * fadeScale;
      const rr = r * 1.04 + spike;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // 3c. Volumetric 3D spherical body (off-center radial gradient for true globe mass!)
    const sphereGrad = ctx.createRadialGradient(
      r * 0.16,
      -r * 0.12,
      r * 0.08,
      0,
      0,
      r
    );
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.24, '#fae8ff');
    sphereGrad.addColorStop(0.46, '#e879f9');
    sphereGrad.addColorStop(0.72, '#9333ea');
    sphereGrad.addColorStop(0.9, '#4c1d95');
    sphereGrad.addColorStop(1, '#1e0538');
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 3d. Counter-rotating internal plasma vortex swirls (sells roaring spherical spin!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.clip();

    for (let ring = 0; ring < 3; ring++) {
      const dir = ring % 2 === 0 ? 1 : -1;
      const rot = time * (7.5 + ring * 2.6) * dir + ring * 1.6;
      const rad = r * (0.42 + ring * 0.21);
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle =
        ring === 0
          ? '#ffffff'
          : ring === 1
            ? 'rgba(56, 189, 248, 0.84)'
            : 'rgba(255, 77, 109, 0.84)';
      ctx.lineWidth = 10 * Math.max(0.25, fadeScale);
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * 0.74;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.92, Math.PI * 1.28, Math.PI * 1.82);
      ctx.stroke();
      ctx.restore();
    }

    // Tilted equatorial Blue (Thương) & Red (Hách) unstable fusion orbit rings inside the globe
    for (let o = 0; o < 2; o++) {
      ctx.save();
      ctx.rotate((o === 0 ? 0.42 : -0.46) + Math.sin(time * 5 + o) * 0.12);
      ctx.strokeStyle = o === 0 ? '#38bdf8' : '#ff2e63';
      ctx.lineWidth = 6 * Math.max(0.25, fadeScale);
      ctx.globalAlpha = alpha * 0.78;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end sphere clip

    // 3e. High-contrast dark-violet eclipse halo + blinding white singularity core (iconic JJK look!)
    const coreOffX = r * 0.08 + Math.sin(time * 62) * 3.5;
    const coreOffY = Math.cos(time * 54) * 3.5;
    ctx.strokeStyle = 'rgba(30, 5, 56, 0.75)';
    ctx.lineWidth = 14 * Math.max(0.25, fadeScale);
    ctx.beginPath();
    ctx.arc(coreOffX, coreOffY, r * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    const coreR = r * (0.42 + centerBoost * 0.08);
    const coreGrad = ctx.createRadialGradient(
      coreOffX,
      coreOffY,
      2,
      coreOffX,
      coreOffY,
      coreR
    );
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.54 + centerBoost * 0.08, '#faf5ff');
    coreGrad.addColorStop(0.84, 'rgba(240, 171, 252, 0.94)');
    coreGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(coreOffX, coreOffY, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Spinning anime starburst cross-flares embedded in the orb center (slightly brighter at mid-corridor)
    ctx.save();
    ctx.translate(coreOffX, coreOffY);
    ctx.rotate(-time * 8.4);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * Math.min(1, 0.88 + centerBoost * 0.12);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const flareLen = r * (i % 2 === 0 ? 0.88 + centerBoost * 0.12 : 0.56 + centerBoost * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, -(5.5 + centerBoost * 1.4) * fadeScale);
      ctx.lineTo(flareLen, 0);
      ctx.lineTo(0, (5.5 + centerBoost * 1.4) * fadeScale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3f. Exact 1:1 glowing perimeter ring showing the crisp circular collision rim
    ctx.strokeStyle = `rgba(245, 208, 254, ${Math.min(1, 0.88 + centerBoost * 0.12).toFixed(3)})`;
    ctx.lineWidth = (4.2 + centerBoost * 1.4) * Math.max(0.3, fadeScale);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 3g. Front bow-shock Mach air-compression crescents as the giant ball rams forward!
    if (hp.phase === 'beam') {
      for (let m = 0; m < 2; m++) {
        const mr = r * (1.06 + m * 0.11);
        ctx.strokeStyle = m === 0 ? '#ffffff' : '#f0abfc';
        ctx.globalAlpha = alpha * (m === 0 ? 0.88 : 0.55);
        ctx.lineWidth = m === 0 ? 4.8 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(m * 10, 0, mr, -Math.PI * 0.36, Math.PI * 0.36);
        ctx.stroke();
      }
    }

    // 3h. Crackling black/white/violet JJK cursed-energy lightning arcs orbiting the sphere
    const boltColors = ['#ffffff', '#1e0538', '#f0abfc', '#38bdf8', '#ff4d6d', '#ffffff'];
    for (let b = 0; b < 6; b++) {
      const startAng = time * (b % 2 === 0 ? 6 : -5) + (b * Math.PI * 2) / 6;
      const span = 0.85 + (b % 3) * 0.3;
      ctx.strokeStyle = boltColors[b];
      ctx.lineWidth = b === 1 ? 4.8 : 2.8;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = startAng + u * span;
        const jit = Math.sin(i * 19.3 + Math.floor(time * 30) * 11.7 + b * 7.1) * 26 * fadeScale;
        const br = r * (0.96 + (b % 2) * 0.14) + jit;
        const bx = Math.cos(ang) * br;
        const by = Math.sin(ang) * br;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }

    ctx.restore(); // exit orb local coordinates

    // 4. Grounding lightning bolts arcing violently from the lower sphere into the torn floor!
    if (hp.phase === 'beam' && sp.cy - r < 80) {
      for (let g = 0; g < 3; g++) {
        const gxTop = orbScreenX + (g - 1) * r * 0.58;
        const gyTop = orbScreenY + r * 0.45;
        const gxBot = gxTop + Math.sin(Math.floor(time * 28) * 5.3 + g * 13) * 44;
        ctx.strokeStyle = g === 1 ? '#ffffff' : g === 0 ? '#e879f9' : '#38bdf8';
        ctx.lineWidth = g === 1 ? 3.5 : 2.4;
        ctx.globalAlpha = alpha * 0.88;
        ctx.beginPath();
        ctx.moveTo(gxTop, gyTop);
        ctx.lineTo((gxTop + gxBot) * 0.5 + (Math.random() - 0.5) * 32, gyTop * 0.52);
        ctx.lineTo(gxBot, 2);
        ctx.stroke();
      }
    }

    // 5. Final void-collapse shockwave ring during 'fade' implosion
    if (hp.phase === 'fade') {
      const expandR = sp.radius * (0.7 + implosionRingT * 1.45);
      ctx.strokeStyle = '#f5d0fe';
      ctx.globalAlpha = (1 - implosionRingT) * 0.82;
      ctx.lineWidth = (1 - implosionRingT) * 8 + 1.5;
      ctx.beginPath();
      ctx.arc(orbScreenX, orbScreenY, expandR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
