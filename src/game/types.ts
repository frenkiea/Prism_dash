export type GamePhase = 'title' | 'warmup' | 'playing' | 'paused' | 'gameover' | 'victory';

export type GestureActionCode = 0 | 1 | 2 | 3 | 4 | 5;
export type GestureActionName = 'run' | 'jump' | 'double_jump' | 'duck' | 'pause' | 'resume';

export interface HandLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface GestureBrainState {
  ready: boolean;
  handFound: boolean;
  className: string;
  classIndex: number;
  confidence: number;
  probabilities: number[];
  action: GestureActionCode;
  actionName: GestureActionName;
  landmarks: HandLandmark[] | null;
}

export interface GestureBrainAPI {
  start: (options?: { onUpdate?: (state: GestureBrainState) => void }) => Promise<void>;
  stop: () => void;
  getState: () => GestureBrainState;
  getCameraCanvas: () => HTMLCanvasElement;
  ACTION_RUN: 0;
  ACTION_JUMP: 1;
  ACTION_DOUBLE_JUMP: 2;
  ACTION_DUCK: 3;
  ACTION_PAUSE: 4;
  ACTION_RESUME: 5;
  CLASS_NAMES: string[];
}

declare global {
  interface Window {
    GestureBrain?: GestureBrainAPI;
    GESTURE_WEIGHTS?: Record<string, unknown>;
  }
}

export interface BiomePalette {
  id: string;
  name: string;
  skyTop: string;
  skyBottom: string;
  horizonGlow: string;
  mountainFar: string;
  mountainNear: string;
  groundFill: string;
  groundLine: string;
  gridLine: string;
  accentPrimary: string;
  accentSecondary: string;
  hazardCore: string;
  hazardEdge: string;
  blockFill: string;
  blockBorder: string;
}

export type CharacterSkinVariant =
  | 'adam'
  | 'eva'
  | 'brawler'
  | 'miner'
  | 'plumber'
  | 'luffy'
  | 'cyber_agent'
  | 'naruto'
  | 'ninja'
  | 'ichigo'
  | 'gold_knight'
  | 'gojo'
  | 'goku'
  | 'vegeta'
  | 'eren'
  | 'armin'
  | 'prism_king';

export type SkinRarity = 'Mặc định' | 'Phổ thông' | 'Hiếm' | 'Sử thi' | 'Huyền thoại';

export type BeamVfxStyle =
  | 'beam'
  | 'prism_beam'
  | 'ki_blast_volley'
  | 'plasma_bolts'
  | 'fireball_volley'
  | 'rubber_punch'
  | 'brawler_flurry'
  | 'rasengan_stream'
  | 'crescent_slash'
  | 'pickaxe_spin'
  | 'shuriken_volley'
  | 'red_reversal'
  | 'odm_slash';

export type UltVfxStyle =
  | 'hollow_purple'
  | 'mega_beam'
  | 'prism_mega_beam'
  | 'haki_fist'
  | 'brawler_fist'
  | 'spirit_bomb'
  | 'rasenshuriken'
  | 'shadow_shuriken'
  | 'mugetsu_slash'
  | 'fire_star_orb'
  | 'diamond_quake'
  | 'titan_explosion';

export interface SkinSkillKit {
  /** [F] 3-bullet 20m skill name & procedural visual style */
  beamName: string;
  beamShort: string;
  beamStyle: BeamVfxStyle;
  beamColor: string;
  beamOuter: string;
  beamGlowRgba: string;
  /** [Q] 5-bullet 60m giant ultimate skill name & procedural visual style */
  orbName: string;
  orbShort: string;
  ultStyle: UltVfxStyle;
  orbChargeText: string;
  orbColor: string;
  orbOuter: string;
  orbCoreTint: string;
  /** Whether to show Gojo's Six Eyes cut-in when launching [Q] */
  showGojoCutIn?: boolean;
  /** [B] 10-second invincibility transformation name */
  formName: string;
  formShort: string;
  formColor: string;
  formAuraHex: string;
}

export interface CubeSkin {
  id: string;
  name: string;
  /** Short category / franchise line displayed in cyan under name (e.g. "Dragon Ball · Bộ Kỹ Năng Riêng") */
  subtitle: string;
  /** Descriptive flavor text shown inside the Túi Đồ skin card */
  description: string;
  rarity: SkinRarity;
  price: number;
  defaultUnlocked: boolean;
  variant: CharacterSkinVariant;
  primary: string;
  secondary: string;
  glow: string;
  /** Optional anime signature skill kit re-theming [F], [Q], and [B] visuals & names */
  skills?: SkinSkillKit;
  /** Crisp cartoon pixel-art palette */
  palette: {
    skin: string;
    skinShade: string;
    hair: string;
    hairShade: string;
    top: string;
    topShade: string;
    accent: string;
    bottom: string;
    bottomShade: string;
    shoes: string;
    eye: string;
    prop?: string;
    prop2?: string;
  };
}

export type CharacterSkin = CubeSkin;

export type ObstacleKind =
  | 'spike'
  | 'double_spike'
  | 'triple_spike'
  | 'tall_spike'
  | 'block'
  | 'moving_platform'
  | 'sawblade'
  | 'overhead_beam'
  | 'pit'
  | 'jump_pad'
  | 'jump_orb'
  | 'portal'
  | 'coin'
  | 'energy'
  | 'ammo'
  | 'signpost';

export type SignpostHint = 'run' | 'jump' | 'double_jump' | 'duck';

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  /** World X left coordinate (px) */
  x: number;
  /** World Y bottom coordinate relative to ground (0 = on ground, positive = up) */
  y: number;
  /** Width in world px */
  w: number;
  /** Height in world px */
  h: number;
  /** Optional oscillation amplitude in Y (for sawblade or moving_platform) */
  moveAmpY?: number;
  /** Optional oscillation speed in rad/s */
  moveSpeed?: number;
  /** Phase offset in radians */
  movePhase?: number;
  /** Optional portal target biome index */
  targetBiome?: number;
  /** Optional portal speed multiplier */
  targetSpeed?: number;
  /** Optional world signpost hint */
  hint?: SignpostHint;
  /** Runtime state: whether coin/ammo collected or orb/portal triggered */
  consumed?: boolean;
  /** Runtime state: whether obstacle was shattered by Kamehameha / Hollow Purple */
  destroyed?: boolean;
  /** Runtime state: whether a pit chasm was sealed with protective ground under ultimate skill */
  bridged?: boolean;
  /** Simulation time (s) when protective ground bridge started rising */
  bridgedAt?: number;
  /** Visual style of constructed protective earth bridge */
  bridgeStyle?: 'purple';
}

export type TitanBeamSkillMode =
  | 'colossal_stomp'
  | 'warhammer_spikes'
  | 'founding_stampede';

export interface KamehamehaState {
  active: boolean;
  /** World X left origin (tracks player's front edge) */
  x: number;
  /** World Y center of the blast (tracks player's vertical center) */
  y: number;
  /** Current reach length in world px */
  length: number;
  /** Maximum reach length in world px (20m) */
  maxRangePx: number;
  /** Elapsed time since ignition (s) */
  elapsed: number;
  /** Total visual duration (s) */
  duration: number;
  /** Active damage window duration (s) */
  activeDuration: number;
  /** Obstacles shattered during this blast */
  destroyedCount: number;
  /** Transformed Titan [F] override for Eren & Armin */
  titanSkillMode?: TitanBeamSkillMode;
}

export interface HollowPurpleState {
  active: boolean;
  /** Current phase: 'charge' (Blue + Red convergence) -> 'beam' (colossal flying sphere) -> 'fade' (implosion) */
  phase: 'charge' | 'beam' | 'fade';
  /** World X reference (tracks player front during charge, then locks to launchX on release) */
  x: number;
  /** World Y center reference */
  y: number;
  /** World X where the sphere detached and launched forward */
  launchX: number;
  /** Current world X center of the colossal flying purple sphere */
  orbX: number;
  /** Previous tick world X center of the sphere (for exact swept-circle collision) */
  prevOrbX: number;
  /** Current world Y center of the colossal flying purple sphere */
  orbY: number;
  /** Current forward distance reached from launchX in world px (up to 3x Kamehameha = 1440px = 60m) */
  length: number;
  /** Maximum forward travel reach in world px (60m) */
  maxRangePx: number;
  /** Solid sphere radius in world px (3x Kamehameha = 204px -> 408px diameter, 648px outer aura) */
  halfHeightPx: number;
  /** Elapsed time since cast started (s) */
  elapsed: number;
  /** Blue + Red convergence wind-up duration (s) */
  chargeDuration: number;
  /** Time when active flight erasure ends and implosion fade begins (s) */
  activeEnd: number;
  /** Total animation lifetime (s) */
  duration: number;
  /** Obstacles erased during this ultimate orb */
  destroyedCount: number;
  /** When true (non-Gojo ultimates like Vegeta's Final Flash), fires immediately at constant full giant width instead of expanding from a small apex */
  uniformScale?: boolean;
  /** When true (Eren Yeager's [Q]), detonates as a towering vertical transformation blast at launch spot instead of shooting 60m forward */
  isVerticalBlast?: boolean;
}

export interface LevelDefinition {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  difficulty: 'Dễ' | 'Trung Bình' | 'Khó' | 'Vô Tận';
  difficultyStars: number;
  bpm: number;
  baseSpeed: number;
  initialBiome: number;
  length: number;
  isEndless: boolean;
  obstacles: Obstacle[];
  totalCoins: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vy: number;
  size: number;
  /** Effective vertical hitbox height (44px normal, 22px while ducking) */
  height: number;
  ducking: boolean;
  rotation: number;
  angularVelocity: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  doubleJumpBufferTimer: number;
  airJumpAvailable: boolean;
  usedDoubleJump: boolean;
  airTime: number;
  pendingAutoDoubleJumpTimer: number;
  scaleX: number;
  scaleY: number;
  alive: boolean;
  deathReason: string;
  flashTimer: number;
}

export type GameEventType =
  | 'jump'
  | 'double_jump'
  | 'duck'
  | 'land'
  | 'pad'
  | 'orb'
  | 'coin'
  | 'energy'
  | 'invincible_start'
  | 'invincible_end'
  | 'ammo'
  | 'kamehameha'
  | 'hollow_purple_charge'
  | 'hollow_purple'
  | 'obstacle_destroy'
  | 'pit_bridge'
  | 'portal'
  | 'crash'
  | 'victory';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  w?: number;
  h?: number;
  color?: string;
  detail?: string;
}

export interface SimulationState {
  levelId: string;
  levelIndex: number;
  isEndless: boolean;
  isTraining?: boolean;
  /** True when the equipped skin uses a constant full-size [Q] ultimate instead of Gojo's expanding sphere */
  uniformUltimate?: boolean;
  /** True strictly when Eren Yeager skin is equipped (isolates Titan Tiến Công & Titan Thủy Tổ mechanics) */
  isErenSkin?: boolean;
  /** True strictly when Armin Arlert skin is equipped (isolates Titan Đại Hình [Q] & [B] mechanics) */
  isArminSkin?: boolean;
  /** Remaining invincibility duration (seconds) of [Q] Titan transformation (Eren Attack Titan / Armin Colossal Titan) */
  titanFormTimer?: number;
  /** Total duration (seconds) of [Q] Titan transformation */
  titanFormDuration?: number;
  time: number;
  speed: number;
  baseSpeed: number;
  speedMultiplier: number;
  biomeIndex: number;
  levelStartX: number;
  levelLength: number;
  levelsCleared: number;
  lastClearedLevelId?: string;
  progress: number;
  distanceMeters: number;
  coinsCollected: number;
  totalCoins: number;
  energy: number;
  maxEnergy: number;
  energyCollected: number;
  invincibleTimer: number;
  invincibleDuration: number;
  invincibleUsed: number;
  ammo: number;
  maxAmmo: number;
  ammoCollected: number;
  kamehamehaFired: number;
  hollowPurpleFired: number;
  obstaclesDestroyed: number;
  kamehameha: KamehamehaState | null;
  hollowPurple: HollowPurpleState | null;
  jumpsCount: number;
  doubleJumpsCount: number;
  player: PlayerState;
  obstacles: Obstacle[];
  endlessCursorX: number;
  endlessChunkCount: number;
  status: 'running' | 'crashed' | 'victory';
  crashTimer: number;
  hitstopTimer: number;
  shakeTrauma: number;
}

export interface RunSummary {
  levelId: string;
  levelName: string;
  isEndless: boolean;
  outcome: 'victory' | 'gameover';
  progress: number;
  bestProgress: number;
  distanceMeters: number;
  bestDistanceMeters: number;
  coinsCollected: number;
  totalCoins: number;
  energyCollected: number;
  invincibleUsed: number;
  kamehamehaFired: number;
  hollowPurpleFired: number;
  obstaclesDestroyed: number;
  attempts: number;
  deathReason: string;
  elapsedSeconds: number;
  doubleJumpsCount: number;
}
