import test from 'node:test';
import assert from 'node:assert/strict';
import type { InputCommand } from './gestureController';
import {
  CUBE_SKINS,
  DEFAULT_UNLOCKED_SKIN_IDS,
  generateTrainingChunk,
  LEVELS,
  TRAINING_LEVEL,
} from './levels';
import {
  AMMO_PER_PICKUP,
  createSimulation,
  createTrainingSimulation,
  DUCK_HEIGHT,
  ENERGY_PER_ORB,
  EREN_ATTACK_TITAN_DURATION,
  FAST_FALL_VELOCITY,
  getHollowPurpleSphere,
  getKamehamehaCapsule,
  HOLLOW_PURPLE_ACTIVE_END,
  HOLLOW_PURPLE_CHARGE_TIME,
  HOLLOW_PURPLE_COST,
  HOLLOW_PURPLE_DURATION,
  HOLLOW_PURPLE_HALF_HEIGHT_PX,
  HOLLOW_PURPLE_RANGE_METERS,
  HOLLOW_PURPLE_RANGE_PX,
  HOLLOW_PURPLE_SCALE,
  HOLLOW_PURPLE_WIDTH_PX,
  INVINCIBLE_DURATION,
  KAMEHAMEHA_COST,
  KAMEHAMEHA_HALF_HEIGHT_PX,
  KAMEHAMEHA_RANGE_METERS,
  KAMEHAMEHA_RANGE_PX,
  KAMEHAMEHA_WIDTH_PX,
  MAX_AMMO,
  MAX_ENERGY,
  PLAYER_SIZE,
  stepSimulation,
  TRAINING_AMMO,
  UNIFORM_ULTIMATE_SCALE,
} from './physics';
import type { Obstacle } from './types';

const INVINCIBLE_ONCE: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: false,
  invinciblePressed: true,
  activeGestureAction: 0,
  activeGestureName: 'run',
};

const NO_INPUT: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: false,
  activeGestureAction: 0,
  activeGestureName: 'run',
};

const JUMP_ONCE: InputCommand = {
  jumpPressed: true,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: false,
  activeGestureAction: 1,
  activeGestureName: 'jump',
};

const DOUBLE_JUMP_ONCE: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: true,
  jumpHeld: false,
  duckHeld: false,
  activeGestureAction: 2,
  activeGestureName: 'double_jump',
};

const DUCK_HELD: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: true,
  activeGestureAction: 3,
  activeGestureName: 'duck',
};

test('opening runway is safe with zero input for at least 2 seconds across all levels', () => {
  for (let levelIdx = 0; levelIdx < 4; levelIdx++) {
    const sim = createSimulation(levelIdx);
    for (let f = 0; f < 120; f++) {
      stepSimulation(sim, 1 / 60, NO_INPUT);
    }
    assert.equal(sim.status, 'running', `Level ${levelIdx} should remain safe for 2s with no input`);
    assert.ok(sim.player.x > 600, 'Player should advance smoothly forward');
    assert.equal(sim.player.y, 0);
  }
});

test('single jump (1 ngón) and mid-air double jump (2 ngón) reach higher apex than single jump', () => {
  const simSingle = createSimulation(0);
  simSingle.obstacles = [];
  let maxSingleY = 0;
  stepSimulation(simSingle, 1 / 60, JUMP_ONCE);
  for (let f = 0; f < 80; f++) {
    stepSimulation(simSingle, 1 / 60, NO_INPUT);
    maxSingleY = Math.max(maxSingleY, simSingle.player.y);
  }

  const simDouble = createSimulation(0);
  simDouble.obstacles = [];
  let maxDoubleY = 0;
  stepSimulation(simDouble, 1 / 60, JUMP_ONCE);
  for (let f = 0; f < 16; f++) {
    stepSimulation(simDouble, 1 / 60, NO_INPUT);
    maxDoubleY = Math.max(maxDoubleY, simDouble.player.y);
  }
  const doubleEvents = stepSimulation(simDouble, 1 / 60, DOUBLE_JUMP_ONCE);
  assert.ok(doubleEvents.some((e) => e.type === 'double_jump'), 'Mid-air 2 ngón must emit double_jump');
  for (let f = 0; f < 90; f++) {
    stepSimulation(simDouble, 1 / 60, NO_INPUT);
    maxDoubleY = Math.max(maxDoubleY, simDouble.player.y);
  }

  assert.ok(maxSingleY > 100 && maxSingleY < 140, `Expected single jump ~120px, got ${maxSingleY}`);
  assert.ok(maxDoubleY > maxSingleY + 75, `Double jump apex (${maxDoubleY}) must clearly exceed single jump (${maxSingleY})`);
});

test('low overhead laser beam (y=32) requires Ducking (Xòe tay / Lép xuống): standing crashes, ducking glides cleanly underneath', () => {
  const lowBeam: Obstacle = {
    id: 'test_low_beam',
    kind: 'overhead_beam',
    x: 150,
    y: 32,
    w: 220,
    h: 58,
  };

  // Running upright (height = 44px) hits the low laser beam at y = 32
  const simRun = createSimulation(0);
  simRun.obstacles = [{ ...lowBeam }];
  for (let f = 0; f < 80; f++) {
    stepSimulation(simRun, 1 / 60, NO_INPUT);
  }
  assert.equal(simRun.status, 'crashed', 'Standing player must crash into low laser beam');
  assert.match(simRun.player.deathReason, /Xòe cả bàn tay|Lép xuống/i);

  // Ducking (Xòe tay -> height = 22px) glides safely under y = 32
  const simDuck = createSimulation(0);
  simDuck.obstacles = [{ ...lowBeam }];
  let sawDuckEvent = false;
  for (let f = 0; f < 80; f++) {
    const evs = stepSimulation(simDuck, 1 / 60, DUCK_HELD);
    if (evs.some((e) => e.type === 'duck')) sawDuckEvent = true;
    assert.equal(simDuck.player.ducking, true);
    assert.equal(simDuck.player.height, DUCK_HEIGHT);
  }
  assert.equal(sawDuckEvent, true, 'Entering duck must emit duck event');
  assert.equal(simDuck.status, 'running', 'Ducking player must glide safely under low laser beam');
  assert.ok(simDuck.player.x > 380);
});

test('ducking in mid-air triggers fast-fall slam to land rapidly', () => {
  const sim = createSimulation(0);
  sim.obstacles = [];
  stepSimulation(sim, 1 / 60, JUMP_ONCE);
  for (let f = 0; f < 10; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.ok(sim.player.y > 50, 'Player should be airborne');

  // Hold Xòe tay (duck) in mid-air -> triggers fast-fall downward velocity
  stepSimulation(sim, 1 / 60, DUCK_HELD);
  assert.ok(
    sim.player.vy <= FAST_FALL_VELOCITY,
    `Mid-air duck must trigger fast-fall <= ${FAST_FALL_VELOCITY}, got ${sim.player.vy}`
  );
});

test('spike collision triggers crash, coin pickup increments coins, and jump pad launches high', () => {
  // Spike crash
  const simSpike = createSimulation(0);
  simSpike.obstacles = [{ id: 's1', kind: 'spike', x: 120, y: 0, w: 52, h: 52 }];
  for (let f = 0; f < 40; f++) {
    stepSimulation(simSpike, 1 / 60, NO_INPUT);
  }
  assert.equal(simSpike.status, 'crashed');

  // Coin collection + jump pad
  const simPad = createSimulation(0);
  simPad.obstacles = [
    { id: 'c1', kind: 'coin', x: 80, y: 8, w: 36, h: 36 },
    { id: 'p1', kind: 'jump_pad', x: 160, y: 0, w: 54, h: 18 },
  ];
  let sawPad = false;
  let maxY = 0;
  for (let f = 0; f < 80; f++) {
    const evs = stepSimulation(simPad, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'pad')) sawPad = true;
    maxY = Math.max(maxY, simPad.player.y);
  }
  assert.equal(simPad.coinsCollected, 1);
  assert.equal(sawPad, true);
  assert.ok(maxY > 175, `Jump pad should launch player high (>175px), got ${maxY}`);
});

test('reaching levelLength stops at victory (100%) without chaining to the next level; falling into chasm still crashes', () => {
  const simRun = createSimulation(0);
  simRun.obstacles = [];
  simRun.levelLength = 200;
  simRun.ammo = 11;
  simRun.energy = 60;
  simRun.coinsCollected = 7;

  let sawVictory = false;
  for (let f = 0; f < 60; f++) {
    const evs = stepSimulation(simRun, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'victory')) {
      sawVictory = true;
    }
  }
  assert.equal(sawVictory, true, 'Should emit victory event at finish gate');
  assert.equal(simRun.status, 'victory', 'Simulation must stop at victory instead of chaining maps');
  assert.equal(simRun.progress, 100);
  assert.equal(simRun.levelIndex, 0, 'Must stay on completed level until user chooses Continue');
  assert.equal(simRun.levelId, LEVELS[0].id);
  assert.equal(simRun.levelsCleared, 0);

  // Subsequent simulation ticks while in victory must remain stopped
  const frozenX = simRun.player.x;
  const postEvs = stepSimulation(simRun, 1 / 60, NO_INPUT);
  assert.equal(postEvs.length, 0);
  assert.equal(simRun.status, 'victory');
  assert.equal(simRun.player.x, frozenX);

  // Last finite level (index 2) also stops cleanly at victory instead of chaining into Endless
  const simLast = createSimulation(2);
  simLast.obstacles = [];
  simLast.levelLength = 160;
  for (let f = 0; f < 50; f++) {
    stepSimulation(simLast, 1 / 60, NO_INPUT);
  }
  assert.equal(simLast.status, 'victory');
  assert.equal(simLast.levelIndex, 2);
  assert.equal(simLast.isEndless, false);

  // Chasm pit fall
  const simPit = createSimulation(0);
  simPit.obstacles = [{ id: 'pit1', kind: 'pit', x: 40, y: -104, w: 400, h: 104 }];
  for (let f = 0; f < 90; f++) {
    stepSimulation(simPit, 1 / 60, NO_INPUT);
  }
  assert.equal(simPit.status, 'crashed');
  assert.ok(simPit.player.y < -PLAYER_SIZE);
});

test('2 ngón from ground and early 1-finger->2-finger transition both execute true 2-stage Double Jump', () => {
  // Case A: Direct Run -> 2 ngón on ground
  const simGround = createSimulation(0);
  simGround.obstacles = [];
  let sawStage1 = false;
  let sawStage2 = false;
  let maxGroundDoubleY = 0;

  const firstEvs = stepSimulation(simGround, 1 / 60, DOUBLE_JUMP_ONCE);
  if (firstEvs.some((e) => e.type === 'jump')) sawStage1 = true;

  for (let f = 0; f < 95; f++) {
    const evs = stepSimulation(simGround, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'double_jump')) sawStage2 = true;
    maxGroundDoubleY = Math.max(maxGroundDoubleY, simGround.player.y);
  }

  assert.equal(sawStage1, true, 'Ground 2 ngón must launch Stage 1 jump');
  assert.equal(sawStage2, true, 'Ground 2 ngón must automatically fire Stage 2 mid-air double_jump');
  assert.ok(
    maxGroundDoubleY > 215,
    `2-stage Double Jump must soar >215px (nearly 2x single jump), got ${maxGroundDoubleY}`
  );

  // Case B: Accidental 1-finger frame followed 33ms later by 2 ngón
  const simEarly = createSimulation(0);
  simEarly.obstacles = [];
  let sawEarlyDouble = false;
  let maxEarlyY = 0;

  stepSimulation(simEarly, 1 / 60, JUMP_ONCE);
  stepSimulation(simEarly, 1 / 60, NO_INPUT);
  stepSimulation(simEarly, 1 / 60, DOUBLE_JUMP_ONCE);

  for (let f = 0; f < 95; f++) {
    const evs = stepSimulation(simEarly, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'double_jump')) sawEarlyDouble = true;
    maxEarlyY = Math.max(maxEarlyY, simEarly.player.y);
  }

  assert.equal(sawEarlyDouble, true, 'Early 1-finger -> 2-finger must fire apex-protected Stage 2');
  assert.ok(
    maxEarlyY > 215,
    `Apex-protected Double Jump must soar >215px, got ${maxEarlyY}`
  );
});

test('strict block landing: falling short by 6px crashes into side wall instead of snapping up onto top', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'b1', kind: 'block', x: 100, y: 0, w: 156, h: 100 }];
  // Place player descending slightly below the block top (topY = 100, player y = 92 -> 8px short!)
  sim.player.x = 52;
  sim.player.y = 92;
  sim.player.vy = -120;
  sim.player.grounded = false;

  for (let f = 0; f < 10; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.status, 'crashed', 'Player 8px short of block top must crash into wall, not snap up');
  assert.match(sim.player.deathReason, /tường khối/i);
});

test('strict pit physics: falling short into a pit crashes into far wall instead of teleporting back to ground', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'pit_short', kind: 'pit', x: 100, y: -104, w: 180, h: 104 }];
  // Player fell below floor (y = -20) inside the pit while approaching the far wall at x = 280
  sim.player.x = 220;
  sim.player.y = -20;
  sim.player.vy = -150;
  sim.player.grounded = false;

  for (let f = 0; f < 25; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.status, 'crashed', 'Falling below ground inside a pit must crash at far wall, never warp up to y=0');
  assert.ok(sim.player.y < 0, 'Player must never teleport back up to ground y=0');
});

test('true triangle spike collision catches upper tip grazes (no 25px invisible tip passthrough)', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'tall_tip', kind: 'tall_spike', x: 120, y: 0, w: 60, h: 110 }];
  // Position player horizontally over spike center at y = 98 (12px inside tip!)
  sim.player.x = 128;
  sim.player.y = 98;
  sim.player.vy = 0;
  sim.player.grounded = false;

  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.status, 'crashed', 'Passing 12px through the tip of a tall spike must crash');
});

test('jump orb does not activate from 18px away outside its visual ring', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'orb1', kind: 'jump_orb', x: 150, y: 120, w: 46, h: 46 }];
  // Player right edge at x = 126 -> 24px away horizontally from orb left edge (150)
  sim.player.x = 82;
  sim.player.y = 120;
  sim.player.vy = -100;
  sim.player.grounded = false;

  const evs = stepSimulation(sim, 1 / 60, JUMP_ONCE);
  assert.equal(
    evs.some((e) => e.type === 'orb'),
    false,
    'Jump orb must NOT trigger from 20+ px outside its visual boundary'
  );
});

test('Level 1 jump pad naturally lands cleanly on top of the elevated block with zero snap-cheating', () => {
  const sim = createSimulation(0);
  // Start player right before Level 1 jumpPad(92, 0) -> block(95.8, 2.2, 4.2, 0.8)
  sim.player.x = 90.5 * 52;
  sim.player.y = 0;
  sim.player.grounded = true;

  let landedOnBlock = false;
  for (let f = 0; f < 90; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    if (sim.player.grounded && sim.player.y > 140) {
      landedOnBlock = true;
      break;
    }
  }
  assert.equal(sim.status, 'running', 'Jump pad arc must clear block cleanly without crashing');
  assert.equal(landedOnBlock, true, 'Jump pad arc must land naturally on top of the elevated platform');
});

test('swept block corner check: crossing obs.x mid-frame below topY crashes instead of snapping up', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'b_corner', kind: 'block', x: 100, y: 0, w: 120, h: 100 }];
  // Player front edge (x + 42 = 98) is 2px before obs.x=100, barely above topY (y=101), falling fast (-650 px/s)
  // Mid-frame at x=100 (t=0.34), y has already dropped to ~97.2 (< 100) -> MUST crash into side wall!
  sim.player.x = 56;
  sim.player.y = 101;
  sim.player.vy = -650;
  sim.player.grounded = false;

  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.status, 'crashed', 'Mid-frame drop below block top at front wall must crash, not snap up');
});

test('swept pit far-edge check: crossing pit far edge mid-frame below y=0 crashes instead of snapping to ground', () => {
  const sim = createSimulation(0);
  sim.obstacles = [{ id: 'pit_corner', kind: 'pit', x: 50, y: -104, w: 150, h: 104 }];
  // Pit far edge = 200. Player front edge (x + 42 = 197.5) is 2.5px before 200, barely above y=0 (y=1), falling fast (-750 px/s)
  // Mid-frame at x=200 (t=0.43), y has dropped to ~-4.5 (< 0) -> MUST crash into pit wall!
  sim.player.x = 155.5;
  sim.player.y = 1;
  sim.player.vy = -750;
  sim.player.grounded = false;

  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.status, 'crashed', 'Mid-frame drop below ground at pit far edge must crash, not snap up');
});

const FIRE_ONCE: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: false,
  firePressed: true,
  activeGestureAction: 0,
  activeGestureName: 'run',
};

test('ammo pickup collects strictly 1 bullet each with NO 6-bullet cap (unlimited ammo)', () => {
  assert.equal(AMMO_PER_PICKUP, 1);
  assert.equal(MAX_AMMO, Number.POSITIVE_INFINITY);

  const sim = createSimulation(0);
  sim.obstacles = Array.from({ length: 12 }, (_, i) => ({
    id: `ammo_${i}`,
    kind: 'ammo' as const,
    x: 60 + i * 65,
    y: 12,
    w: 34,
    h: 34,
    consumed: false,
  }));

  let pickupEvents = 0;
  let prevAmmo = 0;
  for (let f = 0; f < 200; f++) {
    const evs = stepSimulation(sim, 1 / 60, NO_INPUT);
    const gained = sim.ammo - prevAmmo;
    assert.ok(gained === 0 || gained === 1, `Must pick up at most 1 bullet at a time, got +${gained}`);
    prevAmmo = sim.ammo;
    pickupEvents += evs.filter((e) => e.type === 'ammo').length;
  }

  assert.equal(sim.ammo, 12, 'Stored ammo must NOT cap at 6 bullets');
  assert.equal(sim.ammoCollected, 12, 'Should collect all 12 bullets without stopping');
  assert.equal(pickupEvents, 12, 'Should emit all 12 ammo pickup events');
  assert.equal(sim.obstacles[6].consumed, true, '7th bullet must be collected');
  assert.equal(sim.obstacles[11].consumed, true, '12th bullet must be collected');
});

test('Kamehameha requires 3 bullets, consumes 3 bullets, and supports 2 charges when holding 6', () => {
  assert.equal(KAMEHAMEHA_COST, 3);
  assert.equal(KAMEHAMEHA_RANGE_METERS, 20);
  assert.equal(KAMEHAMEHA_RANGE_PX, 480);
  assert.equal(KAMEHAMEHA_WIDTH_PX, 216);

  const sim = createSimulation(0);
  sim.obstacles = [];

  // Cannot fire with 0, 1, or 2 bullets
  for (const count of [0, 1, 2]) {
    sim.ammo = count;
    const evs = stepSimulation(sim, 1 / 60, FIRE_ONCE);
    assert.equal(sim.kamehameha, null, `Must NOT fire Kamehameha with ${count} bullets`);
    assert.equal(sim.ammo, count, 'Ammo must remain unchanged when below 3');
    assert.equal(evs.some((e) => e.type === 'kamehameha'), false);
  }

  // With 6 bullets: first shot drops 6 -> 3
  sim.ammo = 6;
  const evs1 = stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.ok(sim.kamehameha !== null && sim.kamehameha.active, 'Must fire with 6 bullets');
  assert.equal(sim.ammo, 3, 'First shot must consume exactly 3 bullets');
  assert.equal(sim.kamehamehaFired, 1);
  assert.equal(evs1.some((e) => e.type === 'kamehameha'), true);

  // Overlapping press during active beam must NOT accidentally waste the second charge
  stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.equal(sim.ammo, 3, 'Must not double-spend while a beam is already firing');

  // Let first beam finish (~0.75s)
  for (let f = 0; f < 50; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(Boolean(sim.kamehameha), false, 'Beam should end cleanly after duration');

  // Second shot drops 3 -> 0
  const evs2 = stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.equal(sim.kamehameha?.active, true, 'Second charge must fire with remaining 3 bullets');
  assert.equal(sim.ammo, 0);
  assert.equal(sim.kamehamehaFired, 2);
  assert.equal(evs2.some((e) => e.type === 'kamehameha'), true);
});

const HOLLOW_PURPLE_ONCE: InputCommand = {
  jumpPressed: false,
  doubleJumpPressed: false,
  jumpHeld: false,
  duckHeld: false,
  hollowPurplePressed: true,
  activeGestureAction: 0,
  activeGestureName: 'run',
};

test('Kamehameha destroys obstacles inside its exact visual 20m capsule, spares above-beam threats, collectibles, moving platforms, standing block, and distant obstacles', () => {
  const sim = createSimulation(0);
  sim.ammo = 3;
  // Place player standing on top of a safe block (x: 0..200, h: 40) -> beam centerY = 62, halfH = 68 (top = 130)
  sim.player.x = 20;
  sim.player.y = 40;
  sim.player.grounded = true;

  sim.obstacles = [
    { id: 'standing_blk', kind: 'block', x: 0, y: 0, w: 200, h: 40 },
    { id: 'near_spike', kind: 'spike', x: 110, y: 40, w: 52, h: 52 },
    { id: 'near_tall', kind: 'tall_spike', x: 190, y: 0, w: 60, h: 109 },
    { id: 'mid_in_beam_saw', kind: 'sawblade', x: 340, y: 95, w: 64, h: 64 },
    { id: 'above_beam_saw', kind: 'sawblade', x: 340, y: 155, w: 64, h: 64 },
    { id: 'keep_coin', kind: 'coin', x: 170, y: 90, w: 36, h: 36 },
    { id: 'keep_bridge', kind: 'moving_platform', x: 220, y: 80, w: 120, h: 28 },
    { id: 'far_spike', kind: 'spike', x: 1100, y: 0, w: 52, h: 52 },
  ];

  let destroyEvents = 0;
  const evs0 = stepSimulation(sim, 1 / 60, FIRE_ONCE);
  destroyEvents += evs0.filter((e) => e.type === 'obstacle_destroy').length;
  // Step 6 frames (~0.1s) so beam surges to full 20m (KAMEHAMEHA_RANGE_PX = 480px)
  for (let f = 0; f < 6; f++) {
    const evs = stepSimulation(sim, 1 / 60, NO_INPUT);
    destroyEvents += evs.filter((e) => e.type === 'obstacle_destroy').length;
  }

  assert.equal(sim.status, 'running', 'Player must survive by shattering spikes in front');
  assert.equal(sim.kamehameha?.length, KAMEHAMEHA_RANGE_PX);
  assert.equal(sim.obstacles.find((o) => o.id === 'standing_blk')?.destroyed, undefined, 'Block under feet must stay intact');
  assert.equal(sim.obstacles.find((o) => o.id === 'near_spike')?.destroyed, true);
  assert.equal(sim.obstacles.find((o) => o.id === 'near_tall')?.destroyed, true);
  assert.equal(sim.obstacles.find((o) => o.id === 'mid_in_beam_saw')?.destroyed, true, 'Obstacle inside visual capsule must be shattered');
  assert.equal(sim.obstacles.find((o) => o.id === 'above_beam_saw')?.destroyed, undefined, 'Obstacle floating above rendered beam must NOT be destroyed');
  assert.equal(sim.obstacles.find((o) => o.id === 'keep_coin')?.destroyed, undefined, 'Coins must not be destroyed');
  assert.equal(sim.obstacles.find((o) => o.id === 'keep_bridge')?.destroyed, undefined, 'Moving platforms must not be destroyed');
  assert.equal(sim.obstacles.find((o) => o.id === 'far_spike')?.destroyed, undefined, 'Distant obstacle outside 20m must stay intact');
  assert.equal(destroyEvents, 3);
  assert.equal(sim.obstaclesDestroyed, 3);
});

test('Kamehameha exact 1:1 capsule hitbox has zero overhang past front rounded nosecone or vertical rim', () => {
  const sim = createSimulation(0);
  sim.obstacles = [];
  sim.ammo = 3;

  // Fire and surge to full 480px reach
  stepSimulation(sim, 1 / 60, FIRE_ONCE);
  for (let f = 0; f < 6; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.ok(sim.kamehameha !== null && sim.kamehameha.length === KAMEHAMEHA_RANGE_PX);

  // Predict capsule position after 1 more 1/60s step so our placement is exact
  const nextPlayerX = sim.player.x + sim.speed * (1 / 60);
  const nextCap = getKamehamehaCapsule({
    ...sim.kamehameha,
    x: nextPlayerX + PLAYER_SIZE,
    elapsed: sim.kamehameha.elapsed + 1 / 60,
  });
  assert.equal(nextCap.halfH, KAMEHAMEHA_HALF_HEIGHT_PX);

  const frontArcCenterX = nextCap.endX - nextCap.halfH;
  sim.obstacles = [
    // Strictly past front tip X by 2px -> must NOT hit (zero overhang!)
    { id: 'past_tip', kind: 'spike', x: nextCap.endX + 2, y: nextCap.centerY - 12, w: 24, h: 24 },
    // Inside bounding box of front cap corner (dx = 55, dy = 55 -> dist ≈ 77.8 > halfH = 68) -> must NOT hit!
    { id: 'outside_corner', kind: 'sawblade', x: frontArcCenterX + 55, y: nextCap.centerY + 55, w: 12, h: 12 },
    // Strictly above cylindrical shaft top (y = centerY + halfH + 4) -> must NOT hit
    { id: 'just_above', kind: 'overhead_beam', x: nextCap.startX + 120, y: nextCap.centerY + nextCap.halfH + 4, w: 60, h: 24 },
    // Inside rounded front cap nosecone (dx = 48, dy = 0 <= 68) -> MUST hit!
    { id: 'inside_tip', kind: 'spike', x: frontArcCenterX + 48, y: nextCap.centerY - 10, w: 18, h: 20 },
  ];

  stepSimulation(sim, 1 / 60, NO_INPUT);

  assert.equal(sim.obstacles.find((o) => o.id === 'past_tip')?.destroyed, undefined, 'Obstacle just past visual front tip must NOT be hit');
  assert.equal(sim.obstacles.find((o) => o.id === 'outside_corner')?.destroyed, undefined, 'Corner outside rounded front semicircle must NOT be hit');
  assert.equal(sim.obstacles.find((o) => o.id === 'just_above')?.destroyed, undefined, 'Obstacle just above solid cyan beam top must NOT be hit');
  assert.equal(sim.obstacles.find((o) => o.id === 'inside_tip')?.destroyed, true, 'Obstacle inside visible rounded nosecone MUST be destroyed');
});

test('Hollow Purple (Hư Thức: Tử) requires 5 bullets, is strictly 3x Kamehameha size, transitions charge->beam->fade->null, and cannot overlap Kamehameha', () => {
  assert.equal(HOLLOW_PURPLE_COST, 5);
  assert.equal(HOLLOW_PURPLE_SCALE, 3);
  assert.equal(HOLLOW_PURPLE_RANGE_METERS, KAMEHAMEHA_RANGE_METERS * 3);
  assert.equal(HOLLOW_PURPLE_RANGE_PX, 1440);
  assert.equal(HOLLOW_PURPLE_HALF_HEIGHT_PX, KAMEHAMEHA_HALF_HEIGHT_PX * 3);
  assert.equal(HOLLOW_PURPLE_WIDTH_PX, KAMEHAMEHA_WIDTH_PX * 3);

  const sim = createSimulation(0);
  sim.obstacles = [];

  // Cannot fire with 0..4 bullets
  for (const count of [0, 1, 2, 3, 4]) {
    sim.ammo = count;
    const evs = stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
    assert.equal(Boolean(sim.hollowPurple), false, `Must NOT fire Hollow Purple with ${count} bullets`);
    assert.equal(sim.ammo, count);
    assert.equal(evs.some((e) => e.type === 'hollow_purple_charge' || e.type === 'hollow_purple'), false);
  }

  // With 6 bullets: firing Hollow Purple consumes 5 -> leaves 1 bullet
  sim.ammo = 6;
  const chargeEvs = stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.ammo, 1, 'Hollow Purple must consume exactly 5 bullets');
  assert.equal(sim.hollowPurpleFired, 1);
  assert.equal(sim.hollowPurple?.active, true);
  assert.equal(String(sim.hollowPurple?.phase), 'charge');
  assert.equal(chargeEvs.some((e) => e.type === 'hollow_purple_charge'), true);

  // Cannot fire Kamehameha while Hollow Purple is active even if ammo is refilled
  sim.ammo = 6;
  stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.equal(Boolean(sim.kamehameha), false, 'Kamehameha must NOT overlap active Hollow Purple');
  assert.equal(sim.ammo, 6);

  // Step through charge -> eruption beam
  let sawBeamEvent = false;
  let sawBeamPhase = false;
  let sawFadePhase = false;
  let maxLen = 0;
  const totalFrames = Math.ceil((HOLLOW_PURPLE_DURATION + 0.15) * 60);
  for (let f = 0; f < totalFrames; f++) {
    const evs = stepSimulation(sim, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'hollow_purple')) sawBeamEvent = true;
    const curPhase = String(sim.hollowPurple?.phase ?? '');
    if (curPhase === 'beam') sawBeamPhase = true;
    if (curPhase === 'fade') sawFadePhase = true;
    if (sim.hollowPurple) maxLen = Math.max(maxLen, sim.hollowPurple.length);
  }

  assert.equal(sawBeamEvent, true, 'Must emit hollow_purple eruption event after charge');
  assert.equal(sawBeamPhase, true, 'Must enter beam phase');
  assert.equal(sawFadePhase, true, 'Must enter fade phase');
  assert.equal(maxLen, HOLLOW_PURPLE_RANGE_PX, 'Must reach full 60m (1440px) length');
  assert.equal(Boolean(sim.hollowPurple), false, 'Hollow Purple must clean up after duration');

  // Cannot fire Hollow Purple while Kamehameha is active
  sim.ammo = 6;
  stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.equal(sim.kamehameha?.active, true);
  sim.ammo = 5;
  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(Boolean(sim.hollowPurple), false, 'Hollow Purple must NOT overlap active Kamehameha');
  assert.equal(sim.ammo, 5);
});

test('Hollow Purple launches as a detached expanding flying sphere: starts compact and swells >3x across 60m while shredding obstacles progressively and sparing coins, moving platforms, standing block, near-apex high obstacle, and >60m threats', () => {
  const sim = createSimulation(0);
  sim.ammo = 5;
  sim.player.x = 20;
  sim.player.y = 40;
  sim.player.grounded = true;

  sim.obstacles = [
    { id: 'standing_blk', kind: 'block', x: 0, y: 0, w: 320, h: 40 },
    { id: 'charge_spike', kind: 'spike', x: 105, y: 40, w: 52, h: 52 },
    // High sawblade right above the narrow launch apex (y = 290): spared while the sphere is still small!
    { id: 'apex_high_saw', kind: 'sawblade', x: 300, y: 290, w: 56, h: 56 },
    // Ultra-high sawblade at y = 360 out in the wide end of the 60m triangle: erased once the sphere expands!
    { id: 'sky_saw', kind: 'sawblade', x: 1260, y: 360, w: 72, h: 72 },
    // Far obstacle well beyond Kamehameha's 20m (480px) but inside Hollow Purple's 60m (1440px) flight
    { id: 'distant_60m_tall', kind: 'tall_spike', x: 1450, y: 0, w: 60, h: 110 },
    { id: 'keep_coin', kind: 'coin', x: 400, y: 120, w: 36, h: 36 },
    { id: 'keep_bridge', kind: 'moving_platform', x: 520, y: 90, w: 120, h: 28 },
    // Way past 60m flight range
    { id: 'beyond_60m_spike', kind: 'spike', x: 2600, y: 0, w: 52, h: 52 },
  ];

  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);

  // Just after launch (charge + 0.04s): sphere is still compact near player -> distant_60m_tall must NOT be popped prematurely!
  const earlyFrames = Math.ceil((HOLLOW_PURPLE_CHARGE_TIME + 0.04) * 60);
  for (let f = 0; f < earlyFrames; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  const launchXSnapshot = sim.hollowPurple?.launchX ?? 0;
  const earlyOrbX = sim.hollowPurple?.orbX ?? 0;
  const earlyRadius = sim.hollowPurple ? getHollowPurpleSphere(sim.hollowPurple).radius : 0;
  assert.ok(launchXSnapshot > 0, 'Sphere must record fixed launchX upon detachment');
  assert.equal(sim.obstacles.find((o) => o.id === 'charge_spike')?.destroyed, true, 'Close threat during charge must be shredded');
  assert.equal(sim.obstacles.find((o) => o.id === 'distant_60m_tall')?.destroyed, undefined, 'Far obstacle must stay intact until the flying sphere actually reaches it');

  // Step through the remainder of the 60m flight until activeEnd
  const remainFrames = Math.ceil((HOLLOW_PURPLE_ACTIVE_END - HOLLOW_PURPLE_CHARGE_TIME) * 60);
  for (let f = 0; f < remainFrames; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  const lateRadius = sim.hollowPurple ? getHollowPurpleSphere(sim.hollowPurple).radius : 0;

  assert.equal(sim.status, 'running', 'Player must survive safely during charge and flight');
  assert.equal(sim.ammo, 0);
  assert.equal(sim.hollowPurple?.launchX, launchXSnapshot, 'Detached launchX must stay anchored in world space');
  assert.ok((sim.hollowPurple?.orbX ?? 0) > earlyOrbX + 900, 'Colossal sphere must physically fly forward across the world');
  assert.ok(lateRadius > earlyRadius * 2.5, `Sphere must grow dramatically as it flies (early=${earlyRadius.toFixed(1)}, late=${lateRadius.toFixed(1)})`);
  assert.equal(sim.obstacles.find((o) => o.id === 'standing_blk')?.destroyed, undefined, 'Block under feet must stay intact');
  assert.equal(sim.obstacles.find((o) => o.id === 'apex_high_saw')?.destroyed, undefined, 'Ultra-high obstacle above narrow triangle apex must be spared');
  assert.equal(sim.obstacles.find((o) => o.id === 'sky_saw')?.destroyed, true, 'Ultra-high obstacle in the expanded far end of the triangle must be erased');
  assert.equal(sim.obstacles.find((o) => o.id === 'distant_60m_tall')?.destroyed, true, 'Distant obstacle inside 60m flight must be erased once orb reaches it');
  assert.equal(sim.obstacles.find((o) => o.id === 'keep_coin')?.destroyed, undefined, 'Coins must stay intact');
  assert.equal(sim.obstacles.find((o) => o.id === 'keep_bridge')?.destroyed, true, 'Moving platforms ahead in Hollow Purple path must be destroyed');
  assert.equal(sim.obstacles.find((o) => o.id === 'beyond_60m_spike')?.destroyed, undefined, 'Obstacle beyond 60m flight must stay intact');
});

test('Hollow Purple protective ground-building seals pits under player feet (including mid-fall rescue) and across the 60m path while leaving distant pits open', () => {
  const sim = createSimulation(0);
  sim.ammo = 5;
  // Player starts slipping slightly inside an open pit near x=180
  sim.player.x = 180;
  sim.player.y = -24;
  sim.player.vy = -180;
  sim.player.grounded = false;

  sim.obstacles = [
    { id: 'underfoot_pit', kind: 'pit', x: 120, y: -104, w: 220, h: 104 },
    { id: 'mid_60m_pit', kind: 'pit', x: 780, y: -104, w: 320, h: 104 },
    { id: 'far_open_pit', kind: 'pit', x: 2800, y: -104, w: 260, h: 104 },
  ];

  // Casting Q mid-fall immediately seals the pit underfoot and rescues the player to y = 0
  const castEvs = stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.status, 'running', 'Casting Q over a pit must rescue the player instead of crashing');
  assert.equal(sim.obstacles.find((o) => o.id === 'underfoot_pit')?.bridged, true, 'Pit under player feet must be bridged immediately');
  assert.equal(sim.player.y, 0, 'Player slipping into pit must be lifted cleanly onto newly built ground');
  assert.equal(castEvs.some((e) => e.type === 'pit_bridge'), true, 'Must emit pit_bridge event');

  // Run forward through the full Hollow Purple flight AND completely across mid_60m_pit after the orb finishes
  for (let f = 0; f < 220; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.status, 'running', 'Player must run safely across both bridged pits with zero input');
  assert.equal(sim.obstacles.find((o) => o.id === 'mid_60m_pit')?.bridged, true, 'Pit inside 60m Hollow Purple path must be permanently bridged');
  assert.equal(sim.obstacles.find((o) => o.id === 'far_open_pit')?.bridged, undefined, 'Pit well beyond 60m range must remain an open chasm');
});

test('Hollow Purple spares moving_platform directly under player feet while destroying moving_platform ahead', () => {
  const sim = createSimulation(0);
  sim.ammo = 5;
  sim.player.x = 200;
  sim.player.y = 88;
  sim.player.vy = 0;
  sim.player.grounded = true;
  sim.obstacles = [
    { id: 'underfoot_stairs', kind: 'moving_platform', x: 140, y: 64, w: 180, h: 24, moveAmpY: 0, moveSpeed: 0 },
    { id: 'ahead_stairs', kind: 'moving_platform', x: 520, y: 40, w: 120, h: 24, moveAmpY: 0, moveSpeed: 0 },
  ];

  stepSimulation(sim, 1 / 60, {
    jumpPressed: false,
    doubleJumpPressed: false,
    jumpHeld: false,
    duckHeld: false,
    hollowPurplePressed: true,
    activeGestureAction: 0,
    activeGestureName: 'run',
  });
  for (let f = 0; f < 100; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }

  assert.equal(
    sim.obstacles.find((o) => o.id === 'underfoot_stairs')?.destroyed,
    undefined,
    'Hollow Purple must spare the moving_platform directly under player feet',
  );
  assert.equal(
    sim.obstacles.find((o) => o.id === 'ahead_stairs')?.destroyed,
    true,
    'Hollow Purple must destroy moving_platform obstacles ahead',
  );
});

test('energy orbs charge right-side bar to 100%, [B] activates 10s invincibility that smashes hazards and cushions open pits', () => {
  const sim = createSimulation(0);
  sim.player.x = 120;
  sim.player.y = 0;
  sim.player.grounded = true;

  // 5 energy orbs -> 100% energy, plus 1 extra orb that should remain uncollected at full energy
  sim.obstacles = [
    { id: 'e1', kind: 'energy', x: 190, y: 8, w: 28, h: 28 },
    { id: 'e2', kind: 'energy', x: 220, y: 8, w: 28, h: 28 },
    { id: 'e3', kind: 'energy', x: 250, y: 8, w: 28, h: 28 },
    { id: 'e4', kind: 'energy', x: 280, y: 8, w: 28, h: 28 },
    { id: 'e5', kind: 'energy', x: 310, y: 8, w: 28, h: 28 },
    { id: 'e_overflow', kind: 'energy', x: 340, y: 8, w: 28, h: 28 },
  ];

  // Cannot activate before 100%
  stepSimulation(sim, 1 / 60, INVINCIBLE_ONCE);
  assert.equal(sim.invincibleTimer, 0, 'Cannot activate invincibility below 100% energy');

  let energyEvents = 0;
  for (let f = 0; f < 60; f++) {
    const evs = stepSimulation(sim, 1 / 60, NO_INPUT);
    energyEvents += evs.filter((e) => e.type === 'energy').length;
  }

  assert.equal(ENERGY_PER_ORB, 20);
  assert.equal(MAX_ENERGY, 100);
  assert.equal(sim.energy, MAX_ENERGY, '5 energy orbs should fill the bar to 100');
  assert.equal(energyEvents, 5, 'Should collect exactly 5 orbs to reach 100');
  assert.equal(sim.obstacles.find((o) => o.id === 'e_overflow')?.consumed, undefined, 'Orbs stay uncollected at full energy');

  // Activate invincibility with [B]
  const px = sim.player.x;
  sim.obstacles = [
    { id: 'e_during', kind: 'energy', x: px + 40, y: 8, w: 28, h: 28 },
    { id: 'haz_spike', kind: 'spike', x: px + 110, y: 0, w: 38, h: 38 },
    { id: 'haz_saw', kind: 'sawblade', x: px + 200, y: 6, w: 46, h: 46 },
    { id: 'haz_wall', kind: 'block', x: px + 300, y: 0, w: 44, h: 64 },
    { id: 'haz_beam', kind: 'overhead_beam', x: px + 400, y: 20, w: 80, h: 28 },
    { id: 'open_pit', kind: 'pit', x: px + 540, y: -104, w: 220, h: 104 },
  ];

  const startEvs = stepSimulation(sim, 1 / 60, INVINCIBLE_ONCE);
  assert.equal(sim.energy, 0, 'Activating invincibility consumes full energy bar');
  assert.equal(sim.invincibleUsed, 1);
  assert.equal(startEvs.some((e) => e.type === 'invincible_start'), true, 'Must emit invincible_start event');
  assert.ok(
    sim.invincibleTimer <= INVINCIBLE_DURATION && sim.invincibleTimer > INVINCIBLE_DURATION - 0.05,
    'Invincibility should start at ~10 seconds',
  );

  // Run through energy orb, 4 hazards, and open pit while invincible
  for (let f = 0; f < 160; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running', 'Player must never crash while invincible');
    assert.ok(sim.player.y >= 0, 'Invincibility must cushion player above open pits');
  }

  assert.equal(sim.energy, 0, 'Energy orbs must not be collected during active invincibility');
  assert.equal(sim.obstacles.find((o) => o.id === 'e_during')?.consumed, undefined, 'Orb touched while invincible remains uncollected');
  assert.equal(sim.obstacles.find((o) => o.id === 'haz_spike')?.destroyed, true, 'Spike smashed while invincible');
  assert.equal(sim.obstacles.find((o) => o.id === 'haz_saw')?.destroyed, true, 'Sawblade smashed while invincible');
  assert.equal(sim.obstacles.find((o) => o.id === 'haz_wall')?.destroyed, true, 'Block wall smashed while invincible');
  assert.equal(sim.obstacles.find((o) => o.id === 'haz_beam')?.destroyed, true, 'Overhead beam smashed while invincible');

  // Let invincibility expire after 10s
  sim.obstacles = [];
  let sawEndEvent = false;
  for (let f = 0; f < 520; f++) {
    const evs = stepSimulation(sim, 1 / 60, NO_INPUT);
    if (evs.some((e) => e.type === 'invincible_end')) {
      sawEndEvent = true;
      break;
    }
  }
  assert.equal(sawEndEvent, true, 'Must emit invincible_end when 10s timer runs out');
  assert.equal(sim.invincibleTimer, 0, 'Timer must clamp to 0 after ending');

  // Spike must be lethal again once invincibility ends
  sim.player.y = 0;
  sim.player.grounded = true;
  sim.obstacles = [{ id: 'lethal_spike', kind: 'spike', x: sim.player.x + 28, y: 0, w: 40, h: 40 }];
  for (let f = 0; f < 20; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    if (sim.status === 'crashed') break;
  }
  assert.equal(sim.status, 'crashed', 'Spikes must become lethal again after invincibility expires');
});

test('skin catalog starts strictly with Adam & Eva unlocked at 0 xu, includes 17 template & anime skins with custom skill kits, and all levels spawn both coin and energy orbs', () => {
  assert.deepEqual(DEFAULT_UNLOCKED_SKIN_IDS, ['adam', 'eva']);
  assert.equal(CUBE_SKINS.length, 17, 'Should include 2 default skins plus 15 unlockable template & anime skins');

  const unlockedDefaults = CUBE_SKINS.filter((s) => s.defaultUnlocked);
  assert.deepEqual(
    unlockedDefaults.map((s) => s.id),
    ['adam', 'eva'],
    'Only Adam and Eva should be defaultUnlocked',
  );
  for (const s of unlockedDefaults) {
    assert.equal(s.price, 0, `${s.id} must cost 0 xu`);
  }

  const lockedSkins = CUBE_SKINS.filter((s) => !s.defaultUnlocked);
  assert.equal(lockedSkins.length, 15);
  for (const s of lockedSkins) {
    assert.ok(s.price > 0, `Locked skin ${s.id} must have price > 0`);
    assert.ok(
      s.skills?.beamName && s.skills?.orbName && s.skills?.formName && s.skills?.beamStyle && s.skills?.ultStyle,
      `Unlockable skin ${s.id} must define full skill kit with beamStyle and ultStyle`,
    );
  }
  for (const d of unlockedDefaults) {
    assert.equal(d.skills, undefined, `Default skin ${d.id} keeps classic Kamehameha + Hư Thức: Tử`);
  }

  const expectedAnimeStyles: Record<string, { beamStyle: string; ultStyle: string }> = {
    vegeta: { beamStyle: 'ki_blast_volley', ultStyle: 'mega_beam' },
    luffy: { beamStyle: 'rubber_punch', ultStyle: 'haki_fist' },
    goku: { beamStyle: 'beam', ultStyle: 'spirit_bomb' },
    naruto: { beamStyle: 'rasengan_stream', ultStyle: 'rasenshuriken' },
    ichigo: { beamStyle: 'crescent_slash', ultStyle: 'mugetsu_slash' },
    gojo: { beamStyle: 'red_reversal', ultStyle: 'hollow_purple' },
    eren: { beamStyle: 'odm_slash', ultStyle: 'titan_explosion' },
    armin: { beamStyle: 'odm_slash', ultStyle: 'titan_explosion' },
  };
  for (const [animeId, expected] of Object.entries(expectedAnimeStyles)) {
    const hero = CUBE_SKINS.find((s) => s.id === animeId);
    assert.ok(hero, `Missing anime skin ${animeId}`);
    assert.equal(hero.skills?.beamStyle, expected.beamStyle, `${animeId} beamStyle mismatch`);
    assert.equal(hero.skills?.ultStyle, expected.ultStyle, `${animeId} ultStyle mismatch`);
  }
  const gojoSkin = CUBE_SKINS.find((s) => s.id === 'gojo');
  assert.equal(gojoSkin?.skills?.showGojoCutIn, true);
  assert.equal(gojoSkin?.skills?.beamName, 'Thuật Thức: Hách');
  assert.equal(gojoSkin?.skills?.beamColor, '#ff2e63');

  for (const lvl of LEVELS) {
    if (lvl.isEndless) {
      const sim = createSimulation(lvl.index);
      const hasCoin = sim.obstacles.some((o) => o.kind === 'coin');
      const hasEnergy = sim.obstacles.some((o) => o.kind === 'energy');
      assert.equal(hasCoin, true, `Endless level ${lvl.id} must generate coins`);
      assert.equal(hasEnergy, true, `Endless level ${lvl.id} must generate energy orbs`);
    } else {
      const hasCoin = lvl.obstacles.some((o) => o.kind === 'coin');
      const hasEnergy = lvl.obstacles.some((o) => o.kind === 'energy');
      assert.equal(hasCoin, true, `Level ${lvl.id} must contain coins`);
      assert.equal(hasEnergy, true, `Level ${lvl.id} must contain energy orbs`);
    }
  }
});

test('Training Room (Phòng Luyện) provides infinite ammo for [F]/[Q], auto-refilling energy for [B], total invincibility, and zero-coin target chunks', () => {
  const sim = createTrainingSimulation();
  assert.equal(sim.isTraining, true);
  assert.equal(sim.isEndless, true);
  assert.equal(sim.ammo, TRAINING_AMMO);
  assert.equal(sim.energy, MAX_ENERGY);
  assert.equal(TRAINING_LEVEL.totalCoins, 0);
  assert.equal(
    TRAINING_LEVEL.obstacles.some((o) => o.kind === 'coin'),
    false,
    'Training room initial track must contain no coins',
  );

  // Verify generated chunks contain destructible targets and zero coins
  for (let c = 0; c < 6; c++) {
    const { obstacles } = generateTrainingChunk(2000 + c * 1400, c);
    assert.ok(obstacles.length > 0, `Training chunk ${c} must spawn obstacles`);
    assert.equal(
      obstacles.some((o) => o.kind === 'coin'),
      false,
      `Training chunk ${c} must not spawn farmable coins`,
    );
  }

  // Firing [F] does NOT consume ammo
  stepSimulation(sim, 1 / 60, FIRE_ONCE);
  assert.equal(sim.kamehameha?.active, true, 'Should fire [F] in training room');
  assert.equal(sim.ammo, TRAINING_AMMO, 'Ammo must remain unlimited after firing [F]');
  for (let f = 0; f < 50; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }

  // Firing [Q] does NOT consume ammo
  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.hollowPurple?.active, true, 'Should fire [Q] in training room');
  assert.equal(sim.ammo, TRAINING_AMMO, 'Ammo must remain unlimited after firing [Q]');
  for (let f = 0; f < 130; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }

  // Slam straight into every lethal hazard & open pit without jumping or activating [B]
  const baseX = sim.player.x;
  sim.obstacles = [
    { id: 't_sp', kind: 'spike', x: baseX + 40, y: 0, w: 52, h: 52 },
    { id: 't_tall', kind: 'tall_spike', x: baseX + 110, y: 0, w: 56, h: 110 },
    { id: 't_blk', kind: 'block', x: baseX + 185, y: 0, w: 90, h: 90 },
    { id: 't_saw', kind: 'sawblade', x: baseX + 295, y: 4, w: 68, h: 68 },
    { id: 't_laser', kind: 'overhead_beam', x: baseX + 385, y: 26, w: 120, h: 42 },
    { id: 't_pit', kind: 'pit', x: baseX + 520, y: -200, w: 320, h: 200 },
  ];
  for (let f = 0; f < 180; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running', `Must never crash in training room (frame ${f})`);
    assert.equal(sim.player.alive, true, `Player must stay alive in training room (frame ${f})`);
  }
  assert.ok(sim.player.x > baseX + 860, 'Player should run completely across hazards & wide pit');
  assert.ok(sim.player.y >= 0, 'Player should stay cushioned above open pits in training room');

  // Deep fall safety net recovers without crashing
  sim.player.y = -240;
  sim.player.vy = -600;
  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.status, 'running');
  assert.equal(sim.player.alive, true);
  assert.equal(sim.player.y, 0);

  // Activating [B] runs 10s transformation and refills energy to 100% automatically upon finish
  stepSimulation(sim, 1 / 60, INVINCIBLE_ONCE);
  assert.ok(sim.invincibleTimer > INVINCIBLE_DURATION - 0.1);
  for (let f = 0; f < 620; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.invincibleTimer, 0);
  assert.equal(sim.energy, MAX_ENERGY, 'Energy must auto-refill after [B] finishes in training room');
});

test('Uniform [Q] ultimate (Vegeta Final Flash & non-Gojo skins) fires straight at constant full size from launch', () => {
  const sim = createSimulation(0);
  sim.status = 'running';
  sim.ammo = HOLLOW_PURPLE_COST;
  sim.uniformUltimate = true;

  const baseX = sim.player.x;
  const highNearId = 'high_near_uniform';
  const highFarId = 'high_far_uniform';
  // High obstacle right past the post-charge launch muzzle (Gojo's compact start spares y=260 here; full-width straight beam shatters it immediately)
  const nearX = baseX + 340;
  sim.obstacles = [
    { id: highNearId, kind: 'block', x: nearX, y: 260, w: 60, h: 60 },
    { id: highFarId, kind: 'block', x: baseX + HOLLOW_PURPLE_RANGE_PX - 220, y: 260, w: 60, h: 60 },
  ];

  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.hollowPurple?.active, true);
  assert.equal(sim.hollowPurple?.uniformScale, true);

  const expectedR = HOLLOW_PURPLE_HALF_HEIGHT_PX * UNIFORM_ULTIMATE_SCALE;
  const expectedCy = expectedR - 26;
  let beamFrames = 0;

  for (let f = 0; f < 130; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    if (sim.hollowPurple?.phase === 'beam') {
      if (beamFrames === 0) {
        assert.ok(
          nearX > sim.hollowPurple.launchX && nearX < sim.hollowPurple.launchX + 200,
          `Test fixture nearX (${nearX}) should sit right past launchX (${sim.hollowPurple.launchX})`,
        );
      }
      const sp = getHollowPurpleSphere(sim.hollowPurple);
      assert.ok(
        Math.abs(sp.radius - expectedR) < 0.01,
        `Beam frame ${beamFrames}: expected constant radius ${expectedR}, got ${sp.radius}`,
      );
      assert.ok(
        Math.abs(sp.cy - expectedCy) < 0.01,
        `Beam frame ${beamFrames}: expected constant flat cy ${expectedCy}, got ${sp.cy}`,
      );
      beamFrames++;
    }
  }

  assert.ok(beamFrames > 10, 'Expected multiple active beam frames');
  assert.equal(
    sim.obstacles.find((o) => o.id === highNearId)?.destroyed,
    true,
    'Near-launch high obstacle must be destroyed by full-width straight beam',
  );
  assert.equal(
    sim.obstacles.find((o) => o.id === highFarId)?.destroyed,
    true,
    'Far high obstacle must be destroyed by full-width straight beam',
  );
});

test('Eren Yeager [Q] Vụ Nổ Titan activates isolated invincible 3.5x Attack Titan form and [B] Founding Titan smashes colossal height without affecting other skins', () => {
  // 1. Non-Eren skin firing [Q] must NEVER trigger titanFormTimer
  const other = createSimulation(0);
  other.status = 'running';
  other.ammo = HOLLOW_PURPLE_COST;
  other.isErenSkin = false;
  other.uniformUltimate = true;
  other.obstacles = [];
  stepSimulation(other, 1 / 60, HOLLOW_PURPLE_ONCE);
  for (let f = 0; f < 40; f++) {
    stepSimulation(other, 1 / 60, NO_INPUT);
  }
  assert.equal(other.titanFormTimer, 0, 'Other skins must never receive Eren titanFormTimer');

  // 2. Eren firing [Q] triggers a localized VERTICAL blast pillar (destroying overhead column, NOT shooting 60m ahead) and activates Attack Titan (6.5s)
  const sim = createSimulation(0);
  sim.status = 'running';
  sim.ammo = HOLLOW_PURPLE_COST;
  sim.isErenSkin = true;
  sim.uniformUltimate = true;
  const erenStartX = sim.player.x;
  sim.obstacles = [
    { id: 'er_vcol', kind: 'block', x: erenStartX + 70, y: 260, w: 48, h: 48 },
    { id: 'er_far', kind: 'block', x: erenStartX + 680, y: 0, w: 48, h: 48 },
  ];
  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.hollowPurple?.isVerticalBlast, true, 'Eren [Q] must use vertical Titan transformation blast');
  assert.ok((sim.hollowPurple?.maxRangePx ?? 9999) < 500, 'Eren [Q] blast must not project 60m forward');
  for (let f = 0; f < 30; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.ok(
    (sim.titanFormTimer ?? 0) > EREN_ATTACK_TITAN_DURATION - 0.5,
    'Eren [Q] detonation must activate Attack Titan invincibility timer',
  );
  assert.equal(
    sim.obstacles.find((o) => o.id === 'er_vcol')?.destroyed,
    true,
    'Vertical Titan blast pillar must smash obstacles directly overhead at ground zero',
  );
  assert.notEqual(
    sim.obstacles.find((o) => o.id === 'er_far')?.destroyed,
    true,
    'Vertical Titan blast must stay localized and NOT snipe far-ahead obstacles 680px away',
  );

  // Wait for [Q] explosion wave to finish while Attack Titan form is still active
  for (let f = 0; f < 65; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.hollowPurple, null, 'Vertical blast pillar should finish cleanly while Titan Tiến Công remains active');
  assert.ok((sim.titanFormTimer ?? 0) > 2.5, 'Titan Tiến Công should remain active well after blast ends');

  // Slam through lethal spikes, open pit, AND an overhead block at y=110 (inside 3.4x giant Titan body!)
  const tx = sim.player.x;
  sim.obstacles = [
    { id: 'er_sp', kind: 'spike', x: tx + 60, y: 0, w: 50, h: 50 },
    { id: 'er_hi', kind: 'block', x: tx + 130, y: 110, w: 50, h: 50 },
    { id: 'er_pit', kind: 'pit', x: tx + 210, y: -200, w: 220, h: 200 },
  ];
  for (let f = 0; f < 80; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running', 'Attack Titan must remain invincible against hazards and pits');
  }
  assert.equal(sim.obstacles.find((o) => o.id === 'er_sp')?.destroyed, true, 'Attack Titan smashes ground spike');
  assert.equal(sim.obstacles.find((o) => o.id === 'er_hi')?.destroyed, true, 'Attack Titan 3.5x body smashes overhead block');

  // 3. Eren can still activate [B] Founding Titan while in Attack Titan, smashing extra-tall y=185 block!
  sim.energy = MAX_ENERGY;
  stepSimulation(sim, 1 / 60, INVINCIBLE_ONCE);
  assert.ok(sim.invincibleTimer > INVINCIBLE_DURATION - 0.1, 'Eren [B] Founding Titan must activate smoothly');
  const fx = sim.player.x;
  sim.obstacles = [{ id: 'er_sky', kind: 'block', x: fx + 90, y: 185, w: 50, h: 50 }];
  for (let f = 0; f < 40; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running');
  }
  assert.equal(sim.obstacles.find((o) => o.id === 'er_sky')?.destroyed, true, 'Colossal Founding Titan smashes high y=185 block');

  // 4. Switching away from Eren clears titanFormTimer immediately
  sim.isErenSkin = false;
  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.titanFormTimer, 0, 'Switching off Eren must immediately clear titanFormTimer');
});

test('Armin Arlert [Q] activates invincible Colossal Titan (2.5x Attack Titan height) and [B] activates longer Colossal Titan form', () => {
  assert.ok(
    INVINCIBLE_DURATION > EREN_ATTACK_TITAN_DURATION,
    'Armin [B] Colossal form duration must exceed [Q] duration',
  );

  // 1. Armin [Q] vertical explosion transforms into invincible Colossal Titan (6.5s) towering to y=320+
  const sim = createSimulation(0);
  sim.status = 'running';
  sim.ammo = HOLLOW_PURPLE_COST;
  sim.isArminSkin = true;
  sim.uniformUltimate = true;
  const startX = sim.player.x;
  sim.obstacles = [
    { id: 'ar_vcol', kind: 'block', x: startX + 70, y: 260, w: 48, h: 48 },
    { id: 'ar_far', kind: 'block', x: startX + 680, y: 0, w: 48, h: 48 },
  ];
  stepSimulation(sim, 1 / 60, HOLLOW_PURPLE_ONCE);
  assert.equal(sim.hollowPurple?.isVerticalBlast, true, 'Armin [Q] must trigger vertical Colossal blast');
  for (let f = 0; f < 30; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.ok(
    (sim.titanFormTimer ?? 0) > EREN_ATTACK_TITAN_DURATION - 0.5,
    'Armin [Q] must activate Colossal Titan invincibility timer',
  );
  assert.equal(sim.obstacles.find((o) => o.id === 'ar_vcol')?.destroyed, true);
  assert.notEqual(sim.obstacles.find((o) => o.id === 'ar_far')?.destroyed, true);

  // Wait for [Q] vertical explosion to clear while Colossal form stays active, then test 2.5x Attack Titan towering height (y=320) + pit survival
  for (let f = 0; f < 65; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
  }
  assert.equal(sim.hollowPurple, null);
  const cx = sim.player.x;
  sim.obstacles = [
    { id: 'ar_sp', kind: 'spike', x: cx + 60, y: 0, w: 50, h: 50 },
    { id: 'ar_colossal_hi', kind: 'block', x: cx + 120, y: 320, w: 50, h: 50 },
    { id: 'ar_pit', kind: 'pit', x: cx + 210, y: -200, w: 220, h: 200 },
  ];
  for (let f = 0; f < 80; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running', 'Armin [Q] Colossal Titan must remain invincible against spikes & pits');
  }
  assert.equal(sim.obstacles.find((o) => o.id === 'ar_sp')?.destroyed, true);
  assert.equal(
    sim.obstacles.find((o) => o.id === 'ar_colossal_hi')?.destroyed,
    true,
    'Armin Colossal Titan (2.5x Attack Titan) must smash super-tall y=320 obstacle',
  );

  // 2. Switching away from Armin clears titanFormTimer; re-selecting Armin and pressing [B] activates longer 10s Colossal form
  sim.isArminSkin = false;
  stepSimulation(sim, 1 / 60, NO_INPUT);
  assert.equal(sim.titanFormTimer, 0, 'Switching off Armin must clear titanFormTimer');

  sim.isArminSkin = true;
  sim.energy = MAX_ENERGY;
  stepSimulation(sim, 1 / 60, INVINCIBLE_ONCE);
  assert.ok(sim.invincibleTimer > INVINCIBLE_DURATION - 0.1, 'Armin [B] must activate 10s Colossal form');
  const bx = sim.player.x;
  sim.obstacles = [
    { id: 'ar_b_sp', kind: 'spike', x: bx + 60, y: 0, w: 50, h: 50 },
    { id: 'ar_b_hi', kind: 'block', x: bx + 120, y: 320, w: 50, h: 50 },
  ];
  for (let f = 0; f < 45; f++) {
    stepSimulation(sim, 1 / 60, NO_INPUT);
    assert.equal(sim.status, 'running');
  }
  assert.equal(sim.obstacles.find((o) => o.id === 'ar_b_sp')?.destroyed, true);
  assert.equal(sim.obstacles.find((o) => o.id === 'ar_b_hi')?.destroyed, true);
});

test('Eren Attack Titan, Eren Founding Titan, and Armin Colossal Titan override [F] with form-specific Titan skills while human forms keep ODM Slash', () => {
  // 1. Human Eren and human Armin [F] must keep standard ODM Slash (titanSkillMode === undefined)
  for (const flag of ['isErenSkin', 'isArminSkin'] as const) {
    const human = createSimulation(0);
    human.status = 'running';
    human.ammo = KAMEHAMEHA_COST;
    human[flag] = true;
    human.obstacles = [];
    stepSimulation(human, 1 / 60, FIRE_ONCE);
    assert.equal(human.kamehameha?.titanSkillMode, undefined, `Human ${flag} [F] must keep standard ODM Slash`);
  }

  // 2. Eren [Q] Attack Titan -> [F] triggers War Hammer Spikes (warhammer_spikes), smashing tall obstacles & moving platforms
  const erenAttack = createSimulation(0);
  erenAttack.status = 'running';
  erenAttack.ammo = KAMEHAMEHA_COST;
  erenAttack.isErenSkin = true;
  erenAttack.titanFormTimer = EREN_ATTACK_TITAN_DURATION;
  erenAttack.titanFormDuration = EREN_ATTACK_TITAN_DURATION;
  const ex = erenAttack.player.x;
  erenAttack.obstacles = [
    { id: 'wh_under', kind: 'moving_platform', x: ex - 20, y: -24, w: 120, h: 24 },
    { id: 'wh_high', kind: 'block', x: ex + 160, y: 155, w: 48, h: 48 },
    { id: 'wh_plat', kind: 'moving_platform', x: ex + 260, y: 80, w: 96, h: 24 },
  ];
  const whEvs = stepSimulation(erenAttack, 1 / 60, FIRE_ONCE);
  assert.equal(erenAttack.kamehameha?.titanSkillMode, 'warhammer_spikes');
  assert.equal(whEvs.find((e) => e.type === 'kamehameha')?.detail, 'warhammer_spikes');
  for (let f = 0; f < 10; f++) {
    stepSimulation(erenAttack, 1 / 60, NO_INPUT);
  }
  assert.notEqual(erenAttack.obstacles.find((o) => o.id === 'wh_under')?.destroyed, true, 'Must spare platform under player feet');
  assert.equal(erenAttack.obstacles.find((o) => o.id === 'wh_high')?.destroyed, true, 'War Hammer spikes must launch tall obstacles');
  assert.equal(erenAttack.obstacles.find((o) => o.id === 'wh_plat')?.destroyed, true, 'War Hammer spikes must destroy moving platforms ahead');

  // 3. Eren [B] Founding Titan -> [F] triggers Pure Titan Stampede (founding_stampede)
  const erenFounding = createSimulation(0);
  erenFounding.status = 'running';
  erenFounding.ammo = KAMEHAMEHA_COST;
  erenFounding.isErenSkin = true;
  erenFounding.invincibleTimer = INVINCIBLE_DURATION;
  const fx = erenFounding.player.x;
  erenFounding.obstacles = [
    { id: 'fd_sp', kind: 'spike', x: fx + 150, y: 0, w: 48, h: 48 },
    { id: 'fd_hi', kind: 'block', x: fx + 340, y: 170, w: 48, h: 48 },
  ];
  const fdEvs = stepSimulation(erenFounding, 1 / 60, FIRE_ONCE);
  assert.equal(erenFounding.kamehameha?.titanSkillMode, 'founding_stampede');
  assert.equal(erenFounding.kamehameha?.duration, 2.4);
  assert.equal(erenFounding.kamehameha?.activeDuration, 2.15);
  assert.equal(fdEvs.find((e) => e.type === 'kamehameha')?.detail, 'founding_stampede');
  for (let f = 0; f < 10; f++) {
    stepSimulation(erenFounding, 1 / 60, NO_INPUT);
  }
  assert.equal(erenFounding.obstacles.find((o) => o.id === 'fd_sp')?.destroyed, true);
  assert.equal(erenFounding.obstacles.find((o) => o.id === 'fd_hi')?.destroyed, true);
  // Advance to ~1.9s total to confirm Pure Titan Stampede stays active within the 2.0-2.5s window
  for (let f = 0; f < 104; f++) {
    stepSimulation(erenFounding, 1 / 60, NO_INPUT);
  }
  assert.equal(erenFounding.kamehameha?.active, true, 'Founding Titan [F] stampede must stay active past 1.8s');
  assert.ok((erenFounding.kamehameha?.elapsed ?? 0) < (erenFounding.kamehameha?.activeDuration ?? 0));

  // 4. Armin Colossal Titan ([Q] or [B]) -> [F] triggers Marley Colossal Stomp (colossal_stomp) with taller 1:1 capsule
  for (const mode of ['q', 'b'] as const) {
    const armin = createSimulation(0);
    armin.status = 'running';
    armin.ammo = KAMEHAMEHA_COST;
    armin.isArminSkin = true;
    if (mode === 'q') {
      armin.titanFormTimer = EREN_ATTACK_TITAN_DURATION;
      armin.titanFormDuration = EREN_ATTACK_TITAN_DURATION;
    } else {
      armin.invincibleTimer = INVINCIBLE_DURATION;
    }
    const ax = armin.player.x;
    armin.obstacles = [
      { id: 'ar_under', kind: 'block', x: ax - 20, y: -48, w: 120, h: 48 },
      { id: 'ar_behind', kind: 'spike', x: ax - 95, y: 0, w: 48, h: 48 },
      { id: 'ar_tall', kind: 'block', x: ax + 165, y: 185, w: 48, h: 48 },
      { id: 'ar_plat', kind: 'moving_platform', x: ax + 215, y: 120, w: 96, h: 24 },
      { id: 'ar_far', kind: 'block', x: ax + 450, y: 0, w: 48, h: 48 },
    ];
    const arEvs = stepSimulation(armin, 1 / 60, FIRE_ONCE);
    assert.equal(armin.kamehameha?.titanSkillMode, 'colossal_stomp');
    assert.equal(arEvs.find((e) => e.type === 'kamehameha')?.detail, 'colossal_stomp');
    const cap = getKamehamehaCapsule(armin.kamehameha!);
    assert.ok(cap.halfH > KAMEHAMEHA_HALF_HEIGHT_PX, 'Colossal Stomp blast must tower higher than human [F]');
    assert.ok(cap.startX < ax, 'Colossal Stomp blast must wrap around behind Armin feet too');
    for (let f = 0; f < 10; f++) {
      stepSimulation(armin, 1 / 60, NO_INPUT);
    }
    assert.notEqual(armin.obstacles.find((o) => o.id === 'ar_under')?.destroyed, true, 'Must spare floor block under Armin feet');
    assert.equal(armin.obstacles.find((o) => o.id === 'ar_behind')?.destroyed, true, 'Colossal Stomp must crush hazards right behind/around feet');
    assert.equal(armin.obstacles.find((o) => o.id === 'ar_tall')?.destroyed, true, 'Colossal Stomp must crush tall y=185 obstacles around feet');
    assert.equal(armin.obstacles.find((o) => o.id === 'ar_plat')?.destroyed, true, 'Colossal Stomp must crush moving platforms around feet');
    assert.notEqual(armin.obstacles.find((o) => o.id === 'ar_far')?.destroyed, true, 'Localized stomp must not stretch 20m forward to hit distant 450px block');
  }
});

test('continuous gesture holds: holding doubleJumpHeld chains 2-stage double jumps on landing and holding hollowPurpleHeld repeats [Q] when ready', () => {
  const DOUBLE_JUMP_HELD_CMD: InputCommand = {
    jumpPressed: false,
    doubleJumpPressed: false,
    jumpHeld: false,
    doubleJumpHeld: true,
    duckHeld: false,
    activeGestureAction: 2,
    activeGestureName: 'double_jump',
  };

  // 1. Holding doubleJumpHeld continuously performs multiple full 2-stage double jumps on landing
  const simHold = createSimulation(0);
  simHold.obstacles = [];
  let stage1Count = 0;
  let stage2Count = 0;
  for (let f = 0; f < 190; f++) {
    const cmd = f === 0 ? { ...DOUBLE_JUMP_HELD_CMD, doubleJumpPressed: true } : DOUBLE_JUMP_HELD_CMD;
    const evs = stepSimulation(simHold, 1 / 60, cmd);
    if (evs.some((e) => e.type === 'jump')) stage1Count += 1;
    if (evs.some((e) => e.type === 'double_jump')) stage2Count += 1;
  }
  assert.ok(stage1Count >= 2, `Holding 2 ngón must chain at least 2 full jumps, got ${stage1Count}`);
  assert.ok(stage2Count >= 2, `Holding 2 ngón must chain at least 2 full mid-air double jumps, got ${stage2Count}`);

  // When doubleJumpHeld is false (toggle OFF), a single press performs only ONE 2-stage double jump
  const simSingle = createSimulation(0);
  simSingle.obstacles = [];
  let singleStage1 = 0;
  let singleStage2 = 0;
  for (let f = 0; f < 190; f++) {
    const cmd = f === 0 ? DOUBLE_JUMP_ONCE : NO_INPUT;
    const evs = stepSimulation(simSingle, 1 / 60, cmd);
    if (evs.some((e) => e.type === 'jump')) singleStage1 += 1;
    if (evs.some((e) => e.type === 'double_jump')) singleStage2 += 1;
  }
  assert.equal(singleStage1, 1);
  assert.equal(singleStage2, 1);

  // 2. Holding hollowPurpleHeld continuously fires [Q] back-to-back while ammo >= 5
  const HOLLOW_PURPLE_HELD_CMD: InputCommand = {
    jumpPressed: false,
    doubleJumpPressed: false,
    jumpHeld: false,
    duckHeld: false,
    hollowPurpleHeld: true,
    activeGestureAction: 5,
    activeGestureName: 'resume',
  };
  const simUlt = createSimulation(0);
  simUlt.obstacles = [];
  simUlt.ammo = HOLLOW_PURPLE_COST * 2; // 10 bullets -> enough for 2 casts
  const framesForTwoCasts = Math.ceil((HOLLOW_PURPLE_DURATION + 0.25) * 60);
  for (let f = 0; f < framesForTwoCasts; f++) {
    stepSimulation(simUlt, 1 / 60, HOLLOW_PURPLE_HELD_CMD);
  }
  assert.equal(simUlt.hollowPurpleFired, 2, 'Holding thumbs-up must fire 2 consecutive [Q] ultimates with 10 ammo');
  assert.equal(simUlt.ammo, 0);
});








