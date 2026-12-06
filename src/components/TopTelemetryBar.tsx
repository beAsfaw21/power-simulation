import React from 'react';
import { Download, Menu, ShieldAlert, Cpu, SlidersHorizontal, Unplug, CheckCircle2 } from 'lucide-react';
import {
  DispatchStrategy,
  HourlySimulationStep,
  PythonBackendStatus,
  ScenarioDefinition,
} from '../types/microgrid';

interface TopTelemetryBarProps {
  activeScenario: ScenarioDefinition;
  currentStep: HourlySimulationStep;
  strategy: DispatchStrategy;
  engineLabel: string;
  backendStatus: PythonBackendStatus;
  backendSimLoading?: boolean;
  onOpenBackendConfig: () => void;
  onExportCsv: () => void;
  onToggleMobileNav: () => void;
  onToggleMobileInspector: () => void;
}

const STRATEGY_LABELS: Record<DispatchStrategy, string> = {
  rule_based: 'Rule-Based EMS',
  optimization: 'Equity Optimization',
  ai_optimization: 'AI Forecast + Opt',
};

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  activeScenario,
  currentStep,
  strategy,
  engineLabel,
  backendStatus,
  backendSimLoading = false,
  onOpenBackendConfig,
  onExportCsv,
  onToggleMobileNav,
  onToggleMobileInspector,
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

  return (
    <header className="h-12 bg-[#0B0F17] border-b border-slate-800 px-3 lg:px-4 flex items-center justify-between gap-3 shrink-0">
      {/* Zone 1: Brand Title & Backend Connection Indicator */}
      <div className="flex items-center gap-2.5 min-w-0 shrink">
        <button
          type="button"
          onClick={onToggleMobileNav}
          aria-label="Toggle navigation sidebar"
          className="lg:hidden p-1.5 rounded border border-slate-800 text-slate-300 hover:bg-slate-800 shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
        <span className="text-sm lg:text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap truncate">
          Adama Microgrid Digital Twin
        </span>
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
                ? 'Python FastAPI (Solving...)'
                : 'Python Backend: Connected'
              : 'Python Backend: Disconnected'}
          </span>
        </button>
        <span className="hidden 2xl:inline text-xs text-slate-500 whitespace-nowrap truncate">
          <Cpu className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-cyan-400" />
          {engineLabel}
        </span>
      </div>

      {/* Zone 2: Live Simulation Telemetry (Compact on md/lg, full on xl+) */}
      <div className="hidden md:flex items-center gap-2.5 lg:gap-3.5 text-xs font-mono-tabular text-slate-300 whitespace-nowrap min-w-0 overflow-hidden">
        <span className="truncate">
          <span className="text-slate-500 mr-1">Scenario</span>
          <span className="text-cyan-300 font-medium">{activeScenario.code}</span>
          <span className="hidden lg:inline text-cyan-300 font-medium"> · {activeScenario.shortTitle}</span>
        </span>
        <span className="hidden xl:inline text-slate-700" aria-hidden="true">/</span>
        <span className="hidden xl:inline">
          <span className="text-slate-500 mr-1.5">Controller</span>
          <span className="text-slate-200">{STRATEGY_LABELS[strategy]}</span>
        </span>
        <span className="text-slate-700" aria-hidden="true">/</span>
        <span>
          <span className="text-slate-500 mr-1">Clock</span>
          <span className="text-slate-100 font-semibold">{currentStep.label} EAT</span>
        </span>
        <span className="hidden lg:inline text-slate-700" aria-hidden="true">/</span>
        <span className={`hidden lg:inline font-medium ${statusTone}`}>
          {currentStep.networkStatus === 'Flood Isolation' && (
            <ShieldAlert className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
          )}
          {statusText}
        </span>
      </div>

      {/* Zone 3: Primary Action & Mobile Inspector Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileInspector}
          aria-label="Toggle component telemetry inspector"
          className="md:hidden px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 flex items-center gap-1.5 whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span>Inspector</span>
        </button>
        <button
          type="button"
          onClick={onExportCsv}
          className="px-2.5 sm:px-3 py-1.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export CSV</span>
        </button>
      </div>
    </header>
  );
};
