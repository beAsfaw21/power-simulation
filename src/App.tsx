import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADAMA_ASSETS,
  DEFAULT_SIMULATION_PARAMS,
  INITIAL_RESEARCH_TASKS,
  RESEARCH_MEMBERS,
  SCENARIOS,
} from './data/adamaDefaults';
import { runMicrogridSimulation } from './engine/microgridEngine';
import {
  AppView,
  ImportedGeoFeature,
  PythonBackendStatus,
  ResearchTask,
  ScenarioDefinition,
  ScenarioId,
  SimulationParams,
  SimulationResult,
} from './types/microgrid';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { LeftSidebar } from './components/LeftSidebar';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { BottomSimulationDock } from './components/BottomSimulationDock';
import { AdamaNeighborhoodScene } from './components/three/AdamaNeighborhoodScene';
import { GisMapView } from './components/views/GisMapView';
import { ElectricalNetworkView } from './components/views/ElectricalNetworkView';
import { ScenariosView } from './components/views/ScenariosView';
import { AiOptimizationView } from './components/views/AiOptimizationView';
import { ResearchAnalyticsView } from './components/views/ResearchAnalyticsView';
import { TeamProgressView } from './components/views/TeamProgressView';
import { ScientificRegisterView } from './components/views/ScientificRegisterView';
import { exportSimulationCsv } from './utils/exportUtils';

const TEAM_STORAGE_KEY = 'adama_microgrid_team_tasks_v1';
const BACKEND_URL_STORAGE_KEY = 'adama_python_backend_url_v1';
const DEFAULT_LOCAL_PYTHON_URL = 'http://localhost:8000';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('twin_3d');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId>('A');
  const [params, setParams] = useState<SimulationParams>(DEFAULT_SIMULATION_PARAMS);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('solar_pv_park');

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMult, setSpeedMult] = useState<number>(2);
  const [currentHourIndex, setCurrentHourIndex] = useState<number>(11); // Start at 11:00 EAT Adama midday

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

  // Sync team tasks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(researchTasks));
    } catch {
      // ignore
    }
  }, [researchTasks]);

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

  // Local transparent TypeScript prototype model (always available offline)
  const localPrototypeResult = useMemo(
    () => ({
      ...runMicrogridSimulation(params, activeScenarioId, ADAMA_ASSETS),
      pythonBackendConnected: false,
    }),
    [params, activeScenarioId]
  );

  // When Python FastAPI backend is connected, fetch live Python solver results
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
        params,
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
          setBackendSimResult({ ...data, pythonBackendConnected: true });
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
  }, [backendStatus.connected, backendStatus.backendUrl, params, activeScenarioId]);

  const simulationResult =
    backendStatus.connected && backendSimResult ? backendSimResult : localPrototypeResult;

  // Clamp hour index when duration changes (24h <-> 72h)
  useEffect(() => {
    if (currentHourIndex >= simulationResult.steps.length) {
      setCurrentHourIndex(0);
    }
  }, [simulationResult.steps.length, currentHourIndex]);

  // Simulation Playback Loop
  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = Math.max(180, Math.round(900 / speedMult));
    const timer = window.setInterval(() => {
      setCurrentHourIndex((prev) => (prev + 1) % simulationResult.steps.length);
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMult, simulationResult.steps.length]);

  const currentStep =
    simulationResult.steps[currentHourIndex] ?? simulationResult.steps[0];
  const activeScenario =
    SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];

  const handleUpdateParams = (patch: Partial<SimulationParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectScenario = (scenario: ScenarioDefinition) => {
    setActiveScenarioId(scenario.id);
    setParams((prev) => ({
      ...prev,
      ...scenario.patchParams,
    }));
    setCurrentHourIndex(
      scenario.patchParams.outageStartHour !== undefined &&
        scenario.patchParams.outageDurationHours &&
        scenario.patchParams.outageDurationHours < 24
        ? scenario.patchParams.outageStartHour
        : 12
    );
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
    setCurrentHourIndex(0);
    setIsPlaying(true);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveScenarioId('A');
    setParams(DEFAULT_SIMULATION_PARAMS);
    setCurrentHourIndex(11);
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

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#07090E] text-slate-100 overflow-hidden"
      data-scenario={activeScenarioId}
      data-playing={String(isPlaying)}
    >
      <TopTelemetryBar
        activeScenario={activeScenario}
        currentStep={currentStep}
        strategy={params.strategy}
        engineLabel={simulationResult.engineLabel}
        backendStatus={backendStatus}
        backendSimLoading={backendSimLoading}
        onOpenBackendConfig={() => setActiveView('scientific_register')}
        onExportCsv={() => exportSimulationCsv(simulationResult)}
        onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
        onToggleMobileInspector={() => setMobileInspectorOpen((v) => !v)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          activeView={activeView}
          onSelectView={setActiveView}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main className="flex-1 min-w-0 min-h-0 relative overflow-hidden">
          <div className={activeView === 'twin_3d' ? 'w-full h-full' : 'hidden'}>
            <AdamaNeighborhoodScene
              assets={ADAMA_ASSETS}
              step={currentStep}
              allSteps={simulationResult.steps}
              params={params}
              onUpdateParams={handleUpdateParams}
              selectedAssetId={selectedAssetId}
              onSelectAsset={setSelectedAssetId}
              cloudCoverPct={params.cloudCoverPct}
              floodActive={params.floodSeverityActive}
              speedMult={speedMult}
              isPlaying={isPlaying && activeView === 'twin_3d'}
              importedFeatures={importedGeoFeatures}
              showActualGisLayer={showActualGisLayer}
            />
          </div>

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

          {activeView === 'analytics' && (
            <ResearchAnalyticsView result={simulationResult} params={params} />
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
      </div>

      <BottomSimulationDock
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((v) => !v)}
        onReset={handleReset}
        speedMult={speedMult}
        onChangeSpeed={setSpeedMult}
        currentHourIndex={currentHourIndex}
        totalHours={simulationResult.steps.length}
        onSeekHour={(h) => {
          setIsPlaying(false);
          setCurrentHourIndex(h);
        }}
        params={params}
        onUpdateParams={handleUpdateParams}
        onRunHorizon={handleRunHorizon}
        currentStep={currentStep}
      />
    </div>
  );
}
