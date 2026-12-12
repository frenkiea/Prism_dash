import {
  cloneLevelObstacles,
  generateEndlessChunk,
  generateTrainingChunk,
  LEVELS,
  TILE,
  TRAINING_LEVEL,
} from './levels';
import type { InputCommand } from './gestureController';
import type {
  GameEvent,
  HollowPurpleState,
  KamehamehaState,
  LevelDefinition,
  Obstacle,
  SimulationState,
} from './types';

export const PLAYER_SIZE = 44;
export const DUCK_HEIGHT = 22;
export const GRAVITY = -2380; // px/s^2 (Y increases upward!)
export const JUMP_VELOCITY = 760; // single jump height ~ 121px (~2.3 tiles)
export const DOUBLE_JUMP_VELOCITY = 760; // mid-air second impulse (clear second arc!)
export const AUTO_DOUBLE_JUMP_DELAY = 0.21; // delay from stage 1 takeoff to stage 2 mid-air boost
export const FAST_FALL_VELOCITY = -880; // ducking mid-air drops swiftly to clear low lasers
export const JUMP_PAD_VELOCITY = 980;
export const JUMP_ORB_VELOCITY = 790;
export const MAX_FALL_SPEED = -1250;

export const COYOTE_TIME = 0.02; // exact single-frame edge grace only (no jumping from thin air)
export const JUMP_BUFFER_TIME = 0.075;
export const CRASH_DELAY = 0.55;

/** World scale matching distanceMeters (1m = 24px) */
export const PIXELS_PER_METER = 24;
/** Unlimited bullets (6-bullet cap removed) */
export const MAX_AMMO = Number.POSITIVE_INFINITY;
/** Always-full display stock inside Phòng Luyện Tập (skills cost 0 ammo in training) */
export const TRAINING_AMMO = 999;
/** Each ammo pickup always adds exactly 1 bullet */
export const AMMO_PER_PICKUP = 1;
/** Bullets consumed to unleash 1 Kamehameha beam */
export const KAMEHAMEHA_COST = 3;
/** Kamehameha beam reach in meters (2x upgraded: ~20m) */
export const KAMEHAMEHA_RANGE_METERS = 20;
/** Kamehameha beam reach in world pixels (20m * 24 px/m = 480px) */
export const KAMEHAMEHA_RANGE_PX = KAMEHAMEHA_RANGE_METERS * PIXELS_PER_METER;
/** Kamehameha solid beam vertical half-height in world px (matches rendered cyan cylinder) */
export const KAMEHAMEHA_HALF_HEIGHT_PX = 68;
/** Kamehameha beam outer aura vertical diameter in world pixels (2x upgraded: 216px) */
export const KAMEHAMEHA_WIDTH_PX = 216;
/** Rapid beam surge duration from player to full 20m reach (s) */
export const KAMEHAMEHA_SURGE_TIME = 0.08;
/** Window during which the beam actively destroys obstacles (s) */
export const KAMEHAMEHA_ACTIVE_TIME = 0.5;
/** Total beam animation lifetime including taper fade-out (s) */
export const KAMEHAMEHA_DURATION = 0.68;

/** Gojo Satoru's Hollow Purple (Hư Thức: Tử): costs 5 bullets, 3x length & 3x width of Kamehameha! */
export const HOLLOW_PURPLE_COST = 5;
export const HOLLOW_PURPLE_SCALE = 3;
export const HOLLOW_PURPLE_RANGE_METERS = KAMEHAMEHA_RANGE_METERS * HOLLOW_PURPLE_SCALE; // 60m
export const HOLLOW_PURPLE_RANGE_PX = KAMEHAMEHA_RANGE_PX * HOLLOW_PURPLE_SCALE; // 1440px
export const HOLLOW_PURPLE_HALF_HEIGHT_PX = KAMEHAMEHA_HALF_HEIGHT_PX * HOLLOW_PURPLE_SCALE; // 204px (408px base ref)
export const HOLLOW_PURPLE_WIDTH_PX = KAMEHAMEHA_WIDTH_PX * HOLLOW_PURPLE_SCALE; // 648px outer aura ref
/** Expanding triangle growth for Gojo's Hư Thức: Tử: starts compact at launch and swells >4x wider at 60m */
export const HOLLOW_PURPLE_START_SCALE = 0.28; // ~57px radius (114px dia) at apex
export const HOLLOW_PURPLE_END_SCALE = 1.18; // ~241px radius (481px dia) at 60m base
/** Constant full giant scale for uniform [Q] ultimates (Vegeta's Final Flash straight beam, Luffy's Haki fist, etc.) */
export const UNIFORM_ULTIMATE_SCALE = 0.96; // ~196px radius (~392px diameter) immediately from launch!
export const HOLLOW_PURPLE_LAUNCH_OFFSET_X = 72;
export const HOLLOW_PURPLE_CHARGE_TIME = 0.36; // Blue + Red fusion spiral
export const HOLLOW_PURPLE_SURGE_TIME = 0.18; // Colossal expansion to full 60m (1440px)
export const HOLLOW_PURPLE_ACTIVE_END = 1.48; // End of peak spatial erasure window
export const HOLLOW_PURPLE_DURATION = 1.85; // Total duration including collapse fade

/** Energy bar & 10-second Star-Power invincibility (key B / click right-side Energy Bar) */
export const MAX_ENERGY = 100;
export const ENERGY_PER_ORB = 20; // 5 energy orbs fill the bar completely
export const INVINCIBLE_DURATION = 10; // 10 seconds of full invincibility
/** Duration (seconds) of Eren Yeager's [Q] 3.5x Attack Titan (Titan Tiến Công) invincible form */
export const EREN_ATTACK_TITAN_DURATION = 6.5;
/** Eren Yeager [Q] compact vertical transformation explosion parameters (no 60m horizontal sweep) */
export const EREN_TITAN_BLAST_RADIUS_PX = 165;
export const EREN_TITAN_BLAST_HEIGHT_PX = 520;
export const EREN_TITAN_BLAST_CHARGE_TIME = 0.34;
export const EREN_TITAN_BLAST_ACTIVE_END = 0.78;
export const EREN_TITAN_BLAST_DURATION = 1.15;

export interface BeamCapsule {
  /** Left start X in world coordinates */
  startX: number;
  /** Exact front tip X of the rounded nosecone in world coordinates */
  endX: number;
  /** Visual & collision center Y in world coordinates (0 = ground, positive = up) */
  centerY: number;
  /** Vertical half-height (= front semicircle radius) in world px */
  halfH: number;
}

/**
 * Shared 1:1 geometry helper for Kamehameha used by BOTH physics & renderer
 * so collision bounds match the visible solid cyan beam identically.
 */
export function getKamehamehaCapsule(beam: KamehamehaState): BeamCapsule {
  const startX = beam.x + 4;
  const swellScale =
    beam.elapsed < 0.06 ? 0.65 + (beam.elapsed / 0.06) * 0.35 : 1.0;

  if (beam.titanSkillMode === 'colossal_stomp') {
    const footCenterX = beam.x;
    const centerY = beam.y >= 0 ? Math.max(beam.y, 128) : beam.y;
    const halfH = 148 * swellScale;
    const radiusBack = 165 * swellScale;
    const radiusAhead = 215 * swellScale;
    return {
      startX: footCenterX - radiusBack,
      endX: footCenterX + radiusAhead,
      centerY,
      halfH,
    };
  }

  if (beam.titanSkillMode) {
    const targetHalfH =
      beam.titanSkillMode === 'founding_stampede' ? 104 : 98;
    const minCenterY =
      beam.titanSkillMode === 'founding_stampede' ? 90 : 88;
    const centerY = beam.y >= 0 ? Math.max(beam.y, minCenterY) : beam.y;
    const halfH = targetHalfH * swellScale;
    const endX = startX + Math.max(halfH, beam.length);
    return { startX, endX, centerY, halfH };
  }

  const centerY = beam.y >= 0 ? Math.max(beam.y, 56) : beam.y;
  const halfH = KAMEHAMEHA_HALF_HEIGHT_PX * swellScale;
  const endX = startX + Math.max(halfH, beam.length);
  return { startX, endX, centerY, halfH };
}

export interface HollowPurpleSphere {
  /** World X center of the colossal flying sphere */
  cx: number;
  /** World Y center of the colossal flying sphere (0 = ground, positive = up) */
  cy: number;
  /** Exact solid collision & visual radius in world px */
  radius: number;
  /** World X point where the sphere detached from the player */
  launchX: number;
}

/**
 * Shared 1:1 sphere geometry for Hollow Purple used by BOTH physics & renderer.
 * During 'charge', Blue + Red converge into a compact ~57px singularity in front of the player.
 * During 'beam'/'fade', the detached sphere grows linearly larger as it travels forward across
 * 60m (1440px) — carving an expanding triangle/wedge swath (~114px dia -> ~481px dia)!
 */
export function getHollowPurpleSphere(hp: HollowPurpleState): HollowPurpleSphere {
  if (hp.isVerticalBlast) {
    if (hp.phase === 'charge') {
      const t = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
      return {
        cx: hp.orbX,
        cy: hp.orbY,
        radius: 26 + t * 44,
        launchX: hp.launchX,
      };
    }
    return {
      cx: hp.orbX,
      cy: hp.orbY,
      radius: EREN_TITAN_BLAST_RADIUS_PX,
      launchX: hp.launchX,
    };
  }

  if (hp.uniformScale) {
    const fullR = hp.halfHeightPx * UNIFORM_ULTIMATE_SCALE;
    if (hp.phase === 'charge') {
      const t = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
      const radius = 38 + t * (fullR * 0.62 - 38);
      return {
        cx: hp.orbX,
        cy: hp.orbY,
        radius,
        launchX: hp.launchX,
      };
    }
    return {
      cx: hp.orbX,
      cy: hp.orbY,
      radius: fullR,
      launchX: hp.launchX,
    };
  }

  const startR = hp.halfHeightPx * HOLLOW_PURPLE_START_SCALE;
  const endR = hp.halfHeightPx * HOLLOW_PURPLE_END_SCALE;

  if (hp.phase === 'charge') {
    const t = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
    const radius = 30 + t * (startR - 30);
    return {
      cx: hp.orbX,
      cy: hp.orbY,
      radius,
      launchX: hp.launchX,
    };
  }

  const startOrbX = hp.launchX + HOLLOW_PURPLE_LAUNCH_OFFSET_X;
  const endOrbX = Math.max(startOrbX + 1, hp.launchX + hp.maxRangePx - endR);
  const progress =
    hp.phase === 'fade'
      ? 1
      : Math.max(0, Math.min(1, (hp.orbX - startOrbX) / (endOrbX - startOrbX)));
  const radius = startR + (endR - startR) * progress;
  return {
    cx: hp.orbX,
    cy: hp.orbY,
    radius,
    launchX: hp.launchX,
  };
}

/**
 * Shared bounding capsule adapter for Hollow Purple matching the exact flying sphere bounds.
 */
export function getHollowPurpleCapsule(hp: HollowPurpleState): BeamCapsule {
  const sp = getHollowPurpleSphere(hp);
  return {
    startX: sp.cx - sp.radius,
    endX: sp.cx + sp.radius,
    centerY: sp.cy,
    halfH: sp.radius,
  };
}

/** Exact horizontal flat-left, rounded-right beam capsule vs obstacle AABB overlap test. */
function beamCapsuleHitsRect(
  cap: BeamCapsule,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const rRight = rx + rw;
  const rTop = ry + rh;
  if (rRight < cap.startX || rx > cap.endX) return false;
  if (rTop < cap.centerY - cap.halfH || ry > cap.centerY + cap.halfH) return false;

  const rectEndX = Math.max(cap.startX, cap.endX - cap.halfH);
  // Overlaps the straight cylindrical shaft [startX, rectEndX]
  if (rx <= rectEndX) {
    return true;
  }
  // In the rounded front nosecone region -> exact circle-vs-AABB test!
  const cx = rectEndX;
  const cy = cap.centerY;
  const nearestX = Math.max(rx, Math.min(cx, rRight));
  const nearestY = Math.max(ry, Math.min(cy, rTop));
  const dx = nearestX - cx;
  const dy = nearestY - cy;
  return dx * dx + dy * dy <= cap.halfH * cap.halfH;
}

/** Exact horizontally swept circle (from x0 to x1 at height cy, radius r) vs AABB overlap test. */
function sweptCircleHitsRect(
  x0: number,
  x1: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const segMin = Math.min(x0, x1);
  const segMax = Math.max(x0, x1);
  const rRight = rx + rw;
  const rTop = ry + rh;
  if (rRight < segMin - radius || rx > segMax + radius) return false;
  if (rTop < cy - radius || ry > cy + radius) return false;

  let dx = 0;
  if (rRight < segMin) dx = segMin - rRight;
  else if (rx > segMax) dx = rx - segMax;
  const nearestY = Math.max(ry, Math.min(cy, rTop));
  const dy = nearestY - cy;
  return dx * dx + dy * dy <= radius * radius;
}

export function isDestructibleObstacle(
  obs: Obstacle,
  includeMovingPlatforms = false
): boolean {
  return (
    obs.kind === 'spike' ||
    obs.kind === 'double_spike' ||
    obs.kind === 'triple_spike' ||
    obs.kind === 'tall_spike' ||
    obs.kind === 'sawblade' ||
    obs.kind === 'overhead_beam' ||
    obs.kind === 'block' ||
    (includeMovingPlatforms && obs.kind === 'moving_platform')
  );
}

export function getObstacleDynamicY(obs: Obstacle, simTime: number): number {
  if (!obs.moveAmpY || !obs.moveSpeed) {
    return obs.y;
  }
  return obs.y + Math.sin(simTime * obs.moveSpeed + (obs.movePhase ?? 0)) * obs.moveAmpY;
}

export function createSimulation(levelIndex: number): SimulationState {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const level: LevelDefinition = LEVELS[safeIndex];
  const obstacles = cloneLevelObstacles(level);

  let maxX = 46 * TILE;
  for (const o of obstacles) {
    maxX = Math.max(maxX, o.x + o.w);
  }

  return {
    levelId: level.id,
    levelIndex: safeIndex,
    isEndless: level.isEndless,
    time: 0,
    speed: level.baseSpeed,
    baseSpeed: level.baseSpeed,
    speedMultiplier: 1,
    biomeIndex: level.initialBiome,
    levelStartX: 0,
    levelLength: level.length,
    levelsCleared: 0,
    progress: 0,
    distanceMeters: 0,
    coinsCollected: 0,
    totalCoins: level.totalCoins,
    ammo: 0,
    maxAmmo: MAX_AMMO,
    ammoCollected: 0,
    energy: 0,
    maxEnergy: MAX_ENERGY,
    energyCollected: 0,
    invincibleTimer: 0,
    invincibleDuration: INVINCIBLE_DURATION,
    invincibleUsed: 0,
    titanFormTimer: 0,
    titanFormDuration: EREN_ATTACK_TITAN_DURATION,
    isErenSkin: false,
    isArminSkin: false,
    kamehamehaFired: 0,
    hollowPurpleFired: 0,
    obstaclesDestroyed: 0,
    kamehameha: null,
    hollowPurple: null,
    jumpsCount: 0,
    doubleJumpsCount: 0,
    player: {
      x: 0,
      y: 0,
      vy: 0,
      size: PLAYER_SIZE,
      height: PLAYER_SIZE,
      ducking: false,
      rotation: 0,
      angularVelocity: 0,
      grounded: true,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      doubleJumpBufferTimer: 0,
      airJumpAvailable: true,
      usedDoubleJump: false,
      airTime: 0,
      pendingAutoDoubleJumpTimer: 0,
      scaleX: 1,
      scaleY: 1,
      alive: true,
      deathReason: '',
      flashTimer: 0,
    },
    obstacles,
    endlessCursorX: maxX + 4 * TILE,
    endlessChunkCount: 0,
    status: 'running',
    crashTimer: 0,
    hitstopTimer: 0,
    shakeTrauma: 0,
  };
}

/**
 * Creates a Practice / Skill-Test Room simulation:
 * - Infinite ammo (firing [F] and [Q] costs 0 bullets)
 * - Full auto-refilling energy (test [B] transformation anytime)
 * - Complete invincibility (cannot die to any spike, sawblade, laser, block wall, or pit)
 */
export function createTrainingSimulation(): SimulationState {
  const obstacles = cloneLevelObstacles(TRAINING_LEVEL);
  let maxX = 46 * TILE;
  for (const o of obstacles) {
    maxX = Math.max(maxX, o.x + o.w);
  }

  return {
    levelId: TRAINING_LEVEL.id,
    levelIndex: TRAINING_LEVEL.index,
    isEndless: true,
    isTraining: true,
    time: 0,
    speed: TRAINING_LEVEL.baseSpeed,
    baseSpeed: TRAINING_LEVEL.baseSpeed,
    speedMultiplier: 1,
    biomeIndex: TRAINING_LEVEL.initialBiome,
    levelStartX: 0,
    levelLength: TRAINING_LEVEL.length,
    levelsCleared: 0,
    progress: 0,
    distanceMeters: 0,
    coinsCollected: 0,
    totalCoins: 0,
    ammo: TRAINING_AMMO,
    maxAmmo: MAX_AMMO,
    ammoCollected: 0,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    energyCollected: 0,
    invincibleTimer: 0,
    invincibleDuration: INVINCIBLE_DURATION,
    invincibleUsed: 0,
    titanFormTimer: 0,
    titanFormDuration: EREN_ATTACK_TITAN_DURATION,
    isErenSkin: false,
    isArminSkin: false,
    kamehamehaFired: 0,
    hollowPurpleFired: 0,
    obstaclesDestroyed: 0,
    kamehameha: null,
    hollowPurple: null,
    jumpsCount: 0,
    doubleJumpsCount: 0,
    player: {
      x: 0,
      y: 0,
      vy: 0,
      size: PLAYER_SIZE,
      height: PLAYER_SIZE,
      ducking: false,
      rotation: 0,
      angularVelocity: 0,
      grounded: true,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      doubleJumpBufferTimer: 0,
      airJumpAvailable: true,
      usedDoubleJump: false,
      airTime: 0,
      pendingAutoDoubleJumpTimer: 0,
      scaleX: 1,
      scaleY: 1,
      alive: true,
      deathReason: '',
      flashTimer: 0,
    },
    obstacles,
    endlessCursorX: maxX + 4 * TILE,
    endlessChunkCount: 0,
    status: 'running',
    crashTimer: 0,
    hitstopTimer: 0,
    shakeTrauma: 0,
  };
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Returns the pit obstacle beneath the player when their center is inside the pit
 * and their front foot has not yet reached solid ground past the pit's far edge.
 */
function findPitWithoutSupport(
  playerLeft: number,
  playerRight: number,
  obstacles: Obstacle[]
): Obstacle | null {
  const centerX = (playerLeft + playerRight) * 0.5;
  for (const obs of obstacles) {
    if (obs.kind !== 'pit' || obs.bridged) continue;
    const insidePit = centerX > obs.x + 2 && playerRight - 2 < obs.x + obs.w;
    if (insidePit) {
      return obs;
    }
  }
  return null;
}

/**
 * Exact continuous swept check: returns true if a player falling short across a pit
 * is below ground level (y < -1) at the exact moment their front edge reaches the far wall.
 */
function hitPitFarWall(
  prevRight: number,
  currRight: number,
  prevY: number,
  currY: number,
  obstacles: Obstacle[]
): boolean {
  for (const obs of obstacles) {
    if (obs.kind !== 'pit' || obs.bridged) continue;
    const farEdge = obs.x + obs.w;
    if (prevY < -1 && prevRight - 2 <= farEdge + 8 && currRight - 2 >= farEdge) {
      return true;
    }
    if (prevRight - 2 < farEdge && currRight - 2 >= farEdge) {
      const dx = currRight - prevRight;
      const tEdge = dx > 1e-6 ? Math.max(0, Math.min(1, (farEdge - (prevRight - 2)) / dx)) : 0;
      const yAtEdge = prevY + (currY - prevY) * tEdge;
      if (yAtEdge < -1) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Seals any open pit intersecting [minX, maxX] with permanent protective solid ground
 * (cơ chế bảo hộ xây đất dưới chân) so the player can cross safely during/after Hollow Purple.
 */
function bridgePitsInRange(
  state: SimulationState,
  minX: number,
  maxX: number,
  events: GameEvent[]
): boolean {
  let bridgedAny = false;
  for (const obs of state.obstacles) {
    if (obs.kind !== 'pit' || obs.bridged) continue;
    if (obs.x + obs.w < minX || obs.x > maxX) continue;
    obs.bridged = true;
    obs.bridgedAt = state.time;
    obs.bridgeStyle = 'purple';
    bridgedAny = true;
    events.push({
      type: 'pit_bridge',
      x: obs.x + obs.w * 0.5,
      y: 0,
      w: obs.w,
      color: '#c084fc',
      detail: 'purple',
    });
  }
  return bridgedAny;
}

function isOverBridgedPit(
  playerLeft: number,
  playerRight: number,
  obstacles: Obstacle[]
): boolean {
  for (const obs of obstacles) {
    if (obs.kind !== 'pit' || !obs.bridged) continue;
    if (playerRight > obs.x - 4 && playerLeft < obs.x + obs.w + 4) {
      return true;
    }
  }
  return false;
}

/**
 * Exact upward-pointing isosceles triangle vs player AABB collision.
 * Eliminates invisible spike-tip passthrough while keeping sloped air corners fair.
 */
function playerHitsSpikeTriangle(
  px: number,
  py: number,
  pw: number,
  ph: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): boolean {
  const ax1 = px + 2;
  const ay1 = py + 1;
  const ax2 = px + pw - 2;
  const ay2 = py + ph - 2;

  if (ax2 <= sx + 2 || ax1 >= sx + sw - 2 || ay2 <= sy + 1 || ay1 >= sy + sh - 3) {
    return false;
  }

  const h = Math.max(0, ay1 - sy);
  const ratio = Math.max(0, 1 - h / sh);
  const halfW = Math.max(0, sw * 0.5 * ratio - 2);
  const cx = sx + sw * 0.5;
  return ax2 > cx - halfW && ax1 < cx + halfW;
}

function triggerCrash(state: SimulationState, reason: string, events: GameEvent[]): void {
  if (state.status !== 'running' || state.isTraining) return;
  state.status = 'crashed';
  state.player.alive = false;
  state.player.deathReason = reason;
  state.player.flashTimer = 0.08;
  state.hitstopTimer = 0.065;
  state.shakeTrauma = 1.0;
  state.crashTimer = CRASH_DELAY;
  events.push({
    type: 'crash',
    x: state.player.x + state.player.size * 0.5,
    y: state.player.y + state.player.size * 0.5,
    detail: reason,
  });
}

/**
 * Advances simulation by rawDt seconds (clamped to <= 0.05s for tunneling safety).
 * Returns discrete gameplay events for audio & particle effects.
 */
export function stepSimulation(
  state: SimulationState,
  rawDt: number,
  input: InputCommand
): GameEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: GameEvent[] = [];

  // Decay screen shake & hit flash in real dt even during hitstop
  state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 2.4);
  state.player.flashTimer = Math.max(0, state.player.flashTimer - dt);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return events;
  }

  if (state.status === 'crashed') {
    state.crashTimer = Math.max(0, state.crashTimer - dt);
    return events;
  }

  if (state.status === 'victory') {
    return events;
  }

  const p = state.player;
  state.time += dt;

  const isTraining = Boolean(state.isTraining);

  // Training room guarantees always-infinite ammo & instant energy refill between [B] transformations
  if (isTraining) {
    state.ammo = TRAINING_AMMO;
    if (state.invincibleTimer <= 0) {
      state.energy = state.maxEnergy;
    }
  }

  // Activate 10-second invincibility (key B or click right-side Energy Bar) when bar is full
  if (
    input.invinciblePressed &&
    state.energy >= state.maxEnergy &&
    state.invincibleTimer <= 0
  ) {
    state.energy = 0;
    state.invincibleTimer = INVINCIBLE_DURATION;
    state.invincibleUsed += 1;
    state.shakeTrauma = Math.max(state.shakeTrauma, 0.45);
    p.flashTimer = Math.max(p.flashTimer, 0.12);
    events.push({
      type: 'invincible_start',
      x: p.x + p.size * 0.5,
      y: p.y + p.height * 0.5,
      color: '#facc15',
      detail: `${INVINCIBLE_DURATION}s`,
    });
  } else if (state.invincibleTimer > 0) {
    state.invincibleTimer -= dt;
    if (state.invincibleTimer <= 0) {
      state.invincibleTimer = 0;
      if (isTraining) {
        state.energy = state.maxEnergy;
      }
      events.push({
        type: 'invincible_end',
        x: p.x + p.size * 0.5,
        y: p.y + p.height * 0.5,
      });
    }
  }
  // Isolated Eren [Q] Attack Titan & Armin [Q] Colossal Titan countdown — strictly cleared if switching away!
  if (!state.isErenSkin && !state.isArminSkin) {
    if ((state.titanFormTimer ?? 0) > 0) state.titanFormTimer = 0;
  } else if ((state.titanFormTimer ?? 0) > 0) {
    state.titanFormTimer = Math.max(0, (state.titanFormTimer ?? 0) - dt);
  }
  const isErenAttackTitan = Boolean(state.isErenSkin && (state.titanFormTimer ?? 0) > 0);
  const isErenFoundingTitan = Boolean(state.isErenSkin && state.invincibleTimer > 0);
  const isArminColossalTitan = Boolean(
    state.isArminSkin && (state.invincibleTimer > 0 || (state.titanFormTimer ?? 0) > 0)
  );

  const isInvincible = state.invincibleTimer > 0 || isErenAttackTitan || isArminColossalTitan;
  // In Training Room, player is completely immortal even without activating the 10s [B] form
  const isGodMode = isInvincible || isTraining;
  const smashColor = isErenFoundingTitan
    ? '#4ade80'
    : isArminColossalTitan
      ? '#fb923c'
      : isInvincible
        ? '#facc15'
        : '#2ceaa3';

  // Endless & Training mode chunk spawning & cleanup
  if (state.isEndless) {
    while (state.endlessCursorX < p.x + 2600) {
      const { obstacles: newItems, nextX } = isTraining
        ? generateTrainingChunk(state.endlessCursorX, state.endlessChunkCount)
        : generateEndlessChunk(state.endlessCursorX, state.endlessChunkCount);
      state.obstacles.push(...newItems);
      state.endlessCursorX = nextX;
      state.endlessChunkCount += 1;
    }
    if (state.obstacles.length > 90) {
      state.obstacles = state.obstacles.filter((o) => o.x + o.w > p.x - 600);
    }
  }

  // Smoothly approach target speed
  const targetSpeed = state.baseSpeed * state.speedMultiplier;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 6);

  // Buffer inputs
  if (input.jumpPressed) {
    p.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  }

  if (input.doubleJumpPressed) {
    p.doubleJumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    p.doubleJumpBufferTimer = Math.max(0, p.doubleJumpBufferTimer - dt);
  }

  if (p.grounded) {
    p.coyoteTimer = COYOTE_TIME;
    p.airTime = 0;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.airTime += dt;
  }

  // Check mid-air jump orb activation BEFORE normal double jump so orbs refund air jump!
  const orbActivated = tryActivateJumpOrb(state, input, events);

  // Fire scheduled Stage-2 mid-air Double Jump boost when timer expires near apex
  if (!orbActivated && !p.grounded && p.pendingAutoDoubleJumpTimer > 0) {
    p.pendingAutoDoubleJumpTimer -= dt;
    if (p.pendingAutoDoubleJumpTimer <= 0 && p.airJumpAvailable) {
      p.pendingAutoDoubleJumpTimer = 0;
      p.vy = Math.max(DOUBLE_JUMP_VELOCITY, p.vy * 0.35 + DOUBLE_JUMP_VELOCITY);
      p.airJumpAvailable = false;
      p.usedDoubleJump = true;
      p.angularVelocity = 12.6;
      p.scaleX = 0.78;
      p.scaleY = 1.26;
      state.doubleJumpsCount += 1;
      events.push({
        type: 'double_jump',
        x: p.x + p.size * 0.5,
        y: p.y,
      });
    }
  }

  // Execute jumps if orb was not just triggered
  if (!orbActivated) {
    const canGroundJump = p.grounded || p.coyoteTimer > 0;

    if (p.doubleJumpBufferTimer > 0 || (input.doubleJumpHeld && p.grounded)) {
      if (canGroundJump) {
        // Direct Nắm tay -> Xòe tay from ground performs a TRUE 2-Stage Double Jump!
        // Stage 1 launches off ground; Stage 2 fires automatically near first apex.
        p.vy = JUMP_VELOCITY;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.airTime = 0;
        p.doubleJumpBufferTimer = 0;
        p.jumpBufferTimer = 0;
        p.airJumpAvailable = true;
        p.usedDoubleJump = false;
        p.pendingAutoDoubleJumpTimer = AUTO_DOUBLE_JUMP_DELAY;
        p.angularVelocity = 7.4;
        p.scaleX = 0.84;
        p.scaleY = 1.2;
        state.jumpsCount += 1;
        events.push({
          type: 'jump',
          x: p.x + p.size * 0.5,
          y: p.y,
        });
      } else if (p.airJumpAvailable && p.pendingAutoDoubleJumpTimer <= 0) {
        p.doubleJumpBufferTimer = 0;
        if (p.airTime < 0.13) {
          // Player opened palm right after a 1-finger transition frame:
          // hold stage 2 briefly until optimal apex so the 2nd jump adds full height!
          p.pendingAutoDoubleJumpTimer = Math.max(0.05, AUTO_DOUBLE_JUMP_DELAY - p.airTime);
        } else {
          // True mid-air Double Jump (1 ngón -> Xòe tay) fires immediately!
          p.vy = Math.max(DOUBLE_JUMP_VELOCITY, p.vy * 0.35 + DOUBLE_JUMP_VELOCITY);
          p.airJumpAvailable = false;
          p.usedDoubleJump = true;
          p.angularVelocity = 12.6;
          p.scaleX = 0.78;
          p.scaleY = 1.26;
          state.doubleJumpsCount += 1;
          events.push({
            type: 'double_jump',
            x: p.x + p.size * 0.5,
            y: p.y,
          });
        }
      }
    } else if (p.jumpBufferTimer > 0 || (input.jumpHeld && p.grounded)) {
      if (canGroundJump) {
        p.vy = JUMP_VELOCITY;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.airTime = 0;
        p.jumpBufferTimer = 0;
        p.airJumpAvailable = true;
        p.usedDoubleJump = false;
        p.pendingAutoDoubleJumpTimer = 0;
        p.angularVelocity = 6.6;
        p.scaleX = 0.85;
        p.scaleY = 1.18;
        state.jumpsCount += 1;
        events.push({
          type: 'jump',
          x: p.x + p.size * 0.5,
          y: p.y,
        });
      } else if (p.jumpBufferTimer > 0 && p.airJumpAvailable && input.jumpPressed) {
        // Allow tapping Space / Click a second time in mid-air as fallback Double Jump for keyboard/touch users
        p.vy = Math.max(DOUBLE_JUMP_VELOCITY, p.vy * 0.35 + DOUBLE_JUMP_VELOCITY);
        p.jumpBufferTimer = 0;
        p.airJumpAvailable = false;
        p.usedDoubleJump = true;
        p.pendingAutoDoubleJumpTimer = 0;
        p.angularVelocity = 12.4;
        p.scaleX = 0.8;
        p.scaleY = 1.24;
        state.doubleJumpsCount += 1;
        events.push({
          type: 'double_jump',
          x: p.x + p.size * 0.5,
          y: p.y,
        });
      }
    }
  }

  // Handle Ducking (Lép xuống - ✋ Xòe cả bàn tay / ↓ / S)
  const wasDucking = p.ducking;
  if (input.duckHeld) {
    p.ducking = true;
    p.height = DUCK_HEIGHT;
    p.pendingAutoDoubleJumpTimer = 0;
    if (!wasDucking) {
      events.push({ type: 'duck', x: p.x + p.size * 0.5, y: p.y + DUCK_HEIGHT * 0.5 });
    }
    if (!p.grounded) {
      // Mid-air fast-fall slam so players can drop swiftly under low lasers!
      p.vy = Math.min(p.vy, FAST_FALL_VELOCITY);
    }
  } else {
    p.ducking = false;
    p.height = PLAYER_SIZE;
  }

  // Integrate horizontal & vertical motion
  const prevX = p.x;
  const prevY = p.y;
  const wasGrounded = p.grounded;

  p.x += state.speed * dt;
  p.vy = Math.max(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
  p.y += p.vy * dt;

  // Recover squash & stretch smoothly (or hold crisp squished silhouette while ducking)
  const relax = Math.min(1, dt * 16);
  const targetScaleX = p.ducking ? 1.32 : 1;
  const targetScaleY = p.ducking ? 0.5 : 1;
  p.scaleX += (targetScaleX - p.scaleX) * relax;
  p.scaleY += (targetScaleY - p.scaleY) * relax;

  // Protective ground-building check (xây đất bảo hộ dưới chân) BEFORE pit crash evaluation:
  // Firing Q (Ultimate Orb / Hollow Purple) immediately seals any pit beneath the player!
  const wantsHollowPurple = Boolean(input.hollowPurplePressed || input.hollowPurpleHeld);
  const willIgniteHollowPurple = Boolean(
    wantsHollowPurple &&
      (isTraining || state.ammo >= HOLLOW_PURPLE_COST) &&
      !state.hollowPurple &&
      !state.kamehameha
  );
  const ultimateProtectionActive =
    willIgniteHollowPurple ||
    Boolean(
      state.hollowPurple &&
        (state.hollowPurple.phase === 'charge' || state.hollowPurple.phase === 'beam')
    );

  if (ultimateProtectionActive) {
    bridgePitsInRange(state, p.x - 80, p.x + p.size + 220, events);
  }

  // Evaluate ground & pit far-wall collision (strict swept check: never warp up out of an open pit!)
  let landed = false;
  if (hitPitFarWall(prevX + p.size, p.x + p.size, prevY, p.y, state.obstacles)) {
    if (isGodMode) {
      p.y = Math.max(0, p.y);
      p.vy = Math.max(0, p.vy);
      landed = true;
    } else {
      triggerCrash(state, 'Rơi hụt — va chạm vào thành hố sâu!', events);
      return events;
    }
  }

  const pitBelow = findPitWithoutSupport(p.x, p.x + p.size, state.obstacles);
  if (isGodMode && p.y <= 0 && p.vy <= 0) {
    // Energy cushion supports the player across open pits while invincible or in Training Room
    p.y = 0;
    p.vy = 0;
    landed = true;
  } else if (!pitBelow && prevY >= -1 && p.y <= 0 && p.vy <= 0) {
    p.y = 0;
    p.vy = 0;
    landed = true;
  } else if (
    ultimateProtectionActive &&
    p.y < 0 &&
    p.y >= -96 &&
    isOverBridgedPit(p.x, p.x + p.size, state.obstacles)
  ) {
    // Emergency lift onto freshly constructed protective ground if player pressed Q/U mid-fall inside a pit
    p.y = 0;
    p.vy = Math.max(0, p.vy);
    landed = true;
  }

  // Ignite Hollow Purple / Character [Q] Ultimate (5 bullets)
  if (
    wantsHollowPurple &&
    (isTraining || state.ammo >= HOLLOW_PURPLE_COST) &&
    !state.hollowPurple &&
    !state.kamehameha
  ) {
    if (!isTraining) {
      state.ammo -= HOLLOW_PURPLE_COST;
    }
    state.hollowPurpleFired += 1;
    state.shakeTrauma = Math.max(state.shakeTrauma, 0.55);
    p.flashTimer = Math.max(p.flashTimer, 0.08);
    const isVertical = Boolean(state.isErenSkin || state.isArminSkin);
    const originX = isVertical ? p.x + p.size * 0.5 : p.x + p.size;
    const originY = p.y + p.height * 0.5;
    const initialOrbX = isVertical ? originX : originX + 62;
    const initialOrbY = isVertical
      ? Math.max(36, originY)
      : originY >= 0
        ? Math.max(originY, 44)
        : originY;
    state.hollowPurple = {
      active: true,
      phase: 'charge',
      x: originX,
      y: originY,
      launchX: originX,
      orbX: initialOrbX,
      prevOrbX: initialOrbX,
      orbY: initialOrbY,
      length: 0,
      maxRangePx: isVertical ? EREN_TITAN_BLAST_RADIUS_PX * 2 : HOLLOW_PURPLE_RANGE_PX,
      halfHeightPx: isVertical ? EREN_TITAN_BLAST_HEIGHT_PX : HOLLOW_PURPLE_HALF_HEIGHT_PX,
      elapsed: 0,
      chargeDuration: isVertical ? EREN_TITAN_BLAST_CHARGE_TIME : HOLLOW_PURPLE_CHARGE_TIME,
      activeEnd: isVertical ? EREN_TITAN_BLAST_ACTIVE_END : HOLLOW_PURPLE_ACTIVE_END,
      duration: isVertical ? EREN_TITAN_BLAST_DURATION : HOLLOW_PURPLE_DURATION,
      destroyedCount: 0,
      uniformScale: Boolean(state.uniformUltimate) && !isVertical,
      isVerticalBlast: isVertical,
    };
    events.push({
      type: 'hollow_purple_charge',
      x: originX,
      y: originY,
    });
  }

  // Advance or ignite Kamehameha / Beam skill BEFORE obstacle collision checks so point-blank blasts save the player!
  if (
    input.firePressed &&
    (isTraining || state.ammo >= KAMEHAMEHA_COST) &&
    !state.kamehameha &&
    !state.hollowPurple
  ) {
    if (!isTraining) {
      state.ammo -= KAMEHAMEHA_COST;
    }
    state.kamehamehaFired += 1;
    state.shakeTrauma = Math.max(state.shakeTrauma, 0.85);
    p.flashTimer = Math.max(p.flashTimer, 0.08);
    const titanSkillMode = isArminColossalTitan
      ? 'colossal_stomp'
      : isErenFoundingTitan
        ? 'founding_stampede'
        : isErenAttackTitan
          ? 'warhammer_spikes'
          : undefined;
    const isLocalStomp = titanSkillMode === 'colossal_stomp';
    const originX = isLocalStomp ? p.x + p.size * 0.5 : p.x + p.size;
    const originY = p.y + p.height * 0.5;
    state.kamehameha = {
      active: true,
      x: originX,
      y: originY,
      length: isLocalStomp ? 320 : KAMEHAMEHA_RANGE_PX * 0.35,
      maxRangePx: isLocalStomp ? 380 : KAMEHAMEHA_RANGE_PX,
      elapsed: 0,
      duration:
        titanSkillMode === 'founding_stampede'
          ? 2.4
          : titanSkillMode
            ? 0.86
            : KAMEHAMEHA_DURATION,
      activeDuration:
        titanSkillMode === 'founding_stampede'
          ? 2.15
          : titanSkillMode
            ? 0.62
            : KAMEHAMEHA_ACTIVE_TIME,
      destroyedCount: 0,
      titanSkillMode,
    };
    events.push({
      type: 'kamehameha',
      x: originX,
      y: originY,
      detail: titanSkillMode ?? `${KAMEHAMEHA_RANGE_METERS}m`,
    });
  }

  if (state.kamehameha) {
    const beam = state.kamehameha;
    beam.elapsed += dt;
    beam.x = beam.titanSkillMode === 'colossal_stomp' ? p.x + p.size * 0.5 : p.x + p.size;
    beam.y = p.y + p.height * 0.5;
    const surgeT = Math.min(1, beam.elapsed / KAMEHAMEHA_SURGE_TIME);
    const easedSurge = 1 - (1 - surgeT) * (1 - surgeT);
    beam.length =
      beam.titanSkillMode === 'colossal_stomp'
        ? beam.maxRangePx
        : beam.maxRangePx * (0.35 + 0.65 * easedSurge);

    if (beam.elapsed <= beam.activeDuration) {
      // Exact 1:1 capsule hitbox matching the visible solid blast / Titan skill area
      const cap = getKamehamehaCapsule(beam);
      const isTitanF = Boolean(beam.titanSkillMode);
      const destroyColor =
        beam.titanSkillMode === 'colossal_stomp'
          ? '#fb923c'
          : beam.titanSkillMode === 'warhammer_spikes'
            ? '#bae6fd'
            : beam.titanSkillMode === 'founding_stampede'
              ? '#4ade80'
              : undefined;
      for (const obs of state.obstacles) {
        if (obs.destroyed || !isDestructibleObstacle(obs, isTitanF)) continue;
        if (obs.x + obs.w < cap.startX || obs.x > cap.endX) continue;
        const obsY = getObstacleDynamicY(obs, state.time);
        // Never shatter a solid block/platform the player is actively standing on top of
        if (
          (obs.kind === 'block' || obs.kind === 'moving_platform') &&
          prevY >= obsY + obs.h - 4 &&
          p.x < obs.x + obs.w &&
          p.x + p.size > obs.x
        ) {
          continue;
        }
        if (!beamCapsuleHitsRect(cap, obs.x, obsY, obs.w, obs.h)) {
          continue;
        }
        obs.destroyed = true;
        beam.destroyedCount += 1;
        state.obstaclesDestroyed += 1;
        state.shakeTrauma = Math.max(state.shakeTrauma, isTitanF ? 0.55 : 0.42);
        events.push({
          type: 'obstacle_destroy',
          x: obs.x + obs.w * 0.5,
          y: obsY + obs.h * 0.5,
          w: obs.w,
          h: obs.h,
          color: destroyColor,
          detail: obs.kind,
        });
      }
    }

    if (beam.elapsed >= beam.duration) {
      state.kamehameha = null;
    }
  }

  if (state.hollowPurple) {
    const hp = state.hollowPurple;
    const prevPhase = hp.phase;
    hp.prevOrbX = hp.orbX;
    hp.elapsed += dt;

    if (hp.isVerticalBlast) {
      // Eren Yeager [Q]: Compact vertical lightning detonation right at Eren -> transforms into 3.5x invincible Attack Titan!
      if (hp.elapsed < hp.chargeDuration) {
        hp.phase = 'charge';
        hp.x = p.x + p.size * 0.5;
        hp.y = p.y + p.height * 0.5;
        hp.launchX = hp.x;
        hp.orbX = hp.x;
        hp.orbY = Math.max(36, hp.y);
        hp.length = 0;
      } else if (hp.elapsed <= hp.activeEnd) {
        hp.phase = 'beam';
        if (prevPhase === 'charge') {
          hp.launchX = p.x + p.size * 0.5;
          hp.x = hp.launchX;
          hp.y = p.y + p.height * 0.5;
          hp.orbX = hp.launchX;
          hp.prevOrbX = hp.launchX;
          hp.orbY = Math.max(200, p.y + 180);
          hp.length = EREN_TITAN_BLAST_RADIUS_PX * 2;
          state.shakeTrauma = 0.96;
          p.flashTimer = Math.max(p.flashTimer, 0.16);
          if (state.isErenSkin || state.isArminSkin) {
            state.titanFormDuration = EREN_ATTACK_TITAN_DURATION;
            state.titanFormTimer = EREN_ATTACK_TITAN_DURATION;
          }
          events.push({
            type: 'hollow_purple',
            x: hp.launchX,
            y: Math.max(80, p.y + 80),
            detail: 'VERTICAL',
          });
        }
        hp.orbX = hp.launchX;
        hp.length = EREN_TITAN_BLAST_RADIUS_PX * 2;
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.56);
      } else {
        hp.phase = 'fade';
        hp.orbX = hp.launchX;
        hp.length = EREN_TITAN_BLAST_RADIUS_PX * 2;
      }

      if (hp.phase === 'charge' || hp.phase === 'beam') {
        const blastHalfW = hp.phase === 'charge' ? 88 : EREN_TITAN_BLAST_RADIUS_PX;
        const minX = hp.orbX - blastHalfW;
        const maxX = hp.orbX + blastHalfW;
        const maxY = hp.phase === 'charge' ? 220 : EREN_TITAN_BLAST_HEIGHT_PX;

        bridgePitsInRange(
          state,
          Math.min(minX, p.x - 80),
          Math.max(maxX, p.x + p.size + 140),
          events
        );

        for (const obs of state.obstacles) {
          if (obs.destroyed || !isDestructibleObstacle(obs, true)) continue;
          if (obs.x + obs.w < minX || obs.x > maxX) continue;
          const obsY = getObstacleDynamicY(obs, state.time);
          if (obsY > maxY || obsY + obs.h < -20) continue;
          if (
            (obs.kind === 'block' || obs.kind === 'moving_platform') &&
            prevY >= obsY + obs.h - 4 &&
            p.x < obs.x + obs.w &&
            p.x + p.size > obs.x
          ) {
            continue;
          }
          obs.destroyed = true;
          hp.destroyedCount += 1;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, 0.52);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: '#facc15',
            detail: obs.kind,
          });
        }
      }

      if (hp.elapsed >= hp.duration) {
        state.hollowPurple = null;
      }
    } else {
      const isUniform = Boolean(hp.uniformScale);
      const startR = hp.halfHeightPx * (isUniform ? UNIFORM_ULTIMATE_SCALE : HOLLOW_PURPLE_START_SCALE);
      const endR = hp.halfHeightPx * (isUniform ? UNIFORM_ULTIMATE_SCALE : HOLLOW_PURPLE_END_SCALE);
      const endOrbY = isUniform ? endR - 26 : endR - 32; // Bottom rim grazes ground line cleanly

      if (hp.elapsed < hp.chargeDuration) {
        hp.phase = 'charge';
        const chargeT = Math.min(1, hp.elapsed / Math.max(0.01, hp.chargeDuration));
        hp.x = p.x + p.size;
        hp.y = p.y + p.height * 0.5;
        hp.launchX = hp.x;
        hp.orbX = hp.x + 62 + chargeT * (HOLLOW_PURPLE_LAUNCH_OFFSET_X - 62);
        // Uniform ultimates rise cleanly to beam centerline during wind-up; Gojo stays compact at hand apex
        const compactY = hp.y >= 0 ? Math.max(hp.y, hp.halfHeightPx * HOLLOW_PURPLE_START_SCALE - 14) : hp.y;
        hp.orbY = isUniform ? compactY + (endOrbY - compactY) * chargeT * 0.65 : compactY;
        hp.length = 0;
      } else if (hp.elapsed <= hp.activeEnd) {
        hp.phase = 'beam';
        if (prevPhase === 'charge') {
          hp.launchX = p.x + p.size;
          hp.x = hp.launchX;
          hp.y = p.y + p.height * 0.5;
          const launchY = isUniform ? endOrbY : hp.y >= 0 ? Math.max(hp.y, startR - 14) : hp.y;
          hp.orbY = launchY;
          hp.prevOrbX = isUniform ? hp.launchX + 12 : hp.launchX + HOLLOW_PURPLE_LAUNCH_OFFSET_X;
          state.shakeTrauma = 0.85;
          p.flashTimer = Math.max(p.flashTimer, 0.14);
          events.push({
            type: 'hollow_purple',
            x: hp.launchX,
            y: launchY,
            detail: `${HOLLOW_PURPLE_RANGE_METERS}m`,
          });
        }
        const flightDuration = Math.max(0.05, hp.activeEnd - hp.chargeDuration);
        const flightT = Math.min(1, (hp.elapsed - hp.chargeDuration) / flightDuration);
        // Uniform beam blasts forward snappily at full giant thickness; Gojo barrels smoothly while swelling
        const easedFlight = isUniform
          ? 1 - Math.pow(1 - flightT, 2.35)
          : 1 - Math.pow(1 - flightT, 1.48);
        const startOrbX = hp.launchX + HOLLOW_PURPLE_LAUNCH_OFFSET_X;
        const endOrbX = hp.launchX + hp.maxRangePx - endR;
        hp.orbX = startOrbX + (endOrbX - startOrbX) * easedFlight;
        if (isUniform) {
          hp.orbY = endOrbY;
        } else {
          // Linearly lift sphere center as radius expands so bottom stays grinding the ground & top rises diagonally!
          const launchY = hp.y >= 0 ? Math.max(hp.y, startR - 14) : hp.y;
          hp.orbY = launchY + (endOrbY - launchY) * easedFlight;
        }
        const frontTip = hp.orbX + getHollowPurpleSphere(hp).radius;
        hp.length = Math.min(hp.maxRangePx, Math.max(0, frontTip - hp.launchX));
        if (flightT >= 1) {
          hp.length = hp.maxRangePx;
        }
        state.shakeTrauma = Math.max(state.shakeTrauma, isUniform ? 0.52 : 0.34 + easedFlight * 0.32);
      } else {
        hp.phase = 'fade';
        const fadeDuration = Math.max(0.01, hp.duration - hp.activeEnd);
        const fadeT = Math.min(1, (hp.elapsed - hp.activeEnd) / fadeDuration);
        const endOrbX = hp.launchX + hp.maxRangePx - endR;
        hp.orbX = endOrbX + (1 - Math.pow(1 - fadeT, 2)) * 68;
        hp.orbY = endOrbY;
        hp.length = hp.maxRangePx;
      }

      if (hp.phase === 'charge' || hp.phase === 'beam') {
        const sp = getHollowPurpleSphere(hp);
        const sweepMinX = Math.min(hp.prevOrbX, sp.cx) - sp.radius;
        const sweepMaxX = Math.max(hp.prevOrbX, sp.cx) + sp.radius;

        // Seal every pit swept inside Hollow Purple's 60m corridor with permanent protective ground!
        if (hp.phase === 'charge') {
          bridgePitsInRange(state, p.x - 80, Math.max(p.x + p.size + 220, sweepMaxX), events);
        } else {
          const corridorEnd = Math.min(hp.launchX + hp.maxRangePx, sweepMaxX);
          bridgePitsInRange(state, Math.min(hp.launchX, p.x) - 80, corridorEnd, events);
          if (hp.length >= hp.maxRangePx) {
            bridgePitsInRange(state, hp.launchX - 80, hp.launchX + hp.maxRangePx, events);
          }
        }

        for (const obs of state.obstacles) {
          if (obs.destroyed || !isDestructibleObstacle(obs, true)) continue;
          if (obs.x + obs.w < sweepMinX || obs.x > sweepMaxX) continue;
          const obsY = getObstacleDynamicY(obs, state.time);
          // Never erase the solid block or moving platform under the player's own feet
          if (
            (obs.kind === 'block' || obs.kind === 'moving_platform') &&
            prevY >= obsY + obs.h - 4 &&
            p.x < obs.x + obs.w &&
            p.x + p.size > obs.x
          ) {
            continue;
          }
          if (
            !sweptCircleHitsRect(
              hp.prevOrbX,
              sp.cx,
              sp.cy,
              sp.radius,
              obs.x,
              obsY,
              obs.w,
              obs.h
            )
          ) {
            continue;
          }
          obs.destroyed = true;
          hp.destroyedCount += 1;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, 0.58);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: '#c084fc',
            detail: obs.kind,
          });
        }
      }

      if (hp.elapsed >= hp.duration) {
        state.hollowPurple = null;
      }
    }
  }

  // Giant Titan smashing body: Eren (3.5x Attack / 5.5x Founding) & Armin (Colossal 9.0x = 2.5x Attack Titan!)
  if (
    (state.isErenSkin || state.isArminSkin) &&
    (state.invincibleTimer > 0 || (state.titanFormTimer ?? 0) > 0)
  ) {
    const isArminColossal = Boolean(state.isArminSkin);
    const isFounding = Boolean(state.isErenSkin && state.invincibleTimer > 0);
    const titanW = isArminColossal
      ? p.size * 3.4
      : isFounding
        ? p.size * 5.2
        : p.size * 2.2;
    const titanH = isArminColossal
      ? p.size * 8.6
      : isFounding
        ? p.size * 5.2
        : p.size * 3.4;
    const titanLeft =
      p.x - (isArminColossal ? p.size * 0.75 : isFounding ? p.size * 1.9 : p.size * 0.45);
    const titanBottom = p.y + 4;
    const titanShake = isArminColossal ? 0.36 : isFounding ? 0.34 : 0.26;
    const titanSmashColor = isArminColossal ? '#fb923c' : isFounding ? '#4ade80' : '#facc15';
    for (const obs of state.obstacles) {
      if (obs.destroyed || !isDestructibleObstacle(obs, true)) continue;
      if (obs.x + obs.w < titanLeft || obs.x > titanLeft + titanW) continue;
      const obsY = getObstacleDynamicY(obs, state.time);
      // Never erase the ground block/platform directly under the Titan's feet
      if (
        (obs.kind === 'block' || obs.kind === 'moving_platform') &&
        prevY >= obsY + obs.h - 4 &&
        p.x < obs.x + obs.w &&
        p.x + p.size > obs.x
      ) {
        continue;
      }
      if (!rectsOverlap(titanLeft, titanBottom, titanW, titanH, obs.x, obsY, obs.w, obs.h)) continue;
      obs.destroyed = true;
      state.obstaclesDestroyed += 1;
      state.shakeTrauma = Math.max(state.shakeTrauma, titanShake);
      events.push({
        type: 'obstacle_destroy',
        x: obs.x + obs.w * 0.5,
        y: obsY + obs.h * 0.5,
        w: obs.w,
        h: obs.h,
        color: titanSmashColor,
        detail: obs.kind,
      });
    }
  }

  // Check nearby obstacles
  const minCheckX = p.x - 120;
  const maxCheckX = p.x + p.size + 140;

  for (const obs of state.obstacles) {
    if (obs.destroyed) continue;
    if (obs.x + obs.w < minCheckX || obs.x > maxCheckX) continue;
    if (obs.kind === 'signpost' || obs.kind === 'pit') continue;

    const obsY = getObstacleDynamicY(obs, state.time);

    if (obs.kind === 'block' || obs.kind === 'moving_platform') {
      const topY = obsY + obs.h;
      const prevObsY = getObstacleDynamicY(obs, Math.max(0, state.time - dt));
      const prevTopY = prevObsY + obs.h;
      const prevRight = prevX + p.size - 2;
      const currRight = p.x + p.size - 2;
      const horizontalOverlap = currRight > obs.x && p.x + 2 < obs.x + obs.w;

      // Exact continuous sub-frame swept check at the block's front wall:
      // if player crossed obs.x below topY, they hit the side wall and MUST NOT snap onto top!
      let clearedFrontEdge = prevY >= prevTopY - 1;
      if (prevRight <= obs.x && currRight > obs.x) {
        const dx = currRight - prevRight;
        const tEnter = dx > 1e-6 ? Math.max(0, Math.min(1, (obs.x - prevRight) / dx)) : 0;
        const yAtEnter = prevY + (p.y - prevY) * tEnter;
        const topAtEnter = prevTopY + (topY - prevTopY) * tEnter;
        clearedFrontEdge = yAtEnter >= topAtEnter - 1;
      }

      const landingOnTop =
        horizontalOverlap && p.vy <= 0 && clearedFrontEdge && p.y <= topY + 1;
      // Riding smoothly on top of a downward-moving platform the player was already standing on
      const ridingMovingDown =
        obs.kind === 'moving_platform' &&
        wasGrounded &&
        horizontalOverlap &&
        Math.abs(prevY - prevTopY) <= 2 &&
        p.vy <= 0 &&
        p.y <= topY + 8;

      if (landingOnTop || ridingMovingDown) {
        p.y = topY;
        p.vy = 0;
        landed = true;
      } else if (
        rectsOverlap(p.x + 2, p.y + 2, p.size - 4, p.height - 4, obs.x, obsY, obs.w, obs.h)
      ) {
        if (isGodMode) {
          obs.destroyed = true;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, isInvincible ? 0.25 : 0.12);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: smashColor,
            detail: obs.kind,
          });
        } else {
          // Slammed into side or underside of solid block or moving platform
          triggerCrash(state, 'Va chạm vào tường khối', events);
          return events;
        }
      }
      continue;
    }

    if (obs.kind === 'jump_pad') {
      if (rectsOverlap(p.x, p.y, p.size, p.height, obs.x, obsY, obs.w, obs.h + 10)) {
        p.vy = JUMP_PAD_VELOCITY;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.airTime = 0;
        p.airJumpAvailable = true;
        p.usedDoubleJump = false;
        p.pendingAutoDoubleJumpTimer = 0;
        p.angularVelocity = 10.5;
        p.scaleX = 0.76;
        p.scaleY = 1.28;
        landed = false;
        events.push({ type: 'pad', x: obs.x + obs.w * 0.5, y: obsY + obs.h });
      }
      continue;
    }

    if (obs.kind === 'coin' && !obs.consumed) {
      if (rectsOverlap(p.x - 4, p.y - 4, p.size + 8, p.height + 8, obs.x, obsY, obs.w, obs.h)) {
        obs.consumed = true;
        state.coinsCollected += 1;
        events.push({ type: 'coin', x: obs.x + obs.w * 0.5, y: obsY + obs.h * 0.5 });
      }
      continue;
    }

    if (obs.kind === 'ammo' && !obs.consumed) {
      if (
        rectsOverlap(p.x - 6, p.y - 6, p.size + 12, p.height + 12, obs.x, obsY, obs.w, obs.h)
      ) {
        obs.consumed = true;
        state.ammo += AMMO_PER_PICKUP;
        state.ammoCollected += AMMO_PER_PICKUP;
        events.push({
          type: 'ammo',
          x: obs.x + obs.w * 0.5,
          y: obsY + obs.h * 0.5,
          detail: String(state.ammo),
        });
      }
      continue;
    }

    if (obs.kind === 'energy' && !obs.consumed) {
      if (
        !isInvincible &&
        state.energy < state.maxEnergy &&
        rectsOverlap(p.x - 6, p.y - 6, p.size + 12, p.height + 12, obs.x, obsY, obs.w, obs.h)
      ) {
        obs.consumed = true;
        state.energy = Math.min(state.maxEnergy, state.energy + ENERGY_PER_ORB);
        state.energyCollected += 1;
        events.push({
          type: 'energy',
          x: obs.x + obs.w * 0.5,
          y: obsY + obs.h * 0.5,
          color: '#34d399',
          detail: String(state.energy),
        });
      }
      continue;
    }

    if (obs.kind === 'portal' && !obs.consumed) {
      if (prevX + p.size <= obs.x + obs.w && p.x + p.size >= obs.x) {
        obs.consumed = true;
        if (obs.targetBiome !== undefined) {
          state.biomeIndex = obs.targetBiome;
        }
        if (obs.targetSpeed !== undefined) {
          state.speedMultiplier = obs.targetSpeed;
        }
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.35);
        events.push({ type: 'portal', x: obs.x + obs.w * 0.5, y: p.y + p.height * 0.5 });
      }
      continue;
    }

    if (
      obs.kind === 'spike' ||
      obs.kind === 'double_spike' ||
      obs.kind === 'triple_spike' ||
      obs.kind === 'tall_spike'
    ) {
      const teeth =
        obs.kind === 'triple_spike' ? 3 : obs.kind === 'double_spike' ? 2 : 1;
      const toothW = obs.w / teeth;
      let hit = false;
      for (let i = 0; i < teeth; i++) {
        if (
          playerHitsSpikeTriangle(
            p.x,
            p.y,
            p.size,
            p.height,
            obs.x + i * toothW,
            obsY,
            toothW,
            obs.h
          )
        ) {
          hit = true;
          break;
        }
      }
      if (hit) {
        if (isGodMode) {
          obs.destroyed = true;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, isInvincible ? 0.25 : 0.12);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: smashColor,
            detail: obs.kind,
          });
        } else {
          const msg =
            obs.kind === 'tall_spike'
              ? 'Chạm tháp gai cao — hãy giơ 2 ngón để Nhảy 2 lần!'
              : 'Chạm gai pha lê — hãy giơ 1 ngón đúng nhịp!';
          triggerCrash(state, msg, events);
          return events;
        }
      }
      continue;
    }

    if (obs.kind === 'sawblade') {
      const cx = obs.x + obs.w * 0.5;
      const cy = obsY + obs.h * 0.5;
      const radius = obs.w * 0.4;
      const px = p.x + p.size * 0.5;
      const py = p.y + p.height * 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const hitDist = radius + (p.ducking ? p.height * 0.42 : p.size * 0.38);
      if (dx * dx + dy * dy < hitDist * hitDist) {
        if (isGodMode) {
          obs.destroyed = true;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, isInvincible ? 0.25 : 0.12);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: smashColor,
            detail: obs.kind,
          });
        } else {
          triggerCrash(state, 'Chạm lưỡi cưa xoay!', events);
          return events;
        }
      }
      continue;
    }

    if (obs.kind === 'overhead_beam') {
      if (
        rectsOverlap(
          p.x + 2,
          p.y + 1,
          p.size - 4,
          Math.max(12, p.height - 2),
          obs.x + 2,
          obsY,
          obs.w - 4,
          obs.h
        )
      ) {
        if (isGodMode) {
          obs.destroyed = true;
          state.obstaclesDestroyed += 1;
          state.shakeTrauma = Math.max(state.shakeTrauma, isInvincible ? 0.25 : 0.12);
          events.push({
            type: 'obstacle_destroy',
            x: obs.x + obs.w * 0.5,
            y: obsY + obs.h * 0.5,
            w: obs.w,
            h: obs.h,
            color: smashColor,
            detail: obs.kind,
          });
        } else {
          triggerCrash(state, 'Đụng tia laser thấp — hãy Xòe cả bàn tay để Lép xuống!', events);
          return events;
        }
      }
      continue;
    }
  }

  // Update grounded state & rotation
  p.grounded = landed;
  if (landed) {
    if (!wasGrounded) {
      p.scaleX = 1.22;
      p.scaleY = 0.78;
      events.push({ type: 'land', x: p.x + p.size * 0.5, y: p.y });
    }
    p.airJumpAvailable = true;
    p.usedDoubleJump = false;
    p.airTime = 0;
    p.pendingAutoDoubleJumpTimer = 0;
    p.angularVelocity = 0;
    // Snap rotation smoothly to nearest 90 degrees (PI/2)
    const snap = Math.round(p.rotation / (Math.PI / 2)) * (Math.PI / 2);
    p.rotation += (snap - p.rotation) * Math.min(1, dt * 22);
  } else {
    p.rotation += (p.angularVelocity || 6.4) * dt;
  }

  // Chasm fall defeat (training room & invincibility safely lift player back to floor level)
  if (p.y < -TILE * 2.1) {
    if (isGodMode) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    } else {
      triggerCrash(state, 'Rơi xuống vực sâu!', events);
      return events;
    }
  }

  // Update progress & distance — stop at finish gate with victory
  state.distanceMeters = Math.floor(p.x / PIXELS_PER_METER);
  if (!state.isEndless) {
    const stageSpan = Math.max(1, state.levelLength - state.levelStartX);
    state.progress = Math.min(100, Math.max(0, ((p.x - state.levelStartX) / stageSpan) * 100));
    if (p.x >= state.levelLength) {
      state.status = 'victory';
      state.progress = 100;
      events.push({
        type: 'victory',
        x: p.x + p.size * 0.5,
        y: p.y + p.height * 0.5,
      });
    }
  } else {
    state.progress = Math.min(99, state.distanceMeters % 100);
  }

  return events;
}

function tryActivateJumpOrb(
  state: SimulationState,
  input: InputCommand,
  events: GameEvent[]
): boolean {
  const p = state.player;
  const wantsOrb =
    input.jumpPressed ||
    input.doubleJumpPressed ||
    input.jumpHeld ||
    Boolean(input.doubleJumpHeld) ||
    p.jumpBufferTimer > 0 ||
    p.doubleJumpBufferTimer > 0;
  if (!wantsOrb) return false;

  for (const obs of state.obstacles) {
    if (obs.kind !== 'jump_orb' || obs.consumed) continue;
    const obsY = getObstacleDynamicY(obs, state.time);
    // Crisp visual overlap with glowing orb ring (no oversized invisible magnet halo)
    if (
      rectsOverlap(
        p.x - 2,
        p.y - 2,
        p.size + 4,
        p.height + 4,
        obs.x - 4,
        obsY - 4,
        obs.w + 8,
        obs.h + 8
      )
    ) {
      obs.consumed = true;
      p.vy = JUMP_ORB_VELOCITY;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.airTime = 0;
      p.jumpBufferTimer = 0;
      p.doubleJumpBufferTimer = 0;
      p.airJumpAvailable = true;
      p.usedDoubleJump = false;
      p.pendingAutoDoubleJumpTimer = 0;
      p.angularVelocity = 11.4;
      p.scaleX = 0.8;
      p.scaleY = 1.24;
      state.jumpsCount += 1;
      events.push({ type: 'orb', x: obs.x + obs.w * 0.5, y: obsY + obs.h * 0.5 });
      return true;
    }
  }
  return false;
}
