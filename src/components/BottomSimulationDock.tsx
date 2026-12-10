import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Calendar,
  CloudSun,
} from 'lucide-react';
import {
  HourlySimulationStep,
  InstantWeatherState,
  SIMULATION_SPEED_OPTIONS,
  SimulationParams,
  SimulationSpeed,
  SolarGeometry,
} from '../types/microgrid';

interface BottomSimulationDockProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onRestartDay: () => void;
  simulationDate: string;
  onChangeDate: (dateIso: string) => void;
  simSeconds: number;
  totalHours: number;
  onSeekSeconds: (seconds: number) => void;
  onJumpToSolarMilestone: (milestone: 'sunrise' | 'noon' | 'sunset' | 'midnight') => void;
  speedMult: SimulationSpeed;
  onChangeSpeed: (speed: SimulationSpeed) => void;
  solar: SolarGeometry;
  weather: InstantWeatherState;
  weatherPanelOpen: boolean;
  onToggleWeatherPanel: () => void;
  params: SimulationParams;
  onRunHorizon: (hours: 24 | 72) => void;
  currentStep: HourlySimulationStep;
}

function getSpeedRateDescription(speed: SimulationSpeed): string {
  if (speed === 0.5) return '1 sim hr = 2 real hr';
  if (speed === 1) return '1 sim hr = 1 real hr';
  if (speed === 60) return '1 sim hr = 1 real min';
  if (speed === 600) return '1 sim hr = 6 real sec';
  const secPerHour = 3600 / speed;
  if (secPerHour >= 60) {
    return `1 sim hr = ${(secPerHour / 60).toFixed(1)} min`;
  }
  return `1 sim hr = ${secPerHour.toFixed(0)} sec`;
}

export const BottomSimulationDock: React.FC<BottomSimulationDockProps> = ({
  isPlaying,
  onTogglePlay,
  onReset,
  onRestartDay,
  simulationDate,
  onChangeDate,
  simSeconds,
  totalHours,
  onSeekSeconds,
  onJumpToSolarMilestone,
  speedMult,
  onChangeSpeed,
  solar,
  weather,
  weatherPanelOpen,
  onToggleWeatherPanel,
  params,
  onRunHorizon,
  currentStep,
}) => {
  const maxSeconds = Math.max(86399, totalHours * 3600 - 1);
  const currentDayNum = Math.floor(simSeconds / 86400) + 1;

  return (
    <footer className="bg-[#0B0F17] border-t border-slate-800 px-3 lg:px-4 py-2 shrink-0 space-y-1.5">
      {/* Row 1: 24-Hour Time Control Panel (Play/Pause/Reset/Restart Day, Date, HH:MM:SS, Speed 0.5x..600x, Quick Jumps, Timeline) */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        {/* Playback + Date + Digital Clock */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onRestartDay}
            title="Restart current day at 00:00:00 EAT"
            className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" />
            <span className="hidden sm:inline">Restart Day</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset simulation"
            className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          {/* Date Selector */}
          <div className="flex items-center gap-1 bg-[#07090E] border border-slate-700 rounded px-1.5 py-0.5">
            <Calendar className="w-3 h-3 text-cyan-400 shrink-0" />
            <label htmlFor="sim-date-picker" className="sr-only">
              Simulated Date
            </label>
            <input
              id="sim-date-picker"
              type="date"
              value={simulationDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              className="bg-transparent text-[11px] font-mono-tabular text-slate-200 focus:outline-none cursor-pointer"
            />
          </div>

          {/* Digital HH:MM:SS Readout + Solar Phase */}
          <div className="flex items-center gap-1.5 bg-[#07090E] border border-slate-800 rounded px-2 py-0.5">
            <span className="text-xs font-mono-tabular font-semibold text-cyan-300">
              {totalHours > 24 ? `D${currentDayNum} ` : ''}
              {solar.formattedTime}
            </span>
            <span className="text-[10px] text-slate-400 whitespace-nowrap">
              EAT · {solar.phaseLabel} ({solar.elevationDeg.toFixed(0)}°)
            </span>
          </div>
        </div>

        {/* Interactive Continuous Timeline Slider */}
        <div className="w-full lg:w-auto lg:flex-1 min-w-[160px] flex items-center gap-2">
          <span className="text-[10px] font-mono-tabular text-slate-500 whitespace-nowrap shrink-0">
            ☀ {solar.sunriseFormatted}
          </span>
          <input
            type="range"
            aria-label="Simulation timeline scrubber"
            min={0}
            max={maxSeconds}
            step={60}
            value={Math.min(maxSeconds, Math.floor(simSeconds))}
            onChange={(e) => onSeekSeconds(Number(e.target.value))}
            className="flex-1 min-w-[80px] h-1.5 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
          />
          <span className="text-[10px] font-mono-tabular text-slate-500 whitespace-nowrap shrink-0">
            ☾ {solar.sunsetFormatted}
          </span>
        </div>

        {/* Quick Jump Milestones + Speed Controls + Horizon + Weather Drawer */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quick Solar Jumps */}
          <div className="flex items-center gap-0.5 bg-[#07090E] border border-slate-800 rounded p-0.5">
            <JumpBtn
              icon={<Sunrise className="w-3 h-3 text-amber-300" />}
              label="Sunrise"
              title={`Jump to Sunrise (${solar.sunriseFormatted} EAT)`}
              onClick={() => onJumpToSolarMilestone('sunrise')}
            />
            <JumpBtn
              icon={<Sun className="w-3 h-3 text-yellow-300" />}
              label="Noon"
              title={`Jump to Solar Noon (${solar.solarNoonFormatted} EAT)`}
              onClick={() => onJumpToSolarMilestone('noon')}
            />
            <JumpBtn
              icon={<Sunset className="w-3 h-3 text-orange-400" />}
              label="Sunset"
              title={`Jump to Sunset (${solar.sunsetFormatted} EAT)`}
              onClick={() => onJumpToSolarMilestone('sunset')}
            />
            <JumpBtn
              icon={<Moon className="w-3 h-3 text-indigo-300" />}
              label="00:00"
              title="Jump to Midnight (00:00:00 EAT)"
              onClick={() => onJumpToSolarMilestone('midnight')}
            />
          </div>

          {/* Clock Speed Selector (0.5x to 600x time-lapse) */}
          <div
            className="flex items-center gap-1 bg-[#07090E] border border-slate-700 rounded px-1.5 py-0.5"
            title={`Simulation clock speed: ${getSpeedRateDescription(speedMult)}`}
          >
            <label htmlFor="sim-speed-select" className="text-[10px] text-slate-400 whitespace-nowrap">
              Clock
            </label>
            <select
              id="sim-speed-select"
              value={speedMult}
              onChange={(e) => onChangeSpeed(Number(e.target.value) as SimulationSpeed)}
              className="bg-transparent text-xs text-cyan-300 font-mono-tabular font-semibold focus:outline-none cursor-pointer"
            >
              {SIMULATION_SPEED_OPTIONS.map((sp) => (
                <option key={sp} value={sp} className="bg-[#0B0F17] text-slate-100">
                  {sp}x
                </option>
              ))}
            </select>
            <span className="hidden 2xl:inline text-[10px] font-mono-tabular text-slate-500">
              ({getSpeedRateDescription(speedMult)})
            </span>
          </div>

          {/* 24h / 72h Quick Horizon */}
          <div className="flex items-center gap-0.5 bg-[#07090E] border border-slate-800 rounded p-0.5">
            <button
              type="button"
              onClick={() => onRunHorizon(24)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap ${
                params.durationHours === 24
                  ? 'bg-slate-800 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              24h
            </button>
            <button
              type="button"
              onClick={() => onRunHorizon(72)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap ${
                params.durationHours === 72
                  ? 'bg-slate-800 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              72h
            </button>
          </div>

          {/* Compact Weather Drawer Button */}
          <button
            type="button"
            onClick={onToggleWeatherPanel}
            aria-pressed={weatherPanelOpen}
            className={`px-2 py-1 text-[11px] font-medium rounded border flex items-center gap-1 whitespace-nowrap ${
              weatherPanelOpen
                ? 'bg-cyan-600/25 border-cyan-500/60 text-cyan-200'
                : 'bg-[#07090E] border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <CloudSun className="w-3.5 h-3.5 text-amber-300" />
            <span>{weather.conditionLabel}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Compact Unified Weather & Microgrid Energy Telemetry Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5 pt-1 border-t border-slate-800/80 text-xs">
        <LiveMetric
          label="Air / Cloud"
          value={`${weather.temperatureC.toFixed(1)}°C · ${weather.cloudCoverPct.toFixed(0)}%`}
          color="text-amber-200"
        />
        <LiveMetric
          label="GHI / Wind"
          value={`${weather.solarIrradianceWm2.toFixed(0)} W/m² · ${weather.windSpeedMs.toFixed(1)} m/s`}
          color="text-sky-300"
        />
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
          label="Bus B1"
          value={`${currentStep.busVoltagesPu.B1_CRITICAL.toFixed(3)} pu`}
          color="text-slate-200"
        />
      </div>
    </footer>
  );
};

const JumpBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  title: string;
  onClick: () => void;
}> = ({ icon, label, title, onClick }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className="px-1.5 py-0.5 rounded text-[10px] text-slate-300 hover:text-white hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
  >
    {icon}
    <span className="hidden xl:inline">{label}</span>
  </button>
);

const LiveMetric: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-baseline justify-between gap-1 bg-[#07090E] border border-slate-800/80 rounded px-2 py-0.5 min-w-0">
    <span className="text-[10px] text-slate-500 truncate">{label}</span>
    <span className={`font-mono-tabular text-[11px] font-semibold truncate ${color}`}>{value}</span>
  </div>
);

