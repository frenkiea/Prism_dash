import type { GamePhase, GestureActionCode, GestureActionName } from './types';

export const ACTION_RUN: GestureActionCode = 0;
export const ACTION_JUMP: GestureActionCode = 1;
export const ACTION_DOUBLE_JUMP: GestureActionCode = 2;
export const ACTION_DUCK: GestureActionCode = 3;
export const ACTION_PAUSE: GestureActionCode = 4;
export const ACTION_RESUME: GestureActionCode = 5;

export const GESTURE_ACTION_NAMES: readonly GestureActionName[] = [
  'run',
  'jump',
  'double_jump',
  'duck',
  'pause',
  'resume',
] as const;

export const GESTURE_CLASS_NAMES = [
  'Chạy',
  '1 ngón',
  '2 ngón',
  'Xòe tay',
  'Ngón cái xuống',
  'Ngón cái lên',
] as const;

/** Required hold time (seconds) for thumbs-down gesture to trigger Pause */
export const PAUSE_HOLD_SECONDS = 1.0;

/** Required hold time (seconds) for thumbs-up gesture to trigger Resume / Play Again with visible 1s progress bar */
export const RESUME_HOLD_SECONDS = 1.0;

/** Required hold time (seconds) per gesture during Khởi động tay warm-up */
export const WARMUP_HOLD_SECONDS = 0.65;

export interface WarmupStepDef {
  action: GestureActionCode;
  title: string;
  hint: string;
  emoji: string;
  color: string;
}

export const WARMUP_STEPS: readonly WarmupStepDef[] = [
  {
    action: ACTION_JUMP,
    title: 'Giơ 1 ngón trỏ',
    hint: 'Nhảy 1 lần',
    emoji: '☝',
    color: '#00f0ff',
  },
  {
    action: ACTION_DOUBLE_JUMP,
    title: 'Giơ 2 ngón',
    hint: 'Nhảy 2 lần',
    emoji: '✌',
    color: '#ffb800',
  },
  {
    action: ACTION_DUCK,
    title: 'Xòe cả bàn tay',
    hint: 'Lép xuống',
    emoji: '✋',
    color: '#e85cff',
  },
  {
    action: ACTION_PAUSE,
    title: 'Ngón cái chỉ xuống',
    hint: 'Tạm dừng (giữ 1s)',
    emoji: '👎',
    color: '#ff4d6d',
  },
  {
    action: ACTION_RESUME,
    title: 'Ngón cái chỉ lên',
    hint: 'Chơi / tiếp tục',
    emoji: '👍',
    color: '#a3e635',
  },
] as const;

export interface InputCommand {
  jumpPressed: boolean;
  doubleJumpPressed: boolean;
  jumpHeld: boolean;
  doubleJumpHeld?: boolean;
  duckHeld: boolean;
  firePressed?: boolean;
  hollowPurplePressed?: boolean;
  hollowPurpleHeld?: boolean;
  invinciblePressed?: boolean;
  activeGestureAction: GestureActionCode;
  activeGestureName: GestureActionName;
}

export interface SystemGestureSignal {
  /** True on the exact frame pause should trigger (after holding thumbs-down ~1s while playing) */
  triggerPause: boolean;
  /** True on the exact frame resume/start/restart should trigger (after holding thumbs-up on title, paused, gameover, or victory) */
  triggerResume: boolean;
  /** 0..1 progress of holding thumbs-down to pause while playing */
  pauseHoldProgress: number;
  /** 0..1 progress of holding thumbs-up to start/resume/restart on title, paused, gameover, or victory */
  resumeHoldProgress: number;
}

export interface GestureControllerOptions {
  /**
   * When true, holding "1 ngón" (ACTION_JUMP) continuously requests ground jumps on landing.
   * When false (default), each jump requires a fresh gesture transition (edge-triggered).
   */
  continuousJumpHold?: boolean;
  /**
   * When true, holding "2 ngón" (ACTION_DOUBLE_JUMP) continuously performs 2-stage double jumps on landing.
   * When false (default), each double jump requires a fresh gesture transition (edge-triggered).
   */
  continuousDoubleJumpHold?: boolean;
  /**
   * When true, holding "👍 Ngón cái lên" (ACTION_RESUME during play) continuously fires [Q] whenever ready.
   * Still blocked until thumb release immediately after resuming from pause/menu.
   */
  continuousSkillHold?: boolean;
}

/**
 * Pure decoupled controller unifying V2 6-class GestureBrain outputs
 * (0=run, 1=jump, 2=double_jump, 3=duck, 4=pause, 5=resume)
 * and keyboard/pointer inputs into crisp gameplay + system commands.
 */
export class UnifiedInputController {
  private prevGestureAction: GestureActionCode = ACTION_RUN;
  private currentGestureAction: GestureActionCode = ACTION_RUN;
  private keysHeld = new Set<string>();
  private pointerDown = false;
  private pendingJump = false;
  private pendingDoubleJump = false;
  private pendingFire = false;
  private pendingHollowPurple = false;
  private pendingInvincible = false;
  private continuousJumpHold: boolean;
  private continuousDoubleJumpHold: boolean;
  private continuousSkillHold: boolean;

  // Hold timers for thumbs-down (Pause ~1s) and thumbs-up (Resume when paused/gameover)
  private pauseHoldTimer = 0;
  private pauseLatched = false;
  private resumeHoldTimer = 0;
  private resumeLatched = false;
  private blockUltUntilThumbRelease = false;

  constructor(options: GestureControllerOptions = {}) {
    this.continuousJumpHold = options.continuousJumpHold ?? false;
    this.continuousDoubleJumpHold = options.continuousDoubleJumpHold ?? false;
    this.continuousSkillHold = options.continuousSkillHold ?? false;
  }

  public setContinuousJumpHold(enabled: boolean): void {
    this.continuousJumpHold = enabled;
  }

  public getContinuousJumpHold(): boolean {
    return this.continuousJumpHold;
  }

  public setContinuousDoubleJumpHold(enabled: boolean): void {
    this.continuousDoubleJumpHold = enabled;
  }

  public getContinuousDoubleJumpHold(): boolean {
    return this.continuousDoubleJumpHold;
  }

  public setContinuousSkillHold(enabled: boolean): void {
    this.continuousSkillHold = enabled;
  }

  public getContinuousSkillHold(): boolean {
    return this.continuousSkillHold;
  }

  /**
   * Feed a new filtered action from V2 GestureBrain:
   * 0 = run (Tay thả lỏng / nắm tay / không thấy tay phải)
   * 1 = jump (1 ngón)
   * 2 = double_jump (2 ngón)
   * 3 = duck (Xòe cả bàn tay)
   * 4 = pause (Ngón cái chỉ xuống, giữ ~1s)
   * 5 = resume (Ngón cái chỉ lên, chỉ nhận khi tạm dừng hoặc đã thua)
   */
  public applyGestureAction(action: GestureActionCode): void {
    this.currentGestureAction = action;
    if (action !== ACTION_RESUME) {
      this.blockUltUntilThumbRelease = false;
    }
    if (action !== this.prevGestureAction) {
      if (action === ACTION_JUMP) {
        this.pendingJump = true;
      } else if (action === ACTION_DOUBLE_JUMP) {
        this.pendingDoubleJump = true;
      } else if (action === ACTION_RESUME && !this.blockUltUntilThumbRelease) {
        this.pendingHollowPurple = true;
      }
      this.prevGestureAction = action;
    }
  }

  /**
   * Evaluates hold-based system gestures (Pause & Resume) for the current frame.
   * - Pause (ACTION_PAUSE = 4): only active during 'playing', requires holding ~1.0s.
   * - Resume (ACTION_RESUME = 5): ONLY accepted when 'paused' or 'gameover' (per V2 spec!).
   */
  public stepSystemGestures(dt: number, phase: GamePhase): SystemGestureSignal {
    let triggerPause = false;
    let triggerResume = false;

    // 1. Thumbs down (ACTION_PAUSE) -> hold ~1s while playing
    if (phase === 'playing' && this.currentGestureAction === ACTION_PAUSE) {
      if (!this.pauseLatched) {
        this.pauseHoldTimer = Math.min(PAUSE_HOLD_SECONDS, this.pauseHoldTimer + dt);
        if (this.pauseHoldTimer >= PAUSE_HOLD_SECONDS) {
          triggerPause = true;
          this.pauseLatched = true;
          this.pauseHoldTimer = 0;
        }
      }
    } else {
      this.pauseHoldTimer = Math.max(0, this.pauseHoldTimer - dt * 3);
      if (this.currentGestureAction !== ACTION_PAUSE) {
        this.pauseLatched = false;
      }
    }

    // 2. Thumbs up (ACTION_RESUME) -> hold ~1s on title, paused, gameover, or victory (strictly ignored during 'playing')
    const canResumeByGesture =
      phase === 'title' || phase === 'paused' || phase === 'gameover' || phase === 'victory';
    if (canResumeByGesture && this.currentGestureAction === ACTION_RESUME) {
      if (!this.resumeLatched) {
        this.resumeHoldTimer = Math.min(RESUME_HOLD_SECONDS, this.resumeHoldTimer + dt);
        if (this.resumeHoldTimer >= RESUME_HOLD_SECONDS) {
          triggerResume = true;
          this.resumeLatched = true;
          this.blockUltUntilThumbRelease = true;
          this.resumeHoldTimer = 0;
        }
      }
    } else {
      this.resumeHoldTimer = canResumeByGesture
        ? Math.max(0, this.resumeHoldTimer - dt * 3)
        : 0;
      if (this.currentGestureAction !== ACTION_RESUME) {
        this.resumeLatched = false;
      }
    }

    return {
      triggerPause,
      triggerResume,
      pauseHoldProgress:
        phase === 'playing' ? Math.max(0, Math.min(1, this.pauseHoldTimer / PAUSE_HOLD_SECONDS)) : 0,
      resumeHoldProgress: canResumeByGesture
        ? Math.max(0, Math.min(1, this.resumeHoldTimer / RESUME_HOLD_SECONDS))
        : 0,
    };
  }

  /** Trigger a keyboard press (ignores auto-repeat events). */
  public onKeyDown(code: string, repeat = false): void {
    if (repeat) return;
    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);
    if (wasHeld) return;

    if (code === 'Space' || code === 'ArrowUp') {
      this.pendingJump = true;
    } else if (
      code === 'KeyW' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'KeyX' ||
      code === 'KeyE'
    ) {
      this.pendingDoubleJump = true;
    } else if (
      code === 'KeyF' ||
      code === 'KeyK' ||
      code === 'KeyD' ||
      code === 'ArrowRight'
    ) {
      this.pendingFire = true;
    } else if (code === 'KeyQ') {
      this.pendingHollowPurple = true;
    } else if (code === 'KeyB') {
      // 10s Invincibility shield when Energy Bar is 100% full (B = Bất tử)
      this.pendingInvincible = true;
    }
  }

  public onKeyUp(code: string): void {
    this.keysHeld.delete(code);
  }

  public onPointerDown(isDoubleJumpZone = false): void {
    this.pointerDown = true;
    if (isDoubleJumpZone) {
      this.pendingDoubleJump = true;
    } else {
      this.pendingJump = true;
    }
  }

  public onPointerUp(): void {
    this.pointerDown = false;
  }

  /** Trigger a one-shot Kamehameha shot (e.g. from HUD fire button). */
  public triggerFire(): void {
    this.pendingFire = true;
  }

  /** Trigger a one-shot Hollow Purple (Hư Thức: Tử) via HUD button, KeyQ, or thumbs-up gesture. */
  public triggerHollowPurple(): void {
    this.pendingHollowPurple = true;
  }

  /** Activate 10s Invincibility when Energy Bar on the right is 100% charged (button or KeyB). */
  public triggerInvincible(): void {
    this.pendingInvincible = true;
  }

  /** Clear all held keys and pending edges (call on state transitions and window blur). */
  public clearAll(): void {
    this.keysHeld.clear();
    this.pointerDown = false;
    this.pendingJump = false;
    this.pendingDoubleJump = false;
    this.pendingFire = false;
    this.pendingHollowPurple = false;
    this.pendingInvincible = false;
    this.pauseHoldTimer = 0;
    this.resumeHoldTimer = 0;
    this.prevGestureAction = ACTION_RUN;
    this.currentGestureAction = ACTION_RUN;
  }

  /** Consume one simulation tick's gameplay input command. */
  public consumeFrameCommand(): InputCommand {
    const jumpHeld =
      (this.continuousJumpHold && this.currentGestureAction === ACTION_JUMP) ||
      (this.continuousJumpHold &&
        (this.keysHeld.has('Space') || this.keysHeld.has('ArrowUp') || this.pointerDown));

    const doubleJumpHeld =
      (this.continuousDoubleJumpHold && this.currentGestureAction === ACTION_DOUBLE_JUMP) ||
      (this.continuousDoubleJumpHold &&
        (this.keysHeld.has('KeyW') ||
          this.keysHeld.has('ShiftLeft') ||
          this.keysHeld.has('ShiftRight') ||
          this.keysHeld.has('KeyX') ||
          this.keysHeld.has('KeyE')));

    const hollowPurpleHeld =
      (this.continuousSkillHold &&
        this.currentGestureAction === ACTION_RESUME &&
        !this.blockUltUntilThumbRelease) ||
      (this.continuousSkillHold && this.keysHeld.has('KeyQ'));

    const duckHeld =
      this.currentGestureAction === ACTION_DUCK ||
      this.keysHeld.has('ArrowDown') ||
      this.keysHeld.has('KeyS') ||
      this.keysHeld.has('ControlLeft');

    const cmd: InputCommand = {
      jumpPressed: this.pendingJump,
      doubleJumpPressed: this.pendingDoubleJump,
      jumpHeld,
      doubleJumpHeld,
      duckHeld,
      firePressed: this.pendingFire,
      hollowPurplePressed: this.pendingHollowPurple,
      hollowPurpleHeld,
      invinciblePressed: this.pendingInvincible,
      activeGestureAction: this.currentGestureAction,
      activeGestureName: GESTURE_ACTION_NAMES[this.currentGestureAction] ?? 'run',
    };

    this.pendingJump = false;
    this.pendingDoubleJump = false;
    this.pendingFire = false;
    this.pendingHollowPurple = false;
    this.pendingInvincible = false;
    return cmd;
  }
}
