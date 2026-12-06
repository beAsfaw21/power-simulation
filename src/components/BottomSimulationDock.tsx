import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  HourlySimulationStep,
  SimulationParams,
  WeatherProfile,
} from '../types/microgrid';

interface BottomSimulationDockProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  speedMult: number;
  onChangeSpeed: (speed: number) => void;
  currentHourIndex: number;
  totalHours: number;
  onSeekHour: (hour: number) => void;
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  onRunHorizon: (hours: 24 | 72) => void;
  currentStep: HourlySimulationStep;
}

export const BottomSimulationDock: React.FC<BottomSimulationDockProps> = ({
  isPlaying,
  onTogglePlay,
  onReset,
  speedMult,
  onChangeSpeed,
  currentHourIndex,
  totalHours,
  onSeekHour,
  params,
  onUpdateParams,
  onRunHorizon,
  currentStep,
}) => {
  return (
    <footer className="bg-[#0B0F17] border-t border-slate-800 px-3 lg:px-4 py-2.5 shrink-0 space-y-2">
      {/* Row 1: Playback Controls, Weather Profile, 24h/72h Horizon & Timeline Scrubber */}
      <div className="flex flex-wrap items-center gap-2.5 justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : currentHourIndex > 0 ? 'Resume' : 'Start Simulation'}</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset simulation"
            className="px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <label htmlFor="sim-speed-select" className="sr-only">
            Simulation Speed
          </label>
          <select
            id="sim-speed-select"
            value={speedMult}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            className="bg-[#07090E] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 font-mono-tabular"
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={4}>4x</option>
            <option value={8}>8x</option>
          </select>

          <label htmlFor="sim-weather-select" className="sr-only">
            Weather Profile
          </label>
          <select
            id="sim-weather-select"
            value={params.weatherProfile}
            onChange={(e) => {
              const profile = e.target.value as WeatherProfile;
              const cloud = profile === 'clear_dry' ? 12 : profile === 'partly_cloudy' ? 35 : 72;
              onUpdateParams({ weatherProfile: profile, cloudCoverPct: cloud });
            }}
            className="bg-[#07090E] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 max-w-[165px]"
          >
            <option value="clear_dry">Dry Season (Clear)</option>
            <option value="partly_cloudy">Partly Cloudy</option>
            <option value="kiremt_overcast">Kiremt Monsoon (Overcast)</option>
          </select>
        </div>

        {/* Timeline Scrubber */}
        <div className="w-full sm:w-auto sm:flex-1 min-w-[140px] flex items-center gap-2">
          <span className="text-[11px] font-mono-tabular text-slate-400 whitespace-nowrap shrink-0">
            Hour {currentHourIndex + 1}/{totalHours}
          </span>
          <input
            type="range"
            aria-label="Simulation timeline scrubber"
            min={0}
            max={Math.max(0, totalHours - 1)}
            value={currentHourIndex}
            onChange={(e) => onSeekHour(Number(e.target.value))}
            className="flex-1 min-w-[60px] h-1.5 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
          />
          <span className="text-xs font-mono-tabular text-cyan-300 whitespace-nowrap shrink-0">
            {currentStep.label}
          </span>
        </div>

        {/* 24h / 72h Quick Horizon */}
        <div className="flex items-center gap-1 bg-[#07090E] border border-slate-800 rounded p-0.5">
          <button
            type="button"
            onClick={() => onRunHorizon(24)}
            className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
              params.durationHours === 24
                ? 'bg-slate-800 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Run 24h
          </button>
          <button
            type="button"
            onClick={() => onRunHorizon(72)}
            className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap ${
              params.durationHours === 72
                ? 'bg-slate-800 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Run 72h Emergency
          </button>
        </div>
      </div>

      {/* Row 2: Live System Telemetry Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 pt-1 border-t border-slate-800/80 text-xs">
        <LiveMetric label="Demand" value={`${currentStep.totalDemandKw.toFixed(1)} kW`} color="text-slate-100" />
        <LiveMetric label="Solar PV" value={`${currentStep.pvGenerationKw.toFixed(1)} kW`} color="text-amber-300" />
        <LiveMetric label="Wind Gen" value={`${currentStep.windGenerationKw.toFixed(1)} kW`} color="text-emerald-300" />
        <LiveMetric
          label="BESS SoC"
          value={`${currentStep.batterySocPct.toFixed(1)} %`}
          color="text-cyan-300"
        />
        <LiveMetric
          label="Grid Import"
          value={currentStep.gridConnected ? `${currentStep.gridImportKw.toFixed(1)} kW` : 'OFFLINE'}
          color={currentStep.gridConnected ? 'text-blue-400' : 'text-rose-400'}
        />
        <LiveMetric
          label="Unserved"
          value={`${currentStep.totalUnservedKw.toFixed(1)} kW`}
          color={currentStep.totalUnservedKw > 0.2 ? 'text-rose-400' : 'text-emerald-400'}
        />
        <LiveMetric
          label="Bus B1 Voltage"
          value={`${currentStep.busVoltagesPu.B1_CRITICAL.toFixed(3)} pu`}
          color="text-slate-200"
        />
      </div>
    </footer>
  );
};

const LiveMetric: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-baseline justify-between bg-[#07090E] border border-slate-800/80 rounded px-2.5 py-1">
    <span className="text-[10px] text-slate-500">{label}</span>
    <span className={`font-mono-tabular font-semibold ${color}`}>{value}</span>
  </div>
);
