import { useCallback, useEffect, useRef, useState } from 'react';
import { AILabModal } from './components/AILabModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { StatusModals } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { GameAudioEngine } from './game/audio';
import { UnifiedInputController } from './game/gestureController';
import {
  BIOMES,
  CUBE_SKINS,
  DEFAULT_UNLOCKED_SKIN_IDS,
  LEVELS,
  TRAINING_LEVEL,
} from './game/levels';
import {
  createSimulation,
  createTrainingSimulation,
  ENERGY_PER_ORB,
  INVINCIBLE_DURATION,
  stepSimulation,
  TRAINING_AMMO,
} from './game/physics';
import { PrismDashRenderer } from './game/renderer';
import {
  classifyCameraError,
  gestureBrainEngine,
  type CameraDeviceInfo,
  type CameraErrorInfo,
  type CameraStage,
  type ControlHand,
} from './game/robustGestureBrain';
import type {
  CubeSkin,
  GamePhase,
  RunSummary,
  SimulationState,
} from './game/types';

const STORAGE_BEST_KEY = 'prism_dash_ai_best_v1';
const STORAGE_SKIN_KEY = 'prism_dash_ai_skin_v1';
const STORAGE_WALLET_KEY = 'prism_dash_ai_wallet_v1';
const STORAGE_UNLOCKED_KEY = 'prism_dash_ai_unlocked_v1';
const STORAGE_HAND_KEY = 'prism_dash_ai_hand_v1';
const STORAGE_CONTINUOUS_KEY = 'prism_dash_ai_continuous_v1';
const SKIN_BY_ID = new Map<string, CubeSkin>(CUBE_SKINS.map((s) => [s.id, s]));

interface ContinuousHoldPrefs {
  jump: boolean;
  doubleJump: boolean;
  skill: boolean;
}

function loadContinuousPrefs(): ContinuousHoldPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_CONTINUOUS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          jump: Boolean(parsed.jump),
          doubleJump: parsed.doubleJump !== undefined ? Boolean(parsed.doubleJump) : true,
          skill: parsed.skill !== undefined ? Boolean(parsed.skill) : true,
        };
      }
    }
  } catch {
    // Ignore
  }
  return { jump: false, doubleJump: true, skill: true };
}

function saveContinuousPrefs(prefs: ContinuousHoldPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_CONTINUOUS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

function loadSavedHand(): ControlHand {
  try {
    const raw = window.localStorage.getItem(STORAGE_HAND_KEY);
    if (raw === 'Left' || raw === 'Right') return raw;
  } catch {
    // Ignore
  }
  return 'Right';
}

function loadBestRecords(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(STORAGE_BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBestRecords(records: Record<string, number>): void {
  try {
    window.localStorage.setItem(STORAGE_BEST_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

function loadWalletCoins(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_WALLET_KEY);
    if (!raw) return 0;
    const n = Math.floor(Number(raw));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveWalletCoins(coins: number): void {
  try {
    window.localStorage.setItem(STORAGE_WALLET_KEY, String(Math.max(0, Math.floor(coins))));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

function loadUnlockedSkins(): string[] {
  const validIds = new Set(CUBE_SKINS.map((s) => s.id));
  const result = new Set<string>(DEFAULT_UNLOCKED_SKIN_IDS);
  try {
    const raw = window.localStorage.getItem(STORAGE_UNLOCKED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === 'string' && validIds.has(id)) {
            result.add(id);
          }
        }
      }
    }
  } catch {
    // Ignore
  }
  return Array.from(result);
}

function saveUnlockedSkins(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_UNLOCKED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

function loadSavedSkin(unlockedIds: string[]): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_SKIN_KEY);
    if (raw && unlockedIds.includes(raw) && CUBE_SKINS.some((s) => s.id === raw)) {
      return raw;
    }
  } catch {
    // Ignore
  }
  return DEFAULT_UNLOCKED_SKIN_IDS[0] ?? CUBE_SKINS[0].id;
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('title');
  const [selectedLevelIndex, setSelectedLevelIndex] = useState<number>(0);
  const [unlockedSkinIds, setUnlockedSkinIds] = useState<string[]>(() => loadUnlockedSkins());
  const [selectedSkinId, setSelectedSkinId] = useState<string>(() =>
    loadSavedSkin(loadUnlockedSkins())
  );
  const [walletCoins, setWalletCoins] = useState<number>(() => loadWalletCoins());
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(false);
  const [bestRecords, setBestRecords] = useState<Record<string, number>>(() => loadBestRecords());
  const [attempts, setAttempts] = useState<number>(1);
  const [coinsCollected, setCoinsCollected] = useState<number>(0);
  const [runTotalCoins, setRunTotalCoins] = useState<number>(LEVELS[0].totalCoins);
  const [ammo, setAmmo] = useState<number>(0);
  const [energyOrbs, setEnergyOrbs] = useState<number>(0);
  const [energyReady, setEnergyReady] = useState<boolean>(false);
  const [invincibleActive, setInvincibleActive] = useState<boolean>(false);
  const [titanFormActive, setTitanFormActive] = useState<boolean>(false);
  const [kamehamehaActive, setKamehamehaActive] = useState<boolean>(false);
  const [hollowPurpleActive, setHollowPurpleActive] = useState<boolean>(false);
  const [isTrainingMode, setIsTrainingMode] = useState<boolean>(false);
  const [trainingSkinId, setTrainingSkinId] = useState<string | null>(null);
  const [obstaclesDestroyed, setObstaclesDestroyed] = useState<number>(0);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState<boolean>(false);

  // GestureBrain AI Camera State
  const [cameraStage, setCameraStage] = useState<CameraStage>('idle');
  const [aiError, setAiError] = useState<CameraErrorInfo | null>(null);
  const [cameras, setCameras] = useState<CameraDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [aiLabOpen, setAiLabOpen] = useState<boolean>(false);
  const [aiDockExpanded, setAiDockExpanded] = useState<boolean>(true);
  const initialContinuous = loadContinuousPrefs();
  const [continuousJumpHold, setContinuousJumpHold] = useState<boolean>(initialContinuous.jump);
  const [continuousDoubleJumpHold, setContinuousDoubleJumpHold] = useState<boolean>(
    initialContinuous.doubleJump
  );
  const [continuousSkillHold, setContinuousSkillHold] = useState<boolean>(initialContinuous.skill);
  const [controlHand, setControlHand] = useState<ControlHand>(() => loadSavedHand());

  // Isolated simulation & DOM refs (zero 60Hz React reconciliation)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressTextRef = useRef<HTMLSpanElement | null>(null);
  const energyFillRef = useRef<HTMLDivElement | null>(null);
  const energyTextRef = useRef<HTMLSpanElement | null>(null);
  const pauseHoldBoxRef = useRef<HTMLButtonElement | null>(null);
  const pauseHoldBarRef = useRef<HTMLDivElement | null>(null);
  const resumeHoldBoxRef = useRef<HTMLButtonElement | null>(null);
  const resumeHoldBarRef = useRef<HTMLDivElement | null>(null);

  const simRef = useRef<SimulationState>(createSimulation(0));
  const rendererRef = useRef<PrismDashRenderer>(new PrismDashRenderer());
  const audioRef = useRef<GameAudioEngine>(new GameAudioEngine());
  const inputRef = useRef<UnifiedInputController>(
    new UnifiedInputController({
      continuousJumpHold: initialContinuous.jump,
      continuousDoubleJumpHold: initialContinuous.doubleJump,
      continuousSkillHold: initialContinuous.skill,
    })
  );

  const phaseRef = useRef<GamePhase>('title');
  const levelIndexRef = useRef<number>(0);
  const skinIdRef = useRef<string>(selectedSkinId);
  const isTrainingRef = useRef<boolean>(false);
  const trainingSkinIdRef = useRef<string | null>(null);
  const walletCoinsRef = useRef<number>(walletCoins);
  const unlockedSkinIdsRef = useRef<string[]>(unlockedSkinIds);
  const attemptsRef = useRef<number>(1);
  const bestRecordsRef = useRef<Record<string, number>>(bestRecords);
  const aiReadyRef = useRef<boolean>(false);
  const aiLabOpenRef = useRef<boolean>(false);
  const inventoryOpenRef = useRef<boolean>(false);
  const lastCoinsRef = useRef<number>(0);
  const lastAmmoRef = useRef<number>(0);
  const lastEnergyOrbsRef = useRef<number>(0);
  const lastEnergyReadyRef = useRef<boolean>(false);
  const lastInvincibleRef = useRef<boolean>(false);
  const lastTitanFormRef = useRef<boolean>(false);
  const lastKameActiveRef = useRef<boolean>(false);
  const lastPurpleActiveRef = useRef<boolean>(false);
  const lastDestroyedRef = useRef<number>(0);

  // Sync body dataset state for deterministic E2E & accessibility checks
  const setGamePhase = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
    if (next === 'victory') {
      document.body.dataset.state = 'gameover';
      document.body.dataset.outcome = 'victory';
    } else if (next === 'gameover') {
      document.body.dataset.state = 'gameover';
      document.body.dataset.outcome = 'defeat';
    } else {
      document.body.dataset.state = next;
      delete document.body.dataset.outcome;
    }
  }, []);

  useEffect(() => {
    document.body.dataset.state = 'title';
  }, []);

  useEffect(() => {
    skinIdRef.current = selectedSkinId;
    try {
      window.localStorage.setItem(STORAGE_SKIN_KEY, selectedSkinId);
    } catch {
      // ignore
    }
  }, [selectedSkinId]);

  useEffect(() => {
    aiLabOpenRef.current = aiLabOpen;
  }, [aiLabOpen]);

  useEffect(() => {
    inventoryOpenRef.current = inventoryOpen;
  }, [inventoryOpen]);

  useEffect(() => {
    gestureBrainEngine.setControlHand(controlHand);
    try {
      window.localStorage.setItem(STORAGE_HAND_KEY, controlHand);
    } catch {
      // Ignore
    }
  }, [controlHand]);

  const handleSelectControlHand = useCallback((hand: ControlHand) => {
    setControlHand(hand);
  }, []);

  const handleSelectSkin = useCallback((skinId: string) => {
    if (!unlockedSkinIdsRef.current.includes(skinId)) return;
    setSelectedSkinId(skinId);
  }, []);

  // Inside Phòng Luyện Tập, allow trying ANY of the 15 skins freely without modifying owned selection
  const handleSelectTrainingSkin = useCallback((skinId: string) => {
    if (!CUBE_SKINS.some((s) => s.id === skinId)) return;
    trainingSkinIdRef.current = skinId;
    setTrainingSkinId(skinId);
    canvasRef.current?.focus();
  }, []);

  const handleBuySkin = useCallback((skin: CubeSkin): boolean => {
    if (unlockedSkinIdsRef.current.includes(skin.id)) {
      setSelectedSkinId(skin.id);
      return true;
    }
    if (walletCoinsRef.current < skin.price) {
      return false;
    }
    const nextWallet = walletCoinsRef.current - skin.price;
    walletCoinsRef.current = nextWallet;
    setWalletCoins(nextWallet);
    saveWalletCoins(nextWallet);

    const nextUnlocked = [...unlockedSkinIdsRef.current, skin.id];
    unlockedSkinIdsRef.current = nextUnlocked;
    setUnlockedSkinIds(nextUnlocked);
    saveUnlockedSkins(nextUnlocked);

    setSelectedSkinId(skin.id);
    audioRef.current.unlock();
    audioRef.current.playPurchase();
    return true;
  }, []);

  const syncBestRecord = useCallback((levelId: string, value: number): number => {
    const prev = bestRecordsRef.current[levelId] ?? 0;
    const nextBest = Math.max(prev, value);
    if (nextBest > prev) {
      const updated = { ...bestRecordsRef.current, [levelId]: nextBest };
      bestRecordsRef.current = updated;
      setBestRecords(updated);
      saveBestRecords(updated);
    }
    return nextBest;
  }, []);

  const resetProgressHudDom = useCallback((isEndless: boolean) => {
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(0)';
    }
    if (progressTextRef.current) {
      progressTextRef.current.textContent = isEndless ? '0m' : '0%';
    }
    if (energyFillRef.current) {
      energyFillRef.current.style.transform = 'scaleY(0)';
    }
    if (energyTextRef.current) {
      energyTextRef.current.textContent = '0%';
    }
  }, []);

  const startRun = useCallback(
    (levelIdx: number, resetAttempts: boolean) => {
      isTrainingRef.current = false;
      trainingSkinIdRef.current = null;
      setIsTrainingMode(false);
      setTrainingSkinId(null);

      const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, levelIdx));
      levelIndexRef.current = safeIdx;
      setSelectedLevelIndex(safeIdx);

      const nextAttempts = resetAttempts ? 1 : attemptsRef.current + 1;
      attemptsRef.current = nextAttempts;
      setAttempts(nextAttempts);

      const level = LEVELS[safeIdx];
      simRef.current = createSimulation(safeIdx);
      rendererRef.current.resetEffects();
      inputRef.current.clearAll();
      lastCoinsRef.current = 0;
      lastAmmoRef.current = 0;
      lastEnergyOrbsRef.current = 0;
      lastEnergyReadyRef.current = false;
      lastInvincibleRef.current = false;
      lastKameActiveRef.current = false;
      lastPurpleActiveRef.current = false;
      lastDestroyedRef.current = 0;
      setCoinsCollected(0);
      setRunTotalCoins(level.totalCoins);
      setAmmo(0);
      setEnergyOrbs(0);
      setEnergyReady(false);
      setInvincibleActive(false);
      setTitanFormActive(false);
      setKamehamehaActive(false);
      setHollowPurpleActive(false);
      setObstaclesDestroyed(0);
      setRunSummary(null);
      setAiLabOpen(false);
      setInventoryOpen(false);
      resetProgressHudDom(level.isEndless);

      setGamePhase('playing');
      audioRef.current.startMusic(level.bpm);
      canvasRef.current?.focus();
    },
    [resetProgressHudDom, setGamePhase]
  );

  const startTrainingRun = useCallback(
    (keepTrialSkin = false) => {
      isTrainingRef.current = true;
      setIsTrainingMode(true);
      const nextTrial = keepTrialSkin && trainingSkinIdRef.current ? trainingSkinIdRef.current : skinIdRef.current;
      trainingSkinIdRef.current = nextTrial;
      setTrainingSkinId(nextTrial);

      simRef.current = createTrainingSimulation();
      rendererRef.current.resetEffects();
      inputRef.current.clearAll();
      lastCoinsRef.current = 0;
      lastAmmoRef.current = TRAINING_AMMO;
      lastEnergyOrbsRef.current = 5;
      lastEnergyReadyRef.current = true;
      lastInvincibleRef.current = false;
      lastTitanFormRef.current = false;
      lastKameActiveRef.current = false;
      lastPurpleActiveRef.current = false;
      lastDestroyedRef.current = 0;
      setCoinsCollected(0);
      setRunTotalCoins(0);
      setAmmo(TRAINING_AMMO);
      setEnergyOrbs(5);
      setEnergyReady(true);
      setInvincibleActive(false);
      setTitanFormActive(false);
      setKamehamehaActive(false);
      setHollowPurpleActive(false);
      setObstaclesDestroyed(0);
      setRunSummary(null);
      setAiLabOpen(false);
      setInventoryOpen(false);
      resetProgressHudDom(true);
      if (energyFillRef.current) {
        energyFillRef.current.style.transform = 'scaleY(1)';
      }
      if (energyTextRef.current) {
        energyTextRef.current.textContent = '100%';
      }

      audioRef.current.unlock();
      setGamePhase('playing');
      audioRef.current.startMusic(TRAINING_LEVEL.bpm);
      canvasRef.current?.focus();
    },
    [resetProgressHudDom, setGamePhase]
  );

  const handleSelectLevel = useCallback((idx: number) => {
    const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    levelIndexRef.current = safeIdx;
    setSelectedLevelIndex(safeIdx);
    simRef.current = createSimulation(safeIdx);
  }, []);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    inputRef.current.clearAll();
    audioRef.current.stopMusic();
    setGamePhase('paused');
  }, [setGamePhase]);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    inputRef.current.clearAll();
    const bpm = isTrainingRef.current ? TRAINING_LEVEL.bpm : LEVELS[levelIndexRef.current].bpm;
    setGamePhase('playing');
    audioRef.current.startMusic(bpm);
    canvasRef.current?.focus();
  }, [setGamePhase]);

  // Stable refs so the mounted-once 60Hz rAF loop can invoke pause/resume/restart hands-free
  const handlePauseRef = useRef(handlePause);
  const handleResumeRef = useRef(handleResume);
  const startRunRef = useRef(startRun);
  const startTrainingRunRef = useRef(startTrainingRun);
  useEffect(() => {
    handlePauseRef.current = handlePause;
    handleResumeRef.current = handleResume;
    startRunRef.current = startRun;
    startTrainingRunRef.current = startTrainingRun;
  }, [handlePause, handleResume, startRun, startTrainingRun]);

  const handleGoTitle = useCallback(() => {
    inputRef.current.clearAll();
    audioRef.current.stopMusic();
    isTrainingRef.current = false;
    trainingSkinIdRef.current = null;
    setIsTrainingMode(false);
    setTrainingSkinId(null);
    simRef.current = createSimulation(levelIndexRef.current);
    rendererRef.current.resetEffects();
    lastKameActiveRef.current = false;
    lastPurpleActiveRef.current = false;
    lastDestroyedRef.current = 0;
    setKamehamehaActive(false);
    setHollowPurpleActive(false);
    setObstaclesDestroyed(0);
    setRunSummary(null);
    setGamePhase('title');
  }, [setGamePhase]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current.setMuted(next);
      if (!next && phaseRef.current === 'playing') {
        const bpm = isTrainingRef.current ? TRAINING_LEVEL.bpm : LEVELS[levelIndexRef.current].bpm;
        audioRef.current.startMusic(bpm);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    inputRef.current.setContinuousJumpHold(continuousJumpHold);
    inputRef.current.setContinuousDoubleJumpHold(continuousDoubleJumpHold);
    inputRef.current.setContinuousSkillHold(continuousSkillHold);
    saveContinuousPrefs({
      jump: continuousJumpHold,
      doubleJump: continuousDoubleJumpHold,
      skill: continuousSkillHold,
    });
  }, [continuousJumpHold, continuousDoubleJumpHold, continuousSkillHold]);

  const handleToggleContinuousJump = useCallback((enabled: boolean) => {
    setContinuousJumpHold(enabled);
    inputRef.current.setContinuousJumpHold(enabled);
  }, []);

  const handleToggleContinuousDoubleJump = useCallback((enabled: boolean) => {
    setContinuousDoubleJumpHold(enabled);
    inputRef.current.setContinuousDoubleJumpHold(enabled);
  }, []);

  const handleToggleContinuousSkill = useCallback((enabled: boolean) => {
    setContinuousSkillHold(enabled);
    inputRef.current.setContinuousSkillHold(enabled);
  }, []);

  const handleFireKamehameha = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    audioRef.current.unlock();
    inputRef.current.triggerFire();
    canvasRef.current?.focus();
  }, []);

  const handleFireHollowPurple = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    audioRef.current.unlock();
    inputRef.current.triggerHollowPurple();
    canvasRef.current?.focus();
  }, []);

  const handleActivateInvincible = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    audioRef.current.unlock();
    inputRef.current.triggerInvincible();
    canvasRef.current?.focus();
  }, []);

  const startCameraEngine = useCallback(async (deviceId?: string) => {
    setAiError(null);

    try {
      await gestureBrainEngine.start({
        deviceId: deviceId || undefined,
        onStageChange: (stage) => {
          setCameraStage(stage);
          aiReadyRef.current = stage === 'ready';
          if (stage === 'loading_ai' || stage === 'ready') {
            setAiDockExpanded(true);
          }
        },
      });

      const list = await gestureBrainEngine.listCameras();
      setCameras(list);
      const activeId = gestureBrainEngine.getActiveDeviceId() ?? list[0]?.deviceId ?? '';
      setSelectedCameraId(activeId);
    } catch (err) {
      aiReadyRef.current = false;
      setCameraStage('idle');
      setAiError(classifyCameraError(err));
    }
  }, []);

  const handleToggleCamera = useCallback(async () => {
    if (cameraStage === 'ready' || cameraStage === 'loading_ai') {
      gestureBrainEngine.stop();
      aiReadyRef.current = false;
      setCameraStage('idle');
      setAiError(null);
      return;
    }
    await startCameraEngine(selectedCameraId || undefined);
  }, [cameraStage, selectedCameraId, startCameraEngine]);

  const handleSelectCamera = useCallback(
    async (deviceId: string) => {
      setSelectedCameraId(deviceId);
      if (cameraStage === 'ready' || cameraStage === 'loading_ai') {
        await startCameraEngine(deviceId);
      }
    },
    [cameraStage, startCameraEngine]
  );

  // Push classified gestures synchronously into UnifiedInputController the microsecond inference finishes
  // (eliminates cross-rAF latency and guarantees rapid 0->1->0 finger flicks are never missed).
  useEffect(() => {
    const unsubscribe = gestureBrainEngine.subscribeImmediate((st) => {
      if (st.ready) {
        inputRef.current.applyGestureAction(st.action);
      }
    });
    return () => {
      unsubscribe();
      audioRef.current.stopMusic();
      gestureBrainEngine.stop();
    };
  }, []);

  // Support ?autostart=1 for instant play / automated testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const lvlParam = Number(params.get('level') ?? '0');
      const idx = Number.isFinite(lvlParam) ? Math.max(0, Math.min(LEVELS.length - 1, lvlParam)) : 0;
      startRun(idx, true);
    }
  }, [startRun]);

  // Unified keyboard & focus-loss hygiene listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.code === 'KeyM' && !e.repeat) {
        handleToggleMute();
        return;
      }

      if (e.code === 'Escape' && !e.repeat) {
        if (inventoryOpenRef.current) {
          setInventoryOpen(false);
          return;
        }
        if (aiLabOpenRef.current) {
          setAiLabOpen(false);
          return;
        }
        if (phaseRef.current === 'playing') {
          handlePause();
          return;
        }
        if (phaseRef.current === 'paused') {
          handleResume();
          return;
        }
      }

      const modalOpen = aiLabOpenRef.current || inventoryOpenRef.current;

      if (e.code === 'KeyP' && !e.repeat && !modalOpen) {
        if (phaseRef.current === 'playing') {
          handlePause();
          return;
        }
        if (phaseRef.current === 'paused') {
          handleResume();
          return;
        }
      }

      if (e.code === 'KeyR' && !e.repeat && !modalOpen) {
        if (
          phaseRef.current === 'playing' ||
          phaseRef.current === 'paused' ||
          phaseRef.current === 'gameover' ||
          phaseRef.current === 'victory'
        ) {
          if (isTrainingRef.current) {
            startTrainingRun(true);
          } else {
            startRun(levelIndexRef.current, phaseRef.current === 'victory');
          }
          return;
        }
      }

      if (phaseRef.current === 'title' && !modalOpen) {
        if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
          startRun(levelIndexRef.current, true);
          return;
        }
      }

      if ((phaseRef.current === 'gameover' || phaseRef.current === 'victory') && !modalOpen) {
        if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
          if (phaseRef.current === 'victory') {
            const curLvl = LEVELS[levelIndexRef.current];
            const hasNext = curLvl && !curLvl.isEndless && levelIndexRef.current < LEVELS.length - 1;
            startRun(hasNext ? levelIndexRef.current + 1 : levelIndexRef.current, true);
          } else {
            startRun(levelIndexRef.current, false);
          }
          return;
        }
      }

      if (phaseRef.current === 'playing' && !modalOpen) {
        inputRef.current.onKeyDown(e.code, e.repeat);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputRef.current.onKeyUp(e.code);
    };

    const onBlurOrHide = () => {
      inputRef.current.clearAll();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
    };
  }, [handlePause, handleResume, handleToggleMute, startRun, startTrainingRun]);

  // Isolated 60Hz Canvas Simulation & Render Loop (mounted ONCE!)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let cssW = container.clientWidth || window.innerWidth;
    let cssH = container.clientHeight || window.innerHeight;
    // Cap base DPR at 1.25 (cuts GPU pixel fill-rate ~31% vs 1.5x and ~61% vs 2x while staying sharp)
    // and dynamically adapt down toward 0.85 if sustained frame times dip below ~50fps.
    let targetMaxDpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const minAdaptiveDpr = 0.85;
    let dpr = targetMaxDpr;
    let dprScale = 1;
    let avgFrameMs = 16.6;
    let slowAccumMs = 0;
    let fastAccumMs = 0;
    let lastIdleCanvasRenderAt = 0;
    let lastProgressText = '';
    let lastEnergyText = '';

    const applyCanvasSize = () => {
      const nextDpr = Math.max(
        minAdaptiveDpr,
        Math.min(targetMaxDpr, Math.round(targetMaxDpr * dprScale * 20) / 20)
      );
      const nextW = Math.max(1, Math.floor(cssW * nextDpr));
      const nextH = Math.max(1, Math.floor(cssH * nextDpr));
      dpr = nextDpr;
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const resize = () => {
      cssW = container.clientWidth || window.innerWidth;
      cssH = container.clientHeight || window.innerHeight;
      targetMaxDpr = Math.min(window.devicePixelRatio || 1, 1.25);
      applyCanvasSize();
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const elapsedMs = now - lastTs;
      const rawDt = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));
      lastTs = now;

      let curPhase = phaseRef.current;

      // Adaptive DPR scaler during active play (responds quickly to lag spikes, recovers gently)
      if (curPhase === 'playing' && elapsedMs > 4 && elapsedMs < 120) {
        avgFrameMs = avgFrameMs * 0.88 + elapsedMs * 0.12;
        if (avgFrameMs > 19.5) {
          slowAccumMs += elapsedMs;
          fastAccumMs = 0;
          if (slowAccumMs > 350 && dpr > minAdaptiveDpr + 0.01) {
            slowAccumMs = 0;
            dprScale = Math.max(minAdaptiveDpr / targetMaxDpr, dprScale - 0.15);
            applyCanvasSize();
          }
        } else if (avgFrameMs < 14.8) {
          fastAccumMs += elapsedMs;
          slowAccumMs = 0;
          if (fastAccumMs > 2200 && dprScale < 1) {
            fastAccumMs = 0;
            dprScale = Math.min(1, dprScale + 0.1);
            applyCanvasSize();
          }
        } else {
          slowAccumMs = Math.max(0, slowAccumMs - elapsedMs * 0.5);
        }
      }

      let sim = simRef.current;
      let level = isTrainingRef.current
        ? TRAINING_LEVEL
        : LEVELS[levelIndexRef.current] ?? LEVELS[0];
      const activeSkinId =
        isTrainingRef.current && trainingSkinIdRef.current
          ? trainingSkinIdRef.current
          : skinIdRef.current;
      const skin = SKIN_BY_ID.get(activeSkinId) ?? CUBE_SKINS[0];
      let justTransitionedRun = false;

      // Poll RobustGestureBrain at full 60Hz directly (zero React latency!)
      if (aiReadyRef.current) {
        const gState = gestureBrainEngine.getState();
        if (gState.ready) {
          inputRef.current.applyGestureAction(gState.action);
        }
        const sys = inputRef.current.stepSystemGestures(rawDt, curPhase);

        // Update 1s thumbs-down pause hold progress directly inside the top-right Pause button
        if (pauseHoldBarRef.current) {
          pauseHoldBarRef.current.style.transform = `scaleX(${curPhase === 'playing' ? sys.pauseHoldProgress : 0})`;
        }
        if (pauseHoldBoxRef.current) {
          const holdingPause = curPhase === 'playing' && sys.pauseHoldProgress > 0.01;
          pauseHoldBoxRef.current.style.borderColor = holdingPause ? '#ff4d6d' : '';
          pauseHoldBoxRef.current.style.color = holdingPause ? '#ffffff' : '';
          pauseHoldBoxRef.current.style.boxShadow = holdingPause
            ? '0 0 14px rgba(255, 77, 109, 0.55)'
            : '';
        }

        // Update 1s thumbs-up hold progress directly inside primary button (Play Now / Resume / Retry / Next Level)
        const modalBlocked = aiLabOpenRef.current || inventoryOpenRef.current;
        const visibleResumeProgress = modalBlocked ? 0 : sys.resumeHoldProgress;
        if (resumeHoldBarRef.current) {
          resumeHoldBarRef.current.style.transform = `scaleX(${visibleResumeProgress})`;
        }
        if (resumeHoldBoxRef.current) {
          const holdingResume = visibleResumeProgress > 0.01;
          const isNextLevelBtn =
            curPhase === 'victory' && !level.isEndless && level.index < LEVELS.length - 1;
          resumeHoldBoxRef.current.style.backgroundColor = holdingResume
            ? isNextLevelBtn
              ? '#ca8a04'
              : '#0891b2'
            : '';
          resumeHoldBoxRef.current.style.boxShadow = holdingResume
            ? '0 0 18px rgba(163, 230, 53, 0.45)'
            : '';
        }

        // Trigger hands-free Pause (👎 held ~1s while playing)
        if (sys.triggerPause && curPhase === 'playing') {
          handlePauseRef.current();
          justTransitionedRun = true;
        }

        // Trigger hands-free Play Now / Resume / Retry / Next Level (👍 held ~1s when on title, paused, gameover, or victory!)
        if (sys.triggerResume && !modalBlocked) {
          if (curPhase === 'title') {
            startRunRef.current(levelIndexRef.current, true);
            justTransitionedRun = true;
          } else if (curPhase === 'paused') {
            handleResumeRef.current();
            justTransitionedRun = true;
          } else if (curPhase === 'gameover') {
            startRunRef.current(levelIndexRef.current, false);
            justTransitionedRun = true;
          } else if (curPhase === 'victory') {
            const hasNextLevel = !level.isEndless && level.index < LEVELS.length - 1;
            if (hasNextLevel) {
              startRunRef.current(levelIndexRef.current + 1, true);
            } else {
              startRunRef.current(levelIndexRef.current, true);
            }
            justTransitionedRun = true;
          }
        }

        // Re-sync local references after any phase/run transition so we never read a stale crashed sim!
        if (justTransitionedRun) {
          curPhase = phaseRef.current;
          sim = simRef.current;
          level = isTrainingRef.current
            ? TRAINING_LEVEL
            : LEVELS[levelIndexRef.current] ?? LEVELS[0];
        }
      } else {
        if (pauseHoldBarRef.current) {
          pauseHoldBarRef.current.style.transform = 'scaleX(0)';
        }
        if (pauseHoldBoxRef.current) {
          pauseHoldBoxRef.current.style.borderColor = '';
          pauseHoldBoxRef.current.style.color = '';
          pauseHoldBoxRef.current.style.boxShadow = '';
        }
        if (resumeHoldBarRef.current) {
          resumeHoldBarRef.current.style.transform = 'scaleX(0)';
        }
        if (resumeHoldBoxRef.current) {
          resumeHoldBoxRef.current.style.backgroundColor = '';
          resumeHoldBoxRef.current.style.boxShadow = '';
        }
      }

      const activeLevel = level;
      if (curPhase === 'playing' && !justTransitionedRun) {
        const prevStatus = sim.status;
        sim.uniformUltimate = (skin.skills?.ultStyle ?? 'hollow_purple') !== 'hollow_purple';
        sim.isErenSkin = skin.variant === 'eren';
        sim.isArminSkin = skin.variant === 'armin';
        const cmd = inputRef.current.consumeFrameCommand();
        const events = stepSimulation(sim, rawDt, cmd);

        if (events.length > 0) {
          const biomeIdx = ((sim.biomeIndex % BIOMES.length) + BIOMES.length) % BIOMES.length;
          rendererRef.current.emitEvents(events, skin, BIOMES[biomeIdx]);
          for (const ev of events) {
            audioRef.current.playEvent(ev.type);
          }
        }

        // Update coins (bank immediately into persistent wallet in normal runs; never farm in Training Room!)
        if (!sim.isTraining && sim.coinsCollected !== lastCoinsRef.current) {
          const delta = Math.max(0, sim.coinsCollected - lastCoinsRef.current);
          lastCoinsRef.current = sim.coinsCollected;
          setCoinsCollected(sim.coinsCollected);
          if (delta > 0) {
            const nextWallet = walletCoinsRef.current + delta;
            walletCoinsRef.current = nextWallet;
            setWalletCoins(nextWallet);
            saveWalletCoins(nextWallet);
          }
        }
        if (sim.isTraining && sim.obstaclesDestroyed !== lastDestroyedRef.current) {
          lastDestroyedRef.current = sim.obstaclesDestroyed;
          setObstaclesDestroyed(sim.obstaclesDestroyed);
        }
        if (sim.ammo !== lastAmmoRef.current) {
          lastAmmoRef.current = sim.ammo;
          setAmmo(sim.ammo);
        }
        const orbsNow = Math.min(5, Math.floor(sim.energy / ENERGY_PER_ORB));
        if (orbsNow !== lastEnergyOrbsRef.current) {
          lastEnergyOrbsRef.current = orbsNow;
          setEnergyOrbs(orbsNow);
        }
        const readyNow = sim.energy >= sim.maxEnergy && sim.invincibleTimer <= 0;
        if (readyNow !== lastEnergyReadyRef.current) {
          lastEnergyReadyRef.current = readyNow;
          setEnergyReady(readyNow);
        }
        const invNow = sim.invincibleTimer > 0;
        if (invNow !== lastInvincibleRef.current) {
          lastInvincibleRef.current = invNow;
          setInvincibleActive(invNow);
        }
        const titanNow = (sim.titanFormTimer ?? 0) > 0;
        if (titanNow !== lastTitanFormRef.current) {
          lastTitanFormRef.current = titanNow;
          setTitanFormActive(titanNow);
        }
        const kameNow = Boolean(sim.kamehameha && sim.kamehameha.active);
        if (kameNow !== lastKameActiveRef.current) {
          lastKameActiveRef.current = kameNow;
          setKamehamehaActive(kameNow);
        }
        const purpleNow = Boolean(sim.hollowPurple && sim.hollowPurple.active);
        if (purpleNow !== lastPurpleActiveRef.current) {
          lastPurpleActiveRef.current = purpleNow;
          setHollowPurpleActive(purpleNow);
        }

        // Mutate top progress bar & right-side Energy Bar directly via DOM refs (zero 60Hz re-render!)
        if (progressBarRef.current) {
          const ratio = sim.isEndless ? (sim.distanceMeters % 250) / 250 : sim.progress / 100;
          progressBarRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
        }
        if (progressTextRef.current) {
          const nextProgText = sim.isEndless
            ? `${sim.distanceMeters}m`
            : `${Math.round(sim.progress)}%`;
          if (nextProgText !== lastProgressText) {
            lastProgressText = nextProgText;
            progressTextRef.current.textContent = nextProgText;
          }
        }
        if (energyFillRef.current) {
          const fillRatio =
            sim.invincibleTimer > 0
              ? sim.invincibleTimer / Math.max(0.01, sim.invincibleDuration || INVINCIBLE_DURATION)
              : sim.energy / Math.max(1, sim.maxEnergy);
          energyFillRef.current.style.transform = `scaleY(${Math.max(0, Math.min(1, fillRatio))})`;
        }
        if (energyTextRef.current) {
          const nextEnergyText =
            sim.invincibleTimer > 0
              ? `${sim.invincibleTimer.toFixed(1)}s`
              : `${Math.round((sim.energy / Math.max(1, sim.maxEnergy)) * 100)}%`;
          if (nextEnergyText !== lastEnergyText) {
            lastEnergyText = nextEnergyText;
            energyTextRef.current.textContent = nextEnergyText;
          }
        }

        // Handle Victory immediately
        if (prevStatus === 'running' && sim.status === 'victory') {
          inputRef.current.clearAll();
          audioRef.current.stopMusic();
          const best = syncBestRecord(level.id, 100);
          setRunSummary({
            levelId: level.id,
            levelName: level.name,
            isEndless: false,
            outcome: 'victory',
            progress: 100,
            bestProgress: best,
            distanceMeters: sim.distanceMeters,
            bestDistanceMeters: sim.distanceMeters,
            coinsCollected: sim.coinsCollected,
            totalCoins: level.totalCoins,
            energyCollected: sim.energyCollected,
            invincibleUsed: sim.invincibleUsed,
            kamehamehaFired: sim.kamehamehaFired,
            hollowPurpleFired: sim.hollowPurpleFired,
            obstaclesDestroyed: sim.obstaclesDestroyed,
            attempts: attemptsRef.current,
            deathReason: '',
            elapsedSeconds: sim.time,
            doubleJumpsCount: sim.doubleJumpsCount,
          });
          setGamePhase('victory');
        }

        // Handle Defeat after crisp shatter beat (crashTimer reaches 0)
        if (sim.status === 'crashed' && sim.crashTimer <= 0) {
          audioRef.current.stopMusic();
          const metricValue = sim.isEndless ? sim.distanceMeters : Math.round(sim.progress);
          const best = syncBestRecord(activeLevel.id, metricValue);
          setRunSummary({
            levelId: activeLevel.id,
            levelName: activeLevel.name,
            isEndless: sim.isEndless,
            outcome: 'gameover',
            progress: sim.progress,
            bestProgress: sim.isEndless ? 0 : best,
            distanceMeters: sim.distanceMeters,
            bestDistanceMeters: sim.isEndless ? best : sim.distanceMeters,
            coinsCollected: sim.coinsCollected,
            totalCoins: sim.totalCoins,
            energyCollected: sim.energyCollected,
            invincibleUsed: sim.invincibleUsed,
            kamehamehaFired: sim.kamehamehaFired,
            hollowPurpleFired: sim.hollowPurpleFired,
            obstaclesDestroyed: sim.obstaclesDestroyed,
            attempts: attemptsRef.current,
            deathReason: sim.player.deathReason,
            elapsedSeconds: sim.time,
            doubleJumpsCount: sim.doubleJumpsCount,
          });
          setGamePhase('gameover');
        }
      }

      // While covered by modals or paused/gameover/victory overlays, throttle canvas redraws (~15fps)
      // after 60Hz gesture polling above has already updated the 👍 hold progress bar smoothly.
      const isStaticBackdrop =
        curPhase === 'paused' ||
        curPhase === 'gameover' ||
        curPhase === 'victory' ||
        ((inventoryOpenRef.current || aiLabOpenRef.current) && curPhase !== 'playing');

      if (!isStaticBackdrop || now - lastIdleCanvasRenderAt >= 66 || justTransitionedRun) {
        if (isStaticBackdrop) {
          lastIdleCanvasRenderAt = now;
        }
        // Advance particle/trail visual effects in real time
        rendererRef.current.updateEffects(rawDt, sim, curPhase, skin);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rendererRef.current.render(ctx, cssW, cssH, sim, curPhase, skin.id, activeLevel.bpm);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [setGamePhase, syncBestRecord]);

  const currentLevel = isTrainingMode
    ? TRAINING_LEVEL
    : LEVELS[selectedLevelIndex] ?? LEVELS[0];
  const activePlaySkin =
    CUBE_SKINS.find((s) => s.id === (isTrainingMode && trainingSkinId ? trainingSkinId : selectedSkinId)) ??
    CUBE_SKINS[0];

  return (
    <main
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#081024]"
      onContextMenu={(e) => {
        if (phase === 'playing') e.preventDefault();
      }}
    >
      {/* Isolated Full-Bleed HiDPI Game Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        tabIndex={0}
        onPointerDown={(e) => {
          if (phaseRef.current !== 'playing') return;
          audioRef.current.unlock();
          // Right-click triggers explicit double jump; normal click/tap jumps (or double-jumps mid-air!)
          inputRef.current.onPointerDown(e.button === 2);
        }}
        onPointerUp={() => {
          inputRef.current.onPointerUp();
        }}
        className="block h-full w-full outline-none cursor-pointer"
      />

      {/* Title Screen Overlay */}
      {phase === 'title' && (
        <TitleOverlay
          selectedLevelIndex={selectedLevelIndex}
          onSelectLevel={handleSelectLevel}
          selectedSkinId={selectedSkinId}
          unlockedSkinIds={unlockedSkinIds}
          walletCoins={walletCoins}
          onSelectSkin={handleSelectSkin}
          onOpenInventory={() => setInventoryOpen(true)}
          bestRecords={bestRecords}
          cameraStage={cameraStage}
          controlHand={controlHand}
          continuousJumpHold={continuousJumpHold}
          continuousDoubleJumpHold={continuousDoubleJumpHold}
          continuousSkillHold={continuousSkillHold}
          aiError={aiError}
          muted={muted}
          resumeHoldBoxRef={resumeHoldBoxRef}
          resumeHoldBarRef={resumeHoldBarRef}
          onStartGame={() => startRun(selectedLevelIndex, true)}
          onStartTraining={() => startTrainingRun(false)}
          onToggleCamera={handleToggleCamera}
          onSelectControlHand={handleSelectControlHand}
          onToggleContinuousJump={handleToggleContinuousJump}
          onToggleContinuousDoubleJump={handleToggleContinuousDoubleJump}
          onToggleContinuousSkill={handleToggleContinuousSkill}
          onOpenAILab={() => setAiLabOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Unobstructed Playing HUD */}
      {phase === 'playing' && (
        <GameHud
          level={currentLevel}
          attempts={attempts}
          coinsCollected={coinsCollected}
          runTotalCoins={runTotalCoins}
          walletCoins={walletCoins}
          ammo={ammo}
          energyOrbs={energyOrbs}
          energyReady={energyReady}
          invincibleActive={invincibleActive}
          titanFormActive={titanFormActive}
          kamehamehaActive={kamehamehaActive}
          hollowPurpleActive={hollowPurpleActive}
          equippedSkin={activePlaySkin}
          isTraining={isTrainingMode}
          obstaclesDestroyed={obstaclesDestroyed}
          unlockedSkinIds={unlockedSkinIds}
          muted={muted}
          cameraStage={cameraStage}
          controlHand={controlHand}
          aiDockExpanded={aiDockExpanded}
          progressBarRef={progressBarRef}
          progressTextRef={progressTextRef}
          energyFillRef={energyFillRef}
          energyTextRef={energyTextRef}
          pauseHoldBoxRef={pauseHoldBoxRef}
          pauseHoldBarRef={pauseHoldBarRef}
          onPause={handlePause}
          onRestart={() =>
            isTrainingMode ? startTrainingRun(true) : startRun(selectedLevelIndex, false)
          }
          onExitTraining={handleGoTitle}
          onSelectTrainingSkin={handleSelectTrainingSkin}
          onToggleMute={handleToggleMute}
          onToggleCamera={handleToggleCamera}
          onSelectControlHand={handleSelectControlHand}
          onToggleAIDock={() => setAiDockExpanded((v) => !v)}
          onFireKamehameha={handleFireKamehameha}
          onFireHollowPurple={handleFireHollowPurple}
          onActivateInvincible={handleActivateInvincible}
        />
      )}

      {/* Focused Status Modals (Pause / Victory / Defeat) */}
      <StatusModals
        phase={phase}
        level={currentLevel}
        summary={runSummary}
        walletCoins={walletCoins}
        cameraActive={cameraStage === 'ready' || cameraStage === 'loading_ai'}
        controlHand={controlHand}
        resumeHoldBoxRef={resumeHoldBoxRef}
        resumeHoldBarRef={resumeHoldBarRef}
        onResume={handleResume}
        onRestart={() =>
          isTrainingMode
            ? startTrainingRun(true)
            : startRun(selectedLevelIndex, phase === 'victory')
        }
        onNextLevel={() => startRun(selectedLevelIndex + 1, true)}
        onGoTitle={handleGoTitle}
        onOpenAILab={() => setAiLabOpen(true)}
        onOpenInventory={() => setInventoryOpen(true)}
      />

      {/* Character Inventory Bag & Coin Skin Shop Modal */}
      {inventoryOpen && (
        <InventoryModal
          walletCoins={walletCoins}
          unlockedSkinIds={unlockedSkinIds}
          selectedSkinId={selectedSkinId}
          onSelectSkin={handleSelectSkin}
          onBuySkin={handleBuySkin}
          onClose={() => setInventoryOpen(false)}
        />
      )}

      {/* Interactive AI Calibration & Poster Demo Modal */}
      {aiLabOpen && (
        <AILabModal
          cameraStage={cameraStage}
          controlHand={controlHand}
          aiError={aiError}
          cameras={cameras}
          selectedCameraId={selectedCameraId}
          continuousJumpHold={continuousJumpHold}
          continuousDoubleJumpHold={continuousDoubleJumpHold}
          continuousSkillHold={continuousSkillHold}
          onToggleCamera={handleToggleCamera}
          onSelectCamera={handleSelectCamera}
          onSelectControlHand={handleSelectControlHand}
          onToggleContinuousJump={handleToggleContinuousJump}
          onToggleContinuousDoubleJump={handleToggleContinuousDoubleJump}
          onToggleContinuousSkill={handleToggleContinuousSkill}
          onClose={() => setAiLabOpen(false)}
        />
      )}
    </main>
  );
}
