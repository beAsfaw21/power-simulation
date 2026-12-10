import React from 'react';
import {
  Download,
  Menu,
  ShieldAlert,
  Cpu,
  SlidersHorizontal,
  Unplug,
  CheckCircle2,
  CloudSun,
  Play,
  Film,
  HelpCircle,
} from 'lucide-react';
import {
  DispatchStrategy,
  HourlySimulationStep,
  InstantWeatherState,
  PythonBackendStatus,
  ScenarioDefinition,
  SolarGeometry,
} from '../types/microgrid';

interface TopTelemetryBarProps {
  activeScenario: ScenarioDefinition;
  currentStep: HourlySimulationStep;
  solar?: SolarGeometry;
  weather?: InstantWeatherState;
  simulationDate?: string;
  speedMult?: number;
  weatherPanelOpen?: boolean;
  onToggleWeatherPanel?: () => void;
  strategy: DispatchStrategy;
  engineLabel: string;
  backendStatus: PythonBackendStatus;
  backendSimLoading?: boolean;
  onOpenBackendConfig: () => void;
  onExportCsv: () => void;
  onToggleMobileNav: () => void;
  onToggleMobileInspector: () => void;
  guidedActive?: boolean;
  onStartGuided?: () => void;
  onStartOverview?: () => void;
  onOpenWelcome?: () => void;
}

const STRATEGY_LABELS: Record<DispatchStrategy, string> = {
  rule_based: 'Rule-Based EMS',
  optimization: 'Equity Optimization',
  ai_optimization: 'AI Forecast + Opt',
};

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  activeScenario,
  currentStep,
  solar,
  weather,
  simulationDate = '2026-06-21',
  speedMult = 60,
  weatherPanelOpen = false,
  onToggleWeatherPanel,
  strategy,
  engineLabel,
  backendStatus,
  backendSimLoading = false,
  onOpenBackendConfig,
  onExportCsv,
  onToggleMobileNav,
  onToggleMobileInspector,
  guidedActive = false,
  onStartGuided,
  onStartOverview,
  onOpenWelcome,
}) => {
  const statusText =
    currentStep.networkStatus === 'Nominal'
      ? 'Nominal Grid + PV'
      : currentStep.networkStatus === 'Islanded'
      ? 'Islanded Autonomous'
      : currentStep.networkStatus === 'Flood Isolation'
      ? 'Flood Isolation Active'
      : currentStep.networkStatus;

  const statusTone =
    currentStep.networkStatus === 'Nominal'
      ? 'text-emerald-400'
      : currentStep.networkStatus === 'Islanded'
      ? 'text-amber-400'
      : 'text-rose-400';

  const displayTime = solar?.formattedTime ?? currentStep.label;
  const displayDate = solar?.dateIso ?? simulationDate;

  return (
    <header className="h-12 bg-[#0B0F17] border-b border-slate-800 px-2.5 lg:px-4 flex items-center justify-between gap-2 shrink-0">
      {/* Zone 1: Brand Title & Prototype / Backend Indicators */}
      <div className="flex items-center gap-2 min-w-0 shrink">
        <button
          type="button"
          onClick={onToggleMobileNav}
          aria-label="Toggle navigation sidebar"
          className="lg:hidden p-1.5 rounded border border-slate-800 text-slate-300 hover:bg-slate-800 shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-sm lg:text-[15px] font-semibold tracking-tight text-slate-100 whitespace-nowrap truncate">
            ResilientGrid-AI
          </span>
          <span className="hidden xl:inline text-[11px] text-slate-400 whitespace-nowrap">
            Adama Microgrid Prototype
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenBackendConfig}
          title={backendStatus.message}
          className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            backendStatus.connected
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/60'
              : 'bg-amber-950/40 border-amber-500/40 text-amber-300 hover:bg-amber-950/60'
          }`}
        >
          {backendStatus.connected ? (
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
          ) : (
            <Unplug className="w-3 h-3 text-amber-400 shrink-0" />
          )}
          <span>
            {backendStatus.connected
              ? backendSimLoading
                ? 'Python (Solving...)'
                : 'Python: Connected'
              : 'Browser Prototype'}
          </span>
        </button>
        <span className="hidden 2xl:inline text-xs text-slate-500 whitespace-nowrap truncate">
          <Cpu className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-cyan-400" />
          {engineLabel}
        </span>
      </div>

      {/* Zone 2: Live Ethiopia Clock, Weather & Scenario Telemetry */}
      <div className="hidden xl:flex items-center gap-2 text-xs font-mono-tabular text-slate-300 whitespace-nowrap min-w-0 overflow-hidden">
        <span className="truncate">
          <span className="text-cyan-300 font-medium">{activeScenario.code}</span>
          <span className="hidden 2xl:inline text-slate-400 ml-1">· {STRATEGY_LABELS[strategy]}</span>
        </span>
        <span className="text-slate-700" aria-hidden="true">|</span>
        <span title="Ethiopia Standard Time (Africa/Addis_Ababa)">
          <span className="text-slate-400 mr-1">{displayDate}</span>
          <span className="text-slate-100 font-semibold">{displayTime}</span>
          <span className="text-slate-500 ml-1">EAT</span>
          {!guidedActive && (
            <span className="text-cyan-400 ml-1">({speedMult}x)</span>
          )}
        </span>
        {weather && (
          <>
            <span className="hidden 2xl:inline text-slate-700" aria-hidden="true">|</span>
            <span className="hidden 2xl:inline text-slate-200">
              {weather.conditionLabel} · {weather.temperatureC.toFixed(1)}°C
            </span>
          </>
        )}
        <span className="text-slate-700" aria-hidden="true">|</span>
        <span className={`font-medium ${statusTone}`}>
          {currentStep.networkStatus === 'Flood Isolation' && (
            <ShieldAlert className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
          )}
          {statusText}
        </span>
      </div>

      {/* Zone 3: Guided Simulation CTA, Overview Film, Weather, Inspector & Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onStartGuided && (
          <button
            type="button"
            onClick={onStartGuided}
            title="Start 8-step interactive 3D walkthrough of how the microgrid works"
            className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded border border-cyan-400/60 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 text-cyan-300 fill-cyan-300 shrink-0" />
            <span className="hidden md:inline">Watch How the Microgrid Works</span>
            <span className="md:hidden">Guided Tour</span>
          </button>
        )}

        {onStartOverview && (
          <button
            type="button"
            onClick={onStartOverview}
            title="Watch 2-minute narrated 3D project introduction"
            className="hidden sm:flex px-2 py-1.5 text-xs font-medium rounded border border-slate-700 bg-[#07090E] hover:bg-slate-800 text-amber-200 items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Film className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="hidden lg:inline">2-Min Overview</span>
          </button>
        )}

        {onOpenWelcome && (
          <button
            type="button"
            onClick={onOpenWelcome}
            title="About ResilientGrid-AI & Prototype Scope"
            aria-label="About ResilientGrid-AI and Prototype Scope"
            className="p-1.5 rounded border border-slate-700 bg-[#07090E] hover:bg-slate-800 text-slate-300 transition-colors shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
          </button>
        )}

        {onToggleWeatherPanel && !guidedActive && (
          <button
            type="button"
            onClick={onToggleWeatherPanel}
            aria-pressed={weatherPanelOpen}
            title="Open weather and irradiance controls"
            className={`px-2 py-1.5 text-xs font-medium rounded border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              weatherPanelOpen
                ? 'bg-cyan-600/25 border-cyan-500/60 text-cyan-200'
                : 'bg-[#07090E] border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <CloudSun className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden 2xl:inline">Weather</span>
          </button>
        )}

        {!guidedActive && (
          <button
            type="button"
            onClick={onToggleMobileInspector}
            aria-label="Toggle component telemetry inspector"
            className="md:hidden px-2 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 flex items-center gap-1 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportCsv}
          title="Download 24-hour simulation results as CSV"
          className="px-2 sm:px-2.5 py-1.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">CSV</span>
        </button>
      </div>
    </header>
  );
};

