import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ADAMA_ASSETS,
  DEFAULT_SIMULATION_PARAMS,
  INITIAL_RESEARCH_TASKS,
  RESEARCH_MEMBERS,
  SCENARIOS,
} from './data/adamaDefaults';
import {
  addDaysToDateIso,
  evaluateInstantStepAtSecond,
  getTodayEthiopiaDateIso,
} from './engine/astronomyAndWeather';
import { runMicrogridSimulation } from './engine/microgridEngine';
import {
  AppView,
  ImportedGeoFeature,
  LiveWeatherPayload,
  PythonBackendStatus,
  ResearchTask,
  ScenarioDefinition,
  ScenarioId,
  SimulationParams,
  SimulationResult,
  SimulationSpeed,
} from './types/microgrid';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { LeftSidebar } from './components/LeftSidebar';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { BottomSimulationDock } from './components/BottomSimulationDock';
import { WeatherControlPanel } from './components/WeatherControlPanel';
import { AdamaNeighborhoodScene } from './components/three/AdamaNeighborhoodScene';
import { GisMapView } from './components/views/GisMapView';
import { ElectricalNetworkView } from './components/views/ElectricalNetworkView';
import { ScenariosView } from './components/views/ScenariosView';
import { AiOptimizationView } from './components/views/AiOptimizationView';
import { ResearchAnalyticsView } from './components/views/ResearchAnalyticsView';
import { CommunityRooftopSolarView } from './components/views/CommunityRooftopSolarView';
import { TeamProgressView } from './components/views/TeamProgressView';
import { ScientificRegisterView } from './components/views/ScientificRegisterView';
import { WelcomeIntroModal } from './components/WelcomeIntroModal';
import { GuidedSimulationOverlay } from './components/GuidedSimulationOverlay';
import {
  CINEMATIC_OVERVIEW_STEPS,
  ExperienceMode,
  GUIDED_SIMULATION_STEPS,
} from './data/guidedExperiences';
import { exportSimulationCsv } from './utils/exportUtils';
import {
  GuidedAnchorCallout,
  GuidedPlaybackSpeed,
  ProjectedSubjectBounds,
  evaluateGuidedStepState,
  getGuidedVoiceRate,
  sliceRemainingNarration,
} from './utils/playbackTiming';

const TEAM_STORAGE_KEY = 'adama_microgrid_team_tasks_v1';
const BACKEND_URL_STORAGE_KEY = 'adama_python_backend_url_v1';
const WELCOME_DISMISSED_STORAGE_KEY = 'resilientgrid_welcome_dismissed_v1';
const DEFAULT_LOCAL_PYTHON_URL = 'http://localhost:8000';

interface ExperienceSessionState {
  mode: ExperienceMode;
  stepIndex: number;
  elapsedStepSec: number;
  cameraElapsedSec: number;
  isPlaying: boolean;
  speed: GuidedPlaybackSpeed;
  voiceEnabled: boolean;
  cameraNonce: number;
  cameraArrivedNonce: number;
  narrationFinished: boolean;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('twin_3d');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [weatherPanelOpen, setWeatherPanelOpen] = useState(false);

  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId>('A');
  const [simulationDate, setSimulationDate] = useState<string>(() => getTodayEthiopiaDateIso());
  const [params, setParams] = useState<SimulationParams>(() => ({
    ...DEFAULT_SIMULATION_PARAMS,
    simulationDate: getTodayEthiopiaDateIso(),
  }));
  const [selectedAssetId, setSelectedAssetId] = useState<string>('solar_pv_park');
  const [inspectFocusRequest, setInspectFocusRequest] = useState<{ buildingId: string; nonce: number } | null>(null);

  // Centralized 24-Hour Simulation Clock (Africa/Addis_Ababa)
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMult, setSpeedMult] = useState<SimulationSpeed>(60); // 60x = 1 sim hr / real min
  const [simSeconds, setSimSeconds] = useState<number>(11 * 3600 + 30 * 60); // 11:30:00 EAT default
  const simSecondsRef = useRef<number>(simSeconds);
  const simulationDateRef = useRef<string>(simulationDate);
  simulationDateRef.current = simulationDate;

  const commitSimSeconds = useCallback((nextSec: number) => {
    const safeSec = Number.isFinite(nextSec) ? Math.max(0, nextSec) : 0;
    simSecondsRef.current = safeSec;
    setSimSeconds(safeSec);
  }, []);

  // Live Weather Feed State (Mode A)
  const [liveWeather, setLiveWeather] = useState<LiveWeatherPayload | null>(null);
  const [liveWeatherLoading, setLiveWeatherLoading] = useState<boolean>(false);

  // GIS State
  const [importedGeoFeatures, setImportedGeoFeatures] = useState<ImportedGeoFeature[]>([]);
  const [gisCentroid, setGisCentroid] = useState<[number, number] | null>(null);
  const [showActualGisLayer, setShowActualGisLayer] = useState<boolean>(true);

  // Configurable Python FastAPI Backend State (optional; defaults to http://localhost:8000 in dev)
  const [backendStatus, setBackendStatus] = useState<PythonBackendStatus>({
    connected: false,
    backendUrl: DEFAULT_LOCAL_PYTHON_URL,
    defaultDevUrl: DEFAULT_LOCAL_PYTHON_URL,
    pythonFastApiConfigured: false,
    activeEngine: 'Checking Python FastAPI Backend...',
    libraries: null,
    message: 'Probing Python FastAPI backend availability; 3D twin runs immediately with local TS prototype.',
  });
  const [backendSimResult, setBackendSimResult] = useState<SimulationResult | null>(null);
  const [backendSimLoading, setBackendSimLoading] = useState<boolean>(false);

  // Team Progress State
  const [researchTasks, setResearchTasks] = useState<ResearchTask[]>(() => {
    try {
      const saved = localStorage.getItem(TEAM_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return INITIAL_RESEARCH_TASKS;
  });

  // First-Time Visitor Welcome Modal & Guided / Overview Experience State
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WELCOME_DISMISSED_STORAGE_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [experience, setExperience] = useState<ExperienceSessionState | null>(null);
  const experienceRef = useRef<ExperienceSessionState | null>(null);
  experienceRef.current = experience;
  const [guidedSubjectBounds, setGuidedSubjectBounds] = useState<ProjectedSubjectBounds | null>(null);
  const [guidedAnchorCallouts, setGuidedAnchorCallouts] = useState<GuidedAnchorCallout[]>([]);

  const preExperienceSnapshotRef = useRef<{
    scenarioId: ScenarioId;
    params: SimulationParams;
    simSeconds: number;
    wasPlaying: boolean;
    selectedAssetId: string;
    activeView: AppView;
  } | null>(null);
  const voiceSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  // Sync team tasks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(researchTasks));
    } catch {
      // ignore
    }
  }, [researchTasks]);

  const refreshLiveWeather = useCallback(async () => {
    setLiveWeatherLoading(true);
    try {
      const resp = await fetch('/api/weather/live');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = (await resp.json()) as LiveWeatherPayload;
      setLiveWeather(payload);
    } catch (err) {
      setLiveWeather({
        available: false,
        source: 'Open-Meteo API (Offline)',
        locationName: 'Adama, Oromia, Ethiopia',
        latitude: 8.54,
        longitude: 39.27,
        timezone: 'Africa/Addis_Ababa',
        fetchedAt: new Date().toISOString(),
        observedAt: null,
        provenanceLabel: 'Synthetic scenario weather',
        current: null,
        hourly: [],
        error: err instanceof Error ? err.message : 'Network error',
      });
    } finally {
      setLiveWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (params.weatherOperatingMode === 'live' && !liveWeather && !liveWeatherLoading) {
      refreshLiveWeather();
    }
  }, [params.weatherOperatingMode, liveWeather, liveWeatherLoading, refreshLiveWeather]);

  const refreshBackendStatus = useCallback(async (overrideUrl?: string) => {
    try {
      let resp: Response;
      if (overrideUrl !== undefined) {
        resp = await fetch('/api/backend-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ backendUrl: overrideUrl }),
        });
      } else {
        const storedUrl = (() => {
          try {
            return localStorage.getItem(BACKEND_URL_STORAGE_KEY);
          } catch {
            return null;
          }
        })();
        if (storedUrl !== null) {
          resp = await fetch('/api/backend-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ backendUrl: storedUrl }),
          });
        } else {
          resp = await fetch('/api/backend-status');
        }
      }

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errData?.error || `HTTP ${resp.status}`);
      }
      const status = (await resp.json()) as PythonBackendStatus;
      setBackendStatus(status);
      if (!status.connected) {
        setBackendSimResult(null);
      }
      return status;
    } catch (err) {
      const fallback: PythonBackendStatus = {
        connected: false,
        backendUrl: overrideUrl ?? DEFAULT_LOCAL_PYTHON_URL,
        defaultDevUrl: DEFAULT_LOCAL_PYTHON_URL,
        pythonFastApiConfigured: false,
        activeEngine: 'Disconnected — Local Browser TS Prototype Only',
        libraries: null,
        message:
          err instanceof Error
            ? `Python backend disconnected (${err.message}). Using local TS prototype.`
            : 'Python backend disconnected. Using local TS prototype.',
      };
      setBackendStatus(fallback);
      setBackendSimResult(null);
      return fallback;
    }
  }, []);

  const handleSaveBackendUrl = useCallback(
    async (newUrl: string) => {
      try {
        localStorage.setItem(BACKEND_URL_STORAGE_KEY, newUrl);
      } catch {
        // ignore
      }
      return refreshBackendStatus(newUrl);
    },
    [refreshBackendStatus]
  );

  const handleResetBackendUrl = useCallback(async () => {
    try {
      localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
    } catch {
      // ignore
    }
    const resp = await fetch('/api/backend-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetToDefault: true }),
    }).catch(() => null);
    if (resp && resp.ok) {
      const status = (await resp.json()) as PythonBackendStatus;
      setBackendStatus(status);
      if (!status.connected) setBackendSimResult(null);
      return status;
    }
    return refreshBackendStatus(DEFAULT_LOCAL_PYTHON_URL);
  }, [refreshBackendStatus]);

  // Initial backend probe on mount (non-blocking — 3D scene always renders immediately)
  useEffect(() => {
    refreshBackendStatus();
  }, [refreshBackendStatus]);

  // Local transparent TypeScript prototype model (coupled to simulationDate, weather, and Mode A/B; independent of playback speed)
  const localPrototypeResult = useMemo(
    () => ({
      ...runMicrogridSimulation(
        { ...params, simulationDate },
        activeScenarioId,
        ADAMA_ASSETS,
        liveWeather
      ),
      pythonBackendConnected: false,
    }),
    [params, simulationDate, activeScenarioId, liveWeather]
  );

  // When Python FastAPI backend is connected, fetch live Python solver results (independent of playback speed)
  useEffect(() => {
    if (!backendStatus.connected) {
      setBackendSimResult(null);
      setBackendSimLoading(false);
      return;
    }
    let cancelled = false;
    setBackendSimLoading(true);

    fetch('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        params: { ...params, simulationDate },
        scenarioId: activeScenarioId,
        backendUrl: backendStatus.backendUrl,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return (await res.json()) as SimulationResult;
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.steps) && data.steps.length > 0) {
          setBackendSimResult({
            ...data,
            simulationDate,
            pythonBackendConnected: true,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBackendSimResult(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setBackendSimLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [backendStatus.connected, backendStatus.backendUrl, params, simulationDate, activeScenarioId]);

  const simulationResult =
    backendStatus.connected && backendSimResult ? backendSimResult : localPrototypeResult;

  const horizonSeconds = Math.max(3600, simulationResult.steps.length * 3600);

  // Clamp simSeconds if horizon shrinks from 72h back to 24h
  useEffect(() => {
    if (simSeconds >= horizonSeconds) {
      commitSimSeconds(simSeconds % horizonSeconds);
    }
  }, [horizonSeconds, simSeconds, commitSimSeconds]);

  // Single centralized simulation clock loop (reads/updates simSecondsRef so seeks never get overwritten)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastCommitTs = lastTs;
    let isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';

    const onVisibilityChange = () => {
      isHidden = document.visibilityState === 'hidden';
      if (!isHidden) {
        lastTs = performance.now();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const tick = (now: number) => {
      if (!isHidden) {
        const dtRealSec = Math.min(0.25, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;
        let nextSec = simSecondsRef.current + dtRealSec * speedMult;

        if (nextSec >= horizonSeconds) {
          const rolledCycles = Math.floor(nextSec / horizonSeconds);
          const daysToAdd = rolledCycles * Math.max(1, Math.round(horizonSeconds / 86400));
          nextSec = nextSec % horizonSeconds;
          const nextDate = addDaysToDateIso(simulationDateRef.current, daysToAdd);
          simulationDateRef.current = nextDate;
          setSimulationDate(nextDate);
          setParams((p) => ({ ...p, simulationDate: nextDate }));
        }

        simSecondsRef.current = nextSec;

        // Commit at ~5.5 Hz (180 ms) to cut full-app React reconciliation while keeping HUD clock responsive
        if (now - lastCommitTs >= 180) {
          lastCommitTs = now;
          setSimSeconds(nextSec);
        }
      } else {
        lastTs = now;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, speedMult, horizonSeconds]);

  const currentDayOffset = Math.floor(simSeconds / 86400);
  const effectiveDateIso = addDaysToDateIso(simulationDate, currentDayOffset);

  const {
    step: currentStep,
    solar: currentSolar,
    weather: currentWeather,
  } = useMemo(
    () =>
      evaluateInstantStepAtSecond(
        simulationResult.steps,
        simSeconds,
        params,
        effectiveDateIso,
        liveWeather
      ),
    [simulationResult.steps, simSeconds, params, effectiveDateIso, liveWeather]
  );

  const activeScenario =
    SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];

  const handleUpdateParams = (patch: Partial<SimulationParams>) => {
    if (patch.simulationDate) {
      setSimulationDate(patch.simulationDate);
    }
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeDate = (nextDate: string) => {
    setSimulationDate(nextDate);
    setParams((prev) => ({ ...prev, simulationDate: nextDate }));
  };

  const handleSelectScenario = (scenario: ScenarioDefinition) => {
    setActiveScenarioId(scenario.id);
    setParams((prev) => ({
      ...prev,
      ...scenario.patchParams,
    }));
    const targetHour =
      scenario.patchParams.outageStartHour !== undefined &&
      scenario.patchParams.outageDurationHours &&
      scenario.patchParams.outageDurationHours < 24
        ? scenario.patchParams.outageStartHour
        : 12;
    commitSimSeconds(targetHour * 3600);
  };

  const handleRunHorizon = (hours: 24 | 72) => {
    setParams((prev) => ({
      ...prev,
      durationHours: hours,
      outageDurationHours:
        hours === 72 && prev.outageDurationHours > 0
          ? 72
          : Math.min(prev.outageDurationHours, hours),
    }));
    commitSimSeconds(0);
    setIsPlaying(true);
  };

  const handleRestartDay = () => {
    const dayStartSec = Math.floor(simSecondsRef.current / 86400) * 86400;
    commitSimSeconds(dayStartSec);
  };

  const handleJumpToSolarMilestone = (milestone: 'sunrise' | 'noon' | 'sunset' | 'midnight') => {
    const dayBase = Math.floor(simSecondsRef.current / 86400) * 86400;
    const targetOffset =
      milestone === 'sunrise'
        ? currentSolar.sunriseSeconds
        : milestone === 'noon'
        ? currentSolar.solarNoonSeconds
        : milestone === 'sunset'
        ? currentSolar.sunsetSeconds
        : 0;
    commitSimSeconds(dayBase + targetOffset);
  };

  const handleReset = () => {
    const today = getTodayEthiopiaDateIso();
    setIsPlaying(false);
    setActiveScenarioId('A');
    simulationDateRef.current = today;
    setSimulationDate(today);
    setParams({ ...DEFAULT_SIMULATION_PARAMS, simulationDate: today });
    commitSimSeconds(11 * 3600 + 30 * 60);
    setSpeedMult(60);
  };

  const handleUpdateTask = (taskId: string, patch: Partial<ResearchTask>) => {
    setResearchTasks((prev) => {
      const next = prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t));
      fetch('/api/team-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: next }),
      }).catch(() => {});
      return next;
    });
  };

  // --- Guided Simulation & Cinematic Project Overview Orchestration ---
  const activeExperienceSteps = useMemo(() => {
    if (!experience) return null;
    return experience.mode === 'guided' ? GUIDED_SIMULATION_STEPS : CINEMATIC_OVERVIEW_STEPS;
  }, [experience]);

  const activeExperienceStep = useMemo(() => {
    if (!activeExperienceSteps || !experience) return null;
    return activeExperienceSteps[experience.stepIndex] ?? activeExperienceSteps[0];
  }, [activeExperienceSteps, experience]);

  const speechTokenRef = useRef(0);
  const spokenCharBaseRef = useRef(0);
  const spokenCharOffsetRef = useRef(0);

  const stopSpeech = useCallback(() => {
    speechTokenRef.current += 1;
    if (!voiceSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech errors
    }
  }, [voiceSupported]);

  const speakGuidedNarration = useCallback(
    (fullText: string, charOffset: number, speed: GuidedPlaybackSpeed) => {
      if (!voiceSupported) return;
      stopSpeech();
      const remaining = sliceRemainingNarration(fullText, charOffset);
      if (!remaining) {
        setExperience((prev) => (prev ? { ...prev, narrationFinished: true } : null));
        return;
      }
      const token = ++speechTokenRef.current;
      spokenCharBaseRef.current = charOffset;
      spokenCharOffsetRef.current = 0;

      try {
        const utter = new SpeechSynthesisUtterance(remaining);
        utter.rate = getGuidedVoiceRate(speed);
        utter.pitch = 1.0;
        utter.onboundary = (ev) => {
          if (speechTokenRef.current === token && typeof ev.charIndex === 'number') {
            spokenCharOffsetRef.current = ev.charIndex;
          }
        };
        utter.onend = () => {
          if (speechTokenRef.current === token) {
            setExperience((prev) => (prev ? { ...prev, narrationFinished: true } : null));
          }
        };
        utter.onerror = () => {
          if (speechTokenRef.current === token) {
            setExperience((prev) => (prev ? { ...prev, narrationFinished: true } : null));
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setExperience((prev) => (prev ? { ...prev, narrationFinished: true } : null));
      }
    },
    [voiceSupported, stopSpeech]
  );

  const applyExperienceStep = useCallback(
    (mode: ExperienceMode, stepIndex: number) => {
      const list = mode === 'guided' ? GUIDED_SIMULATION_STEPS : CINEMATIC_OVERVIEW_STEPS;
      const stepMeta = list[stepIndex] ?? list[0];
      setActiveView('twin_3d');
      setIsPlaying(false);
      setWeatherPanelOpen(false);
      setMobileNavOpen(false);
      setMobileInspectorOpen(false);
      setActiveScenarioId(stepMeta.scenarioId);
      setParams({
        ...DEFAULT_SIMULATION_PARAMS,
        ...stepMeta.simParamsPatch,
        simulationDate: simulationDateRef.current,
      });
      setSelectedAssetId(stepMeta.selectedAssetId);
      commitSimSeconds(stepMeta.simStartSeconds);
    },
    [commitSimSeconds]
  );

  const startExperience = useCallback(
    (mode: ExperienceMode) => {
      if (!preExperienceSnapshotRef.current) {
        preExperienceSnapshotRef.current = {
          scenarioId: activeScenarioId,
          params,
          simSeconds: simSecondsRef.current,
          wasPlaying: isPlaying,
          selectedAssetId,
          activeView,
        };
      }
      stopSpeech();
      spokenCharBaseRef.current = 0;
      spokenCharOffsetRef.current = 0;
      applyExperienceStep(mode, 0);
      setExperience((prev) => {
        const nextNonce = (prev?.cameraNonce ?? 0) + 1;
        return {
          mode,
          stepIndex: 0,
          elapsedStepSec: 0,
          cameraElapsedSec: 0,
          isPlaying: true,
          speed: prev?.speed ?? 1,
          voiceEnabled: prev?.voiceEnabled ?? false,
          cameraNonce: nextNonce,
          cameraArrivedNonce: 0,
          narrationFinished: false,
        };
      });
    },
    [activeScenarioId, params, isPlaying, selectedAssetId, activeView, applyExperienceStep, stopSpeech]
  );

  const exitExperience = useCallback(() => {
    stopSpeech();
    setExperience(null);
    setGuidedSubjectBounds(null);
    setGuidedAnchorCallouts([]);
    const snap = preExperienceSnapshotRef.current;
    preExperienceSnapshotRef.current = null;
    if (snap) {
      setActiveScenarioId(snap.scenarioId);
      setParams(snap.params);
      commitSimSeconds(snap.simSeconds);
      setSelectedAssetId(snap.selectedAssetId);
      setIsPlaying(snap.wasPlaying);
      setActiveView(snap.activeView);
    }
  }, [stopSpeech, commitSimSeconds]);

  const jumpExperienceStep = useCallback(
    (nextIndex: number, keepPlaying?: boolean) => {
      const curr = experienceRef.current;
      if (!curr) return;
      const list = curr.mode === 'guided' ? GUIDED_SIMULATION_STEPS : CINEMATIC_OVERVIEW_STEPS;
      const clamped = Math.max(0, Math.min(list.length - 1, nextIndex));
      stopSpeech();
      spokenCharBaseRef.current = 0;
      spokenCharOffsetRef.current = 0;
      applyExperienceStep(curr.mode, clamped);
      setExperience((prev) =>
        prev
          ? {
              ...prev,
              stepIndex: clamped,
              elapsedStepSec: 0,
              cameraElapsedSec: 0,
              isPlaying: keepPlaying ?? prev.isPlaying,
              cameraNonce: prev.cameraNonce + 1,
              cameraArrivedNonce: 0,
              narrationFinished: false,
            }
          : null
      );
    },
    [applyExperienceStep, stopSpeech]
  );

  const handleGuidedCameraArrived = useCallback((arrivedNonce: number) => {
    setExperience((prev) => {
      if (!prev || prev.cameraNonce !== arrivedNonce || prev.cameraArrivedNonce === arrivedNonce) {
        return prev;
      }
      return { ...prev, cameraArrivedNonce: arrivedNonce };
    });
  }, []);

  const handleGuidedSubjectUpdate = useCallback(
    (bounds: ProjectedSubjectBounds | null, callouts: GuidedAnchorCallout[]) => {
      setGuidedSubjectBounds(bounds);
      setGuidedAnchorCallouts(callouts);
    },
    []
  );

  // Synchronized Guided Section Timeline:
  // Never advances before camera arrives, 3D animation finishes, reading dwell completes, AND voice narration (if enabled) finishes.
  useEffect(() => {
    if (!experience || !experience.isPlaying || !activeExperienceSteps || !activeExperienceStep) {
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();
    let lastCommitTs = lastTs;
    let accumElapsed = experience.elapsedStepSec;
    let cameraElapsed = experience.cameraElapsedSec;
    let advancedTriggered = false;
    let isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';

    const onVisibilityChange = () => {
      isHidden = document.visibilityState === 'hidden';
      if (!isHidden) {
        lastTs = performance.now();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const tick = (now: number) => {
      const latestExp = experienceRef.current;
      if (!latestExp || !latestExp.isPlaying || advancedTriggered) return;

      if (!isHidden) {
        const dt = Math.min(0.25, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;
        cameraElapsed += dt;

        let cameraArrived = latestExp.cameraArrivedNonce === latestExp.cameraNonce;
        const cameraSafetyMaxSec = Math.max(1.5, 4.5 / Math.max(0.5, latestExp.speed));
        if (!cameraArrived && cameraElapsed >= cameraSafetyMaxSec) {
          cameraArrived = true;
        }

        // Elapsed demonstration clock advances during live playback
        accumElapsed += dt;

        const timing = evaluateGuidedStepState({
          elapsedSec: accumElapsed,
          cameraArrived,
          cameraElapsedSec: cameraElapsed,
          minReadSec: activeExperienceStep.minReadSec,
          demonstrationDurationSec: activeExperienceStep.durationSec,
          voiceEnabled: latestExp.voiceEnabled,
          voiceSupported,
          narrationFinished: latestExp.narrationFinished,
          speed: latestExp.speed,
        });

        if (timing.readyToAdvance) {
          advancedTriggered = true;
          commitSimSeconds(activeExperienceStep.simEndSeconds);
          const isLast = latestExp.stepIndex >= activeExperienceSteps.length - 1;
          if (isLast) {
            setExperience((prev) =>
              prev
                ? {
                    ...prev,
                    elapsedStepSec: accumElapsed,
                    cameraElapsedSec: cameraElapsed,
                    cameraArrivedNonce: prev.cameraNonce,
                    isPlaying: false,
                  }
                : null
            );
            return;
          }
          window.setTimeout(() => {
            jumpExperienceStep(latestExp.stepIndex + 1, true);
          }, 0);
          return;
        }

        if (now - lastCommitTs >= 140) {
          lastCommitTs = now;
          const effectiveDemoSec = Math.max(
            5,
            activeExperienceStep.durationSec / Math.max(0.5, latestExp.speed)
          );
          const frac = Math.max(0, Math.min(1, accumElapsed / effectiveDemoSec));
          const interpSimSec =
            activeExperienceStep.simStartSeconds +
            (activeExperienceStep.simEndSeconds - activeExperienceStep.simStartSeconds) * frac;
          commitSimSeconds(interpSimSec);
          setExperience((prev) =>
            prev
              ? {
                  ...prev,
                  elapsedStepSec: accumElapsed,
                  cameraElapsedSec: cameraElapsed,
                  cameraArrivedNonce: cameraArrived ? prev.cameraNonce : prev.cameraArrivedNonce,
                }
              : null
          );
        }
      } else {
        lastTs = now;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      window.cancelAnimationFrame(rafId);
    };
  }, [
    experience?.mode,
    experience?.stepIndex,
    experience?.isPlaying,
    experience?.cameraNonce,
    activeExperienceSteps,
    activeExperienceStep,
    voiceSupported,
    jumpExperienceStep,
    commitSimSeconds,
  ]);

  // Synchronized Web Speech Narration (step/play/voice trigger; speed changes resume from exact offset via dedicated handler)
  useEffect(() => {
    if (!voiceSupported) return;
    stopSpeech();
    const curr = experienceRef.current;
    if (!curr || !curr.voiceEnabled || !curr.isPlaying || !activeExperienceStep) {
      return;
    }
    const resumeAt = curr.elapsedStepSec > 0.3
      ? spokenCharBaseRef.current + spokenCharOffsetRef.current
      : 0;
    speakGuidedNarration(activeExperienceStep.narrationText, resumeAt, curr.speed);
    return () => {
      stopSpeech();
    };
  }, [
    voiceSupported,
    experience?.mode,
    experience?.stepIndex,
    experience?.voiceEnabled,
    experience?.isPlaying,
    experience?.cameraNonce,
    activeExperienceStep,
    speakGuidedNarration,
    stopSpeech,
  ]);

  const handleChangeExperienceSpeed = useCallback(
    (nextSpeed: GuidedPlaybackSpeed) => {
      const curr = experienceRef.current;
      if (!curr) return;
      setExperience((prev) => (prev ? { ...prev, speed: nextSpeed } : null));
      if (
        voiceSupported &&
        curr.voiceEnabled &&
        curr.isPlaying &&
        !curr.narrationFinished &&
        activeExperienceStep
      ) {
        const resumeAt = spokenCharBaseRef.current + spokenCharOffsetRef.current;
        speakGuidedNarration(activeExperienceStep.narrationText, resumeAt, nextSpeed);
      }
    },
    [voiceSupported, activeExperienceStep, speakGuidedNarration]
  );

  const handleToggleExperiencePlay = useCallback(() => {
    const curr = experienceRef.current;
    if (!curr) return;
    const list = curr.mode === 'guided' ? GUIDED_SIMULATION_STEPS : CINEMATIC_OVERVIEW_STEPS;
    const stepMeta = list[curr.stepIndex] ?? list[0];
    const isFinishedLast =
      curr.stepIndex === list.length - 1 &&
      !curr.isPlaying &&
      evaluateGuidedStepState({
        elapsedSec: curr.elapsedStepSec,
        cameraArrived: curr.cameraArrivedNonce === curr.cameraNonce,
        cameraElapsedSec: curr.cameraElapsedSec,
        minReadSec: stepMeta.minReadSec,
        demonstrationDurationSec: stepMeta.durationSec,
        voiceEnabled: curr.voiceEnabled,
        voiceSupported,
        narrationFinished: curr.narrationFinished,
        speed: curr.speed,
      }).readyToAdvance;

    if (isFinishedLast) {
      jumpExperienceStep(0, true);
      return;
    }
    setExperience((prev) => (prev ? { ...prev, isPlaying: !prev.isPlaying } : null));
  }, [voiceSupported, jumpExperienceStep]);

  const dismissWelcome = useCallback((dontShowAgain: boolean) => {
    setWelcomeOpen(false);
    try {
      if (dontShowAgain) {
        localStorage.setItem(WELCOME_DISMISSED_STORAGE_KEY, 'true');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const guidedTimingState = useMemo(() => {
    if (!experience || !activeExperienceStep) return null;
    return evaluateGuidedStepState({
      elapsedSec: experience.elapsedStepSec,
      cameraArrived: experience.cameraArrivedNonce === experience.cameraNonce,
      cameraElapsedSec: experience.cameraElapsedSec,
      minReadSec: activeExperienceStep.minReadSec,
      demonstrationDurationSec: activeExperienceStep.durationSec,
      voiceEnabled: experience.voiceEnabled,
      voiceSupported,
      narrationFinished: experience.narrationFinished,
      speed: experience.speed,
    });
  }, [experience, activeExperienceStep, voiceSupported]);

  const guidedOverlayProps = useMemo(() => {
    if (!experience || !activeExperienceStep) return null;
    return {
      active: true,
      cameraPos: activeExperienceStep.cameraPos,
      cameraTarget: activeExperienceStep.cameraTarget,
      nonce: experience.cameraNonce,
      highlightedAssetIds: activeExperienceStep.highlightedAssetIds,
      showFlows: activeExperienceStep.showFlows,
      showLabels: activeExperienceStep.showLabels,
      showCommsNetwork: activeExperienceStep.showCommsNetwork,
      showMicrogridBoundary: activeExperienceStep.showMicrogridBoundary,
      isPlaying: experience.isPlaying,
      speed: experience.speed,
    };
  }, [experience, activeExperienceStep]);

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#07090E] text-slate-100 overflow-hidden"
      data-scenario={activeScenarioId}
      data-playing={String(isPlaying)}
    >
      <TopTelemetryBar
        activeScenario={activeScenario}
        currentStep={currentStep}
        solar={currentSolar}
        weather={currentWeather}
        simulationDate={effectiveDateIso}
        speedMult={speedMult}
        weatherPanelOpen={weatherPanelOpen}
        onToggleWeatherPanel={() => setWeatherPanelOpen((v) => !v)}
        strategy={params.strategy}
        engineLabel={simulationResult.engineLabel}
        backendStatus={backendStatus}
        backendSimLoading={backendSimLoading}
        onOpenBackendConfig={() => {
          if (experience) exitExperience();
          setActiveView('scientific_register');
        }}
        onExportCsv={() =>
          exportSimulationCsv(simulationResult, {
            simulationDate,
            weatherMode: currentWeather.mode,
            weatherCondition: currentWeather.condition,
            simulationSpeed: speedMult,
          })
        }
        onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
        onToggleMobileInspector={() => setMobileInspectorOpen((v) => !v)}
        guidedActive={Boolean(experience)}
        onStartGuided={() => startExperience('guided')}
        onStartOverview={() => startExperience('overview')}
        onOpenWelcome={() => setWelcomeOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!experience && (
          <LeftSidebar
            activeView={activeView}
            onSelectView={setActiveView}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
            onStartGuided={() => startExperience('guided')}
            onStartOverview={() => startExperience('overview')}
          />
        )}

        <main className="flex-1 min-w-0 min-h-0 relative overflow-hidden">
          <div className={activeView === 'twin_3d' ? 'w-full h-full' : 'hidden'}>
            <AdamaNeighborhoodScene
              assets={ADAMA_ASSETS}
              step={currentStep}
              solar={currentSolar}
              weather={currentWeather}
              allSteps={simulationResult.steps}
              params={params}
              onUpdateParams={handleUpdateParams}
              selectedAssetId={selectedAssetId}
              onSelectAsset={setSelectedAssetId}
              cloudCoverPct={currentWeather.cloudCoverPct}
              floodActive={
                params.floodSeverityActive ||
                (currentWeather.condition === 'thunderstorm' && currentWeather.rainfallMmPerHr >= 24)
              }
              speedMult={experience ? experience.speed : speedMult}
              isPlaying={isPlaying && activeView === 'twin_3d'}
              importedFeatures={importedGeoFeatures}
              showActualGisLayer={showActualGisLayer}
              focusRequest={inspectFocusRequest}
              guidedOverlay={guidedOverlayProps}
              onGuidedCameraArrived={handleGuidedCameraArrived}
              onGuidedSubjectUpdate={handleGuidedSubjectUpdate}
            />
          </div>

          {experience &&
            activeExperienceSteps &&
            activeExperienceStep &&
            guidedTimingState &&
            activeView === 'twin_3d' && (
              <GuidedSimulationOverlay
                mode={experience.mode}
                steps={activeExperienceSteps}
                currentStepIndex={experience.stepIndex}
                stepProgressPct={guidedTimingState.progressPct}
                phase={guidedTimingState.phase}
                readyToAdvance={guidedTimingState.readyToAdvance}
                isPlaying={experience.isPlaying}
                speed={experience.speed}
                voiceEnabled={experience.voiceEnabled}
                voiceSupported={voiceSupported}
                currentStepData={currentStep}
                formattedTime={currentSolar.formattedTime}
                pythonBackendConnected={backendStatus.connected}
                assets={ADAMA_ASSETS}
                selectedAssetId={selectedAssetId}
                onSelectAsset={setSelectedAssetId}
                projectedSubjectBounds={guidedSubjectBounds}
                anchorCallouts={guidedAnchorCallouts}
                onTogglePlay={handleToggleExperiencePlay}
                onPrevStep={() => jumpExperienceStep(experience.stepIndex - 1)}
                onNextStep={() => jumpExperienceStep(experience.stepIndex + 1)}
                onSelectStep={(idx) => jumpExperienceStep(idx)}
                onReplayStep={() => jumpExperienceStep(experience.stepIndex, true)}
                onRestartAll={() => jumpExperienceStep(0, true)}
                onSkipIntro={() => jumpExperienceStep(1, true)}
                onChangeSpeed={handleChangeExperienceSpeed}
                onToggleVoice={() =>
                  setExperience((prev) =>
                    prev ? { ...prev, voiceEnabled: !prev.voiceEnabled } : null
                  )
                }
                onExit={exitExperience}
              />
            )}

          {/* Interactive Collapsible Weather Control Panel */}
          {!experience && (
            <WeatherControlPanel
              open={weatherPanelOpen}
              onClose={() => setWeatherPanelOpen(false)}
              weather={currentWeather}
              solar={currentSolar}
              params={params}
              onUpdateParams={handleUpdateParams}
              liveWeather={liveWeather}
              liveWeatherLoading={liveWeatherLoading}
              onRefreshLiveWeather={refreshLiveWeather}
            />
          )}

          {activeView === 'gis_map' && (
            <GisMapView
              assets={ADAMA_ASSETS}
              importedFeatures={importedGeoFeatures}
              centroid={gisCentroid}
              onImportFeatures={(features, centroid) => {
                setImportedGeoFeatures(features);
                setGisCentroid(centroid);
              }}
              showActualGisLayer={showActualGisLayer}
              onToggleActualGisLayer={setShowActualGisLayer}
              onSelectAsset={(id) => {
                setSelectedAssetId(id);
              }}
              floodActive={params.floodSeverityActive}
            />
          )}

          {activeView === 'network' && (
            <ElectricalNetworkView
              step={currentStep}
              params={params}
              assets={ADAMA_ASSETS}
              onSelectAsset={setSelectedAssetId}
              backendStatus={backendStatus}
              onOpenBackendConfig={() => setActiveView('scientific_register')}
            />
          )}

          {activeView === 'scenarios' && (
            <ScenariosView
              activeScenarioId={activeScenarioId}
              params={params}
              onSelectScenario={handleSelectScenario}
            />
          )}

          {activeView === 'ai_optimization' && (
            <AiOptimizationView
              params={params}
              activeScenarioId={activeScenarioId}
              result={simulationResult}
              onUpdateParams={handleUpdateParams}
              backendStatus={backendStatus}
              backendSimLoading={backendSimLoading}
              onOpenBackendConfig={() => setActiveView('scientific_register')}
            />
          )}

          {activeView === 'rooftop_solar' && (
            <CommunityRooftopSolarView
              currentStep={currentStep}
              allSteps={simulationResult.steps}
              params={params}
              onUpdateParams={handleUpdateParams}
              onInspectIn3D={(buildingId) => {
                setSelectedAssetId(buildingId);
                setInspectFocusRequest((prev) => ({
                  buildingId,
                  nonce: (prev?.nonce ?? 0) + 1,
                }));
                setActiveView('twin_3d');
              }}
            />
          )}

          {activeView === 'analytics' && (
            <ResearchAnalyticsView
              result={simulationResult}
              params={params}
              onOpenRooftopDashboard={() => setActiveView('rooftop_solar')}
            />
          )}

          {activeView === 'team_progress' && (
            <TeamProgressView tasks={researchTasks} onUpdateTask={handleUpdateTask} />
          )}

          {activeView === 'scientific_register' && (
            <ScientificRegisterView
              params={params}
              result={simulationResult}
              members={RESEARCH_MEMBERS}
              tasks={researchTasks}
              backendStatus={backendStatus}
              onSaveBackendUrl={handleSaveBackendUrl}
              onResetBackendUrl={handleResetBackendUrl}
              onRefreshBackendStatus={() => refreshBackendStatus()}
            />
          )}
        </main>

        {!experience && (
          <RightInspectorPanel
            assets={ADAMA_ASSETS}
            selectedAssetId={selectedAssetId}
            onSelectAsset={setSelectedAssetId}
            params={params}
            onUpdateParams={handleUpdateParams}
            currentStep={currentStep}
            allSteps={simulationResult.steps}
            mobileOpen={mobileInspectorOpen}
            onCloseMobile={() => setMobileInspectorOpen(false)}
          />
        )}
      </div>

      {!experience && (
        <BottomSimulationDock
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((v) => !v)}
          onReset={handleReset}
          onRestartDay={handleRestartDay}
          simulationDate={effectiveDateIso}
          onChangeDate={handleChangeDate}
          simSeconds={simSeconds}
          totalHours={simulationResult.steps.length}
          onSeekSeconds={commitSimSeconds}
          onJumpToSolarMilestone={handleJumpToSolarMilestone}
          speedMult={speedMult}
          onChangeSpeed={setSpeedMult}
          solar={currentSolar}
          weather={currentWeather}
          weatherPanelOpen={weatherPanelOpen}
          onToggleWeatherPanel={() => setWeatherPanelOpen((v) => !v)}
          params={params}
          onRunHorizon={handleRunHorizon}
          currentStep={currentStep}
        />
      )}

      <WelcomeIntroModal
        open={welcomeOpen}
        onExploreFree={(dontShowAgain) => {
          dismissWelcome(dontShowAgain);
        }}
        onStartGuided={(dontShowAgain) => {
          dismissWelcome(dontShowAgain);
          startExperience('guided');
        }}
        onStartOverview={(dontShowAgain) => {
          dismissWelcome(dontShowAgain);
          startExperience('overview');
        }}
      />
    </div>
  );
}

