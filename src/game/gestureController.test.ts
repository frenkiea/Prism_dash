import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTION_DOUBLE_JUMP,
  ACTION_DUCK,
  ACTION_JUMP,
  ACTION_PAUSE,
  ACTION_RESUME,
  ACTION_RUN,
  GESTURE_CLASS_NAMES,
  PAUSE_HOLD_SECONDS,
  RESUME_HOLD_SECONDS,
  UnifiedInputController,
} from './gestureController';
import {
  FastGestureFilter,
  isTargetControlHand,
  shouldMirrorInferFrame,
} from './robustGestureBrain';

test('V2 6-class GestureBrain mapping: run, 1-finger jump, 2-finger double_jump, open-palm duck', () => {
  assert.equal(GESTURE_CLASS_NAMES.length, 6);
  const ctrl = new UnifiedInputController({ continuousJumpHold: false });

  // 0: Tay thả lỏng / nắm tay -> run
  ctrl.applyGestureAction(ACTION_RUN);
  let cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.doubleJumpPressed, false);
  assert.equal(cmd.duckHeld, false);
  assert.equal(cmd.activeGestureName, 'run');

  // 1: 1 ngón -> one-shot jumpPressed
  ctrl.applyGestureAction(ACTION_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, true);
  assert.equal(cmd.doubleJumpPressed, false);
  assert.equal(cmd.duckHeld, false);
  assert.equal(cmd.activeGestureName, 'jump');

  // Holding 1 finger on subsequent frames does NOT spam jumpPressed in default edge mode
  ctrl.applyGestureAction(ACTION_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.jumpHeld, false);

  // 2: 2 ngón -> one-shot doubleJumpPressed
  ctrl.applyGestureAction(ACTION_DOUBLE_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.doubleJumpPressed, true);
  assert.equal(cmd.duckHeld, false);
  assert.equal(cmd.activeGestureName, 'double_jump');

  // Holding 2 fingers does not re-trigger doubleJumpPressed
  ctrl.applyGestureAction(ACTION_DOUBLE_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpPressed, false);

  // 3: Xòe cả bàn tay -> duckHeld stays true continuously while held
  ctrl.applyGestureAction(ACTION_DUCK);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.duckHeld, true);
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.doubleJumpPressed, false);
  assert.equal(cmd.activeGestureName, 'duck');

  ctrl.applyGestureAction(ACTION_DUCK);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.duckHeld, true);

  // Returning to run releases duck
  ctrl.applyGestureAction(ACTION_RUN);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.duckHeld, false);
});

test('Thumbs-down (ACTION_PAUSE = 4) requires holding ~1 second while playing', () => {
  const ctrl = new UnifiedInputController();

  ctrl.applyGestureAction(ACTION_PAUSE);

  // Holding 0.5s should NOT trigger pause yet, but show ~50% hold progress
  let sig = ctrl.stepSystemGestures(0.5, 'playing');
  assert.equal(sig.triggerPause, false);
  assert.ok(sig.pauseHoldProgress >= 0.49 && sig.pauseHoldProgress <= 0.51);

  // Holding another 0.5s reaches PAUSE_HOLD_SECONDS (1.0s) and triggers once
  sig = ctrl.stepSystemGestures(PAUSE_HOLD_SECONDS - 0.5, 'playing');
  assert.equal(sig.triggerPause, true);

  // Staying latched while still holding thumbs-down must NOT re-trigger
  sig = ctrl.stepSystemGestures(1.2, 'playing');
  assert.equal(sig.triggerPause, false);

  // Releasing thumbs-down resets the latch
  ctrl.applyGestureAction(ACTION_RUN);
  sig = ctrl.stepSystemGestures(0.1, 'playing');
  assert.equal(sig.triggerPause, false);
  assert.equal(sig.pauseHoldProgress, 0);
});

test('Thumbs-up (ACTION_RESUME = 5) requires ~1s hold and works on title, paused, gameover, and victory (ignored during playing)', () => {
  assert.equal(RESUME_HOLD_SECONDS, 1.0);
  const ctrl = new UnifiedInputController();

  ctrl.applyGestureAction(ACTION_RESUME);

  // Strictly ignored during active gameplay ('playing')
  let sig = ctrl.stepSystemGestures(1.2, 'playing');
  assert.equal(sig.triggerResume, false);
  assert.equal(sig.resumeHoldProgress, 0);

  // Holding 0.5s on title screen ('title') fills progress to ~50% without triggering early
  sig = ctrl.stepSystemGestures(0.5, 'title');
  assert.equal(sig.triggerResume, false);
  assert.ok(sig.resumeHoldProgress >= 0.49 && sig.resumeHoldProgress <= 0.51);

  // Holding remaining 0.5s reaches 1.0s and triggers start once, latched until released
  sig = ctrl.stepSystemGestures(RESUME_HOLD_SECONDS - 0.5, 'title');
  assert.equal(sig.triggerResume, true);
  sig = ctrl.stepSystemGestures(1.0, 'title');
  assert.equal(sig.triggerResume, false);

  // Release before testing 'paused'
  ctrl.applyGestureAction(ACTION_RUN);
  ctrl.stepSystemGestures(0.5, 'paused');
  ctrl.applyGestureAction(ACTION_RESUME);

  // Holding 0.5s during 'paused' fills progress to ~50% without triggering early
  sig = ctrl.stepSystemGestures(0.5, 'paused');
  assert.equal(sig.triggerResume, false);
  assert.ok(sig.resumeHoldProgress >= 0.49 && sig.resumeHoldProgress <= 0.51);

  // Holding remaining 0.5s reaches 1.0s and triggers resume once
  sig = ctrl.stepSystemGestures(RESUME_HOLD_SECONDS - 0.5, 'paused');
  assert.equal(sig.triggerResume, true);

  // Latched until released
  sig = ctrl.stepSystemGestures(1.0, 'paused');
  assert.equal(sig.triggerResume, false);

  // Release then hold 1s during 'gameover' -> triggers restart!
  ctrl.applyGestureAction(ACTION_RUN);
  ctrl.stepSystemGestures(0.5, 'gameover');
  ctrl.applyGestureAction(ACTION_RESUME);
  sig = ctrl.stepSystemGestures(0.5, 'gameover');
  assert.equal(sig.triggerResume, false);
  assert.ok(sig.resumeHoldProgress >= 0.49 && sig.resumeHoldProgress <= 0.51);
  sig = ctrl.stepSystemGestures(0.5, 'gameover');
  assert.equal(sig.triggerResume, true);

  // Release then hold 1s during 'victory' -> triggers Next Level / Play Again!
  ctrl.applyGestureAction(ACTION_RUN);
  ctrl.stepSystemGestures(0.5, 'victory');
  ctrl.applyGestureAction(ACTION_RESUME);
  sig = ctrl.stepSystemGestures(0.5, 'victory');
  assert.equal(sig.triggerResume, false);
  assert.ok(sig.resumeHoldProgress >= 0.49 && sig.resumeHoldProgress <= 0.51);
  sig = ctrl.stepSystemGestures(0.5, 'victory');
  assert.equal(sig.triggerResume, true);
});

test('continuousJumpHold option enables held 1-finger ground hops while keeping double_jump edge-triggered', () => {
  const ctrl = new UnifiedInputController({ continuousJumpHold: true });

  ctrl.applyGestureAction(ACTION_JUMP);
  let cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, true);
  assert.equal(cmd.jumpHeld, true);

  ctrl.applyGestureAction(ACTION_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.jumpHeld, true);

  ctrl.applyGestureAction(ACTION_RUN);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpHeld, false);
});

test('keyboard input handles Jump, Double Jump, Duck (ArrowDown/KeyS), ignores repeat, and clears cleanly', () => {
  const ctrl = new UnifiedInputController();

  ctrl.onKeyDown('Space', false);
  let cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, true);

  // Key repeat while held must not re-fire
  ctrl.onKeyDown('Space', true);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);

  // W triggers double jump
  ctrl.onKeyDown('KeyW', false);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpPressed, true);

  // ArrowDown / KeyS holds duck
  ctrl.onKeyDown('ArrowDown', false);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.duckHeld, true);
  ctrl.onKeyUp('ArrowDown');
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.duckHeld, false);

  // clearAll resets pending edges and held state
  ctrl.onKeyDown('KeyS', false);
  ctrl.onKeyDown('ArrowUp', false);
  ctrl.clearAll();
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.jumpPressed, false);
  assert.equal(cmd.doubleJumpPressed, false);
  assert.equal(cmd.duckHeld, false);
  assert.equal(cmd.firePressed, false);
});

test('Kamehameha [F] triggers via F/K/D/ArrowRight and triggerFire only (not activated by gestures 0..5)', () => {
  const ctrl = new UnifiedInputController();

  for (const key of ['KeyF', 'KeyK', 'KeyD', 'ArrowRight']) {
    ctrl.onKeyDown(key, false);
    const cmd = ctrl.consumeFrameCommand();
    assert.equal(cmd.firePressed, true, `${key} should trigger firePressed`);
    ctrl.onKeyDown(key, true);
    assert.equal(ctrl.consumeFrameCommand().firePressed, false, 'Key repeat must not re-fire');
    ctrl.onKeyUp(key);
  }

  for (const action of [
    ACTION_RUN,
    ACTION_JUMP,
    ACTION_DOUBLE_JUMP,
    ACTION_DUCK,
    ACTION_PAUSE,
    ACTION_RESUME,
  ] as const) {
    ctrl.applyGestureAction(action);
    assert.equal(ctrl.consumeFrameCommand().firePressed, false, `Gesture ${action} must NOT trigger [F]`);
  }

  ctrl.triggerFire();
  assert.equal(ctrl.consumeFrameCommand().firePressed, true);
  assert.equal(ctrl.consumeFrameCommand().firePressed, false);
});

test('Hollow Purple [Q] triggers via KeyQ, HUD button, and thumbs-up without misfiring after resume', () => {
  const ctrl = new UnifiedInputController();

  // Gestures 0..4 never activate hollowPurplePressed
  for (const action of [
    ACTION_RUN,
    ACTION_JUMP,
    ACTION_DOUBLE_JUMP,
    ACTION_DUCK,
    ACTION_PAUSE,
  ] as const) {
    ctrl.applyGestureAction(action);
    const cmd = ctrl.consumeFrameCommand();
    assert.equal(cmd.hollowPurplePressed, false, `Gesture ${action} must NOT trigger Hollow Purple`);
  }

  // Thumbs-up held to resume from pause must NOT accidentally fire [Q] once gameplay resumes
  ctrl.applyGestureAction(ACTION_RESUME);
  const sig = ctrl.stepSystemGestures(RESUME_HOLD_SECONDS, 'paused');
  assert.equal(sig.triggerResume, true);
  ctrl.clearAll(); // mimics handleResume()
  ctrl.applyGestureAction(ACTION_RESUME); // user still holding thumb up on first playing frame
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false, 'Held resume thumb must not misfire [Q]');

  // After lowering thumb and flashing thumbs-up intentionally during play -> triggers [Q]!
  ctrl.applyGestureAction(ACTION_RUN);
  ctrl.consumeFrameCommand();
  ctrl.applyGestureAction(ACTION_RESUME);
  const thumbQ = ctrl.consumeFrameCommand();
  assert.equal(thumbQ.hollowPurplePressed, true, 'Fresh thumbs-up during play triggers [Q]');
  assert.equal(thumbQ.firePressed, false, 'Thumbs-up must NOT trigger [F]');

  // Holding thumbs-up on subsequent frames does not spam [Q]
  ctrl.applyGestureAction(ACTION_RESUME);
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false);

  // KeyQ triggers Hollow Purple once, ignores key repeat & held state, and does not trigger Kamehameha
  ctrl.onKeyDown('KeyQ', false);
  const qCmd = ctrl.consumeFrameCommand();
  assert.equal(qCmd.hollowPurplePressed, true, 'KeyQ should trigger hollowPurplePressed');
  assert.equal(qCmd.firePressed, false, 'KeyQ must NOT trigger Kamehameha firePressed');
  ctrl.onKeyDown('KeyQ', true);
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false, 'KeyQ repeat must not re-fire');
  ctrl.onKeyDown('KeyQ', false);
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false, 'Held KeyQ must not re-fire before keyup');
  ctrl.onKeyUp('KeyQ');

  // Triggering via HUD button sets hollowPurplePressed once and auto-clears
  ctrl.triggerHollowPurple();
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, true);
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false);

  // clearAll cancels pending KeyQ / button press
  ctrl.onKeyDown('KeyQ', false);
  ctrl.clearAll();
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, false);
});

test('Invincibility triggers via KeyB or triggerInvincible HUD button, edge-triggered, ignores repeat, and clears on clearAll; legacy KeyU is unbound', () => {
  const ctrl = new UnifiedInputController();

  // Legacy KeyU (removed Bom Vĩ Thú) must not trigger any skill
  ctrl.onKeyDown('KeyU', false);
  const uCmd = ctrl.consumeFrameCommand();
  assert.equal(uCmd.firePressed, false);
  assert.equal(uCmd.hollowPurplePressed, false);
  assert.equal(uCmd.invinciblePressed, false);
  ctrl.onKeyUp('KeyU');

  ctrl.onKeyDown('KeyB', false);
  const bCmd = ctrl.consumeFrameCommand();
  assert.equal(bCmd.invinciblePressed, true, 'KeyB should trigger invinciblePressed');
  assert.equal(bCmd.firePressed, false);
  assert.equal(bCmd.hollowPurplePressed, false);

  ctrl.onKeyDown('KeyB', true);
  assert.equal(ctrl.consumeFrameCommand().invinciblePressed, false, 'KeyB repeat must not re-fire');
  ctrl.onKeyUp('KeyB');

  ctrl.triggerInvincible();
  assert.equal(ctrl.consumeFrameCommand().invinciblePressed, true);
  assert.equal(ctrl.consumeFrameCommand().invinciblePressed, false);

  ctrl.onKeyDown('KeyB', false);
  ctrl.clearAll();
  assert.equal(ctrl.consumeFrameCommand().invinciblePressed, false);
});

test('FastGestureFilter achieves zero-frame delay on clear gestures and preserves duck across single blur frame', () => {
  const filter = new FastGestureFilter();
  const ctrl = new UnifiedInputController({ continuousJumpHold: false });

  // Frame 1: 1 ngón at 75% triggers jump IMMEDIATELY on frame 1 (0 extra frames!)
  let action = filter.update(true, ACTION_JUMP, 0.75);
  assert.equal(action, ACTION_JUMP);
  ctrl.applyGestureAction(action);
  assert.equal(ctrl.consumeFrameCommand().jumpPressed, true);

  // Frame 2: instant release back to run at 65%
  action = filter.update(true, ACTION_RUN, 0.65);
  assert.equal(action, ACTION_RUN);
  ctrl.applyGestureAction(action);
  assert.equal(ctrl.consumeFrameCommand().jumpPressed, false);

  // Frame 3: consecutive rapid jump triggers IMMEDIATELY on frame 1 again
  action = filter.update(true, ACTION_JUMP, 0.78);
  assert.equal(action, ACTION_JUMP);
  ctrl.applyGestureAction(action);
  assert.equal(ctrl.consumeFrameCommand().jumpPressed, true);

  // Instant double jump on frame 1
  action = filter.update(true, ACTION_DOUBLE_JUMP, 0.74);
  assert.equal(action, ACTION_DOUBLE_JUMP);
  ctrl.applyGestureAction(action);
  assert.equal(ctrl.consumeFrameCommand().doubleJumpPressed, true);

  // Instant duck on frame 1
  action = filter.update(true, ACTION_DUCK, 0.72);
  assert.equal(action, ACTION_DUCK);

  // Single blurry low-confidence frame while ducking does NOT accidentally drop duck
  action = filter.update(true, ACTION_RUN, 0.42);
  assert.equal(action, ACTION_DUCK);

  // Hand leaving camera view immediately resets to run on frame 1
  action = filter.update(false, ACTION_RUN, 0);
  assert.equal(action, ACTION_RUN);

  // Thumbs-up [Q] ult triggers on frame 1 at >=76%
  action = filter.update(true, ACTION_RESUME, 0.80);
  assert.equal(action, ACTION_RESUME);
  ctrl.applyGestureAction(action);
  assert.equal(ctrl.consumeFrameCommand().hollowPurplePressed, true);
});

test('Left-hand mode horizontally inverts the AI inference frame and matches physical Left hand identically to Right-hand model', () => {
  // Right-hand mode mirrors raw video -> physical Right hand appears as photo-Left to MediaPipe
  assert.equal(shouldMirrorInferFrame('Right'), true);
  assert.equal(isTargetControlHand('Left', 'Right'), true);
  assert.equal(isTargetControlHand('Right', 'Right'), false);

  // Left-hand mode un-mirrors raw video (horizontally inverted vs Right mode) -> physical Left hand ALSO appears as photo-Left to MediaPipe
  assert.equal(shouldMirrorInferFrame('Left'), false);
  assert.equal(isTargetControlHand('Left', 'Left'), true);
  assert.equal(isTargetControlHand('Right', 'Left'), false);
});

test('continuousDoubleJumpHold and continuousSkillHold enable seamless repeating holds with independent on/off toggles', () => {
  const ctrl = new UnifiedInputController({
    continuousJumpHold: false,
    continuousDoubleJumpHold: true,
    continuousSkillHold: true,
  });

  // Holding 2 ngón emits doubleJumpPressed on frame 1 and doubleJumpHeld on every held frame
  ctrl.applyGestureAction(ACTION_DOUBLE_JUMP);
  let cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpPressed, true);
  assert.equal(cmd.doubleJumpHeld, true);

  ctrl.applyGestureAction(ACTION_DOUBLE_JUMP);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpPressed, false);
  assert.equal(cmd.doubleJumpHeld, true);

  // Turning off continuousDoubleJumpHold immediately disables doubleJumpHeld
  ctrl.setContinuousDoubleJumpHold(false);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpHeld, false);

  // Turning back on immediately re-enables doubleJumpHeld
  ctrl.setContinuousDoubleJumpHold(true);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpHeld, true);

  // Releasing to run clears doubleJumpHeld immediately
  ctrl.applyGestureAction(ACTION_RUN);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.doubleJumpHeld, false);

  // Thumbs-up held to resume from pause must STILL NOT misfire continuous [Q] until thumb released
  ctrl.applyGestureAction(ACTION_RESUME);
  const sig = ctrl.stepSystemGestures(RESUME_HOLD_SECONDS, 'paused');
  assert.equal(sig.triggerResume, true);
  ctrl.clearAll();
  ctrl.applyGestureAction(ACTION_RESUME);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.hollowPurplePressed, false);
  assert.equal(cmd.hollowPurpleHeld, false);

  // After lowering thumb and holding thumbs-up during gameplay -> continuous hollowPurpleHeld stays active
  ctrl.applyGestureAction(ACTION_RUN);
  ctrl.consumeFrameCommand();
  ctrl.applyGestureAction(ACTION_RESUME);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.hollowPurplePressed, true);
  assert.equal(cmd.hollowPurpleHeld, true);

  ctrl.applyGestureAction(ACTION_RESUME);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.hollowPurplePressed, false);
  assert.equal(cmd.hollowPurpleHeld, true);

  // Turning off continuousSkillHold disables hollowPurpleHeld immediately
  ctrl.setContinuousSkillHold(false);
  cmd = ctrl.consumeFrameCommand();
  assert.equal(cmd.hollowPurpleHeld, false);
});




