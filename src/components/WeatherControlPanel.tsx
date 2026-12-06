import React from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  Eye,
  Flame,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
  X,
  AlertTriangle,
  Radio,
  FlaskConical,
} from 'lucide-react';
import {
  RESEARCH_WEATHER_PRESETS,
  WEATHER_CONDITION_META,
} from '../engine/astronomyAndWeather';
import type {
  InstantWeatherState,
  LiveWeatherPayload,
  SimulationParams,
  SolarGeometry,
  WeatherCondition,
  WeatherOperatingMode,
  WeatherPresetId,
} from '../types/microgrid';

interface WeatherControlPanelProps {
  open: boolean;
  onClose: () => void;
  weather: InstantWeatherState;
  solar: SolarGeometry;
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  liveWeather: LiveWeatherPayload | null;
  liveWeatherLoading: boolean;
  onRefreshLiveWeather: () => void;
}

const CONDITION_LIST: { id: WeatherCondition; label: string }[] = [
  { id: 'automatic', label: 'Automatic (Date + Season)' },
  { id: 'clear_sky', label: 'Clear Sky' },
  { id: 'partly_cloudy', label: 'Partly Cloudy' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'light_rain', label: 'Light Rain' },
  { id: 'heavy_rain', label: 'Heavy Rain' },
  { id: 'thunderstorm', label: 'Thunderstorm' },
  { id: 'fog', label: 'Fog / Mist' },
  { id: 'dusty', label: 'Dusty / Hazy' },
  { id: 'hot_dry', label: 'Hot & Dry' },
  { id: 'windy', label: 'Windy' },
];

export function renderWeatherConditionIcon(
  condition: Exclude<WeatherCondition, 'automatic'>,
  className = 'w-4 h-4'
) {
  switch (condition) {
    case 'clear_sky':
      return <Sun className={`${className} text-amber-400`} />;
    case 'partly_cloudy':
      return <CloudSun className={`${className} text-amber-300`} />;
    case 'overcast':
      return <Cloud className={`${className} text-slate-300`} />;
    case 'light_rain':
    case 'heavy_rain':
      return <CloudRain className={`${className} text-sky-400`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-violet-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'dusty':
      return <Wind className={`${className} text-amber-500`} />;
    case 'hot_dry':
      return <Flame className={`${className} text-orange-400`} />;
    case 'windy':
      return <Wind className={`${className} text-emerald-400`} />;
  }
}

export const WeatherControlPanel: React.FC<WeatherControlPanelProps> = ({
  open,
  onClose,
  weather,
  solar,
  params,
  onUpdateParams,
  liveWeather,
  liveWeatherLoading,
  onRefreshLiveWeather,
}) => {
  if (!open) return null;

  const mode: WeatherOperatingMode = params.weatherOperatingMode ?? 'scenario';

  const handleSelectMode = (nextMode: WeatherOperatingMode) => {
    onUpdateParams({ weatherOperatingMode: nextMode });
    if (nextMode === 'live') {
      onRefreshLiveWeather();
    }
  };

  const handleSelectCondition = (cond: WeatherCondition) => {
    if (cond === 'automatic') {
      onUpdateParams({
        weatherOperatingMode: 'scenario',
        weatherCondition: 'automatic',
        rainfallMmPerHr: 0,
        visibilityKm: 24,
      });
      return;
    }
    const meta = WEATHER_CONDITION_META[cond];
    const profile =
      cond === 'clear_sky' || cond === 'hot_dry'
        ? 'clear_dry'
        : cond === 'overcast' || cond === 'light_rain' || cond === 'heavy_rain' || cond === 'thunderstorm'
        ? 'kiremt_overcast'
        : 'partly_cloudy';
    onUpdateParams({
      weatherOperatingMode: 'scenario',
      weatherCondition: cond,
      weatherProfile: profile,
      cloudCoverPct: meta.defaultCloudPct,
      rainfallMmPerHr: meta.defaultRainMmHr,
      visibilityKm: meta.defaultVisibilityKm,
      relativeHumidityPct: meta.defaultHumidityPct,
      ambientTempC: Math.round(25 + meta.defaultTempDeltaC),
      windSpeedScale:
        cond === 'windy' ? 1.55 : cond === 'thunderstorm' ? 1.45 : cond === 'fog' ? 0.45 : 1.0,
      floodSeverityActive: cond === 'thunderstorm' ? true : params.floodSeverityActive,
    });
  };

  const handleApplyPreset = (presetId: WeatherPresetId) => {
    const p = RESEARCH_WEATHER_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    onUpdateParams({
      weatherOperatingMode: 'scenario',
      weatherPresetId: p.id,
      weatherCondition: p.condition,
      weatherProfile: p.weatherProfile,
      cloudCoverPct: p.cloudCoverPct,
      ambientTempC: p.ambientTempC,
      windSpeedScale: p.windSpeedScale,
      windDirectionDeg: p.windDirectionDeg,
      irradianceScale: p.irradianceScale,
      rainfallMmPerHr: p.rainfallMmPerHr,
      relativeHumidityPct: p.relativeHumidityPct,
      visibilityKm: p.visibilityKm,
      floodSeverityActive: p.floodSeverityActive,
    });
  };

  return (
    <section
      aria-label="Interactive Weather Control Panel"
      className="absolute top-3 right-3 z-20 w-[340px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100%-1.5rem)] overflow-y-auto bg-[#0B0F17] border border-slate-700 rounded-md shadow-2xl text-slate-100"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-[#07090E] sticky top-0 z-10">
        <div className="flex items-center gap-2 min-w-0">
          {renderWeatherConditionIcon(weather.condition, 'w-4 h-4 shrink-0')}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 truncate">
              Adama Weather & Solar Environment
            </div>
            <div className="text-[10px] font-mono-tabular text-slate-400">
              8.54°N, 39.27°E · Sunrise {solar.sunriseFormatted} · Sunset {solar.sunsetFormatted}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close weather panel"
          className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-3">
        {/* Operating Mode Switch: Mode A (Live) vs Mode B (Research Scenario) */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#07090E] border border-slate-800 rounded p-1">
          <button
            type="button"
            onClick={() => handleSelectMode('live')}
            className={`px-2 py-1.5 rounded text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'live'
                ? 'bg-emerald-600/25 border border-emerald-500/50 text-emerald-200'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Mode A: Live Feed</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode('scenario')}
            className={`px-2 py-1.5 rounded text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'scenario'
                ? 'bg-cyan-600/25 border border-cyan-500/50 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Mode B: Research</span>
          </button>
        </div>

        {/* Mode A Attribution / Fallback Notice */}
        {mode === 'live' && (
          <div
            className={`rounded border px-2.5 py-2 text-[11px] space-y-1 ${
              weather.isFallback
                ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                : 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{weather.provenanceLabel}</span>
              <button
                type="button"
                onClick={onRefreshLiveWeather}
                disabled={liveWeatherLoading}
                className="px-1.5 py-0.5 rounded bg-slate-900/80 border border-slate-700 text-[10px] text-slate-200 hover:bg-slate-800 flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${liveWeatherLoading ? 'animate-spin' : ''}`} />
                <span>{liveWeatherLoading ? 'Syncing' : 'Refresh'}</span>
              </button>
            </div>
            <div className="text-[10px] opacity-90">{weather.sourceAttribution}</div>
            {liveWeather?.observedAt && !weather.isFallback && (
              <div className="text-[10px] font-mono-tabular opacity-80">
                Feed Ref: {liveWeather.observedAt} EAT
              </div>
            )}
          </div>
        )}

        {/* Active Weather Warning Banner */}
        {weather.weatherAlert && (
          <div className="flex items-start gap-2 bg-rose-950/30 border border-rose-500/40 rounded px-2.5 py-2 text-[11px] text-rose-200">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Weather & Flood Risk: {weather.floodRiskLevel}</div>
              <div className="text-[10px] text-rose-300/90">{weather.weatherAlert}</div>
            </div>
          </div>
        )}

        {/* 9 Required Atmospheric Telemetry Readouts */}
        <div className="grid grid-cols-3 gap-1.5">
          <WeatherMetric
            icon={<CloudSun className="w-3 h-3 text-cyan-400" />}
            label="Condition"
            value={weather.conditionLabel}
          />
          <WeatherMetric
            icon={<Thermometer className="w-3 h-3 text-orange-400" />}
            label="Air Temp"
            value={`${weather.temperatureC.toFixed(1)} °C`}
          />
          <WeatherMetric
            icon={<Droplets className="w-3 h-3 text-sky-400" />}
            label="Rel. Humidity"
            value={`${weather.relativeHumidityPct.toFixed(0)} %`}
          />
          <WeatherMetric
            icon={<Wind className="w-3 h-3 text-emerald-400" />}
            label="Wind Speed"
            value={`${weather.windSpeedMs.toFixed(1)} m/s`}
          />
          <WeatherMetric
            icon={<Compass className="w-3 h-3 text-teal-400" />}
            label="Wind Dir"
            value={`${weather.windDirectionDeg}° ${weather.windDirectionCardinal}`}
          />
          <WeatherMetric
            icon={<Sun className="w-3 h-3 text-amber-400" />}
            label="Solar GHI"
            value={`${weather.solarIrradianceWm2.toFixed(0)} W/m²`}
          />
          <WeatherMetric
            icon={<Cloud className="w-3 h-3 text-slate-300" />}
            label="Cloud Cover"
            value={`${weather.cloudCoverPct.toFixed(0)} %`}
          />
          <WeatherMetric
            icon={<CloudRain className="w-3 h-3 text-blue-400" />}
            label="Rainfall"
            value={`${weather.rainfallMmPerHr.toFixed(1)} mm/h`}
          />
          <WeatherMetric
            icon={<Eye className="w-3 h-3 text-indigo-300" />}
            label="Visibility"
            value={`${weather.visibilityKm.toFixed(1)} km`}
          />
        </div>

        {/* Mode B: Condition Selector & Reproducible Research Presets */}
        <div className="space-y-2 pt-1 border-t border-slate-800">
          <div>
            <label htmlFor="weather-condition-select" className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              Weather Condition (10 Physics Modes + Automatic)
            </label>
            <select
              id="weather-condition-select"
              value={params.weatherCondition ?? 'automatic'}
              onChange={(e) => handleSelectCondition(e.target.value as WeatherCondition)}
              className="w-full bg-[#07090E] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {CONDITION_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              Research Weather Presets (Offline Reproducible)
            </div>
            <div className="grid grid-cols-2 gap-1">
              {RESEARCH_WEATHER_PRESETS.map((preset) => {
                const active =
                  mode === 'scenario' && params.weatherPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.shortDesc}
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`px-2 py-1 rounded text-left text-[10px] border transition-colors truncate ${
                      active
                        ? 'bg-cyan-600/25 border-cyan-500/60 text-cyan-200 font-medium'
                        : 'bg-[#07090E] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Environmental Parameter Sliders */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <WxSlider
              id="wx-cloud-slider"
              label="Cloud Cover"
              value={params.cloudCoverPct}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(v) =>
                onUpdateParams({ weatherOperatingMode: 'scenario', cloudCoverPct: v })
              }
            />
            <WxSlider
              id="wx-temp-slider"
              label="Daytime Base Temp"
              value={params.ambientTempC}
              min={10}
              max={40}
              step={1}
              unit="°C"
              onChange={(v) =>
                onUpdateParams({ weatherOperatingMode: 'scenario', ambientTempC: v })
              }
            />
            <WxSlider
              id="wx-wind-scale-slider"
              label="Wind Speed Multiplier"
              value={Math.round(params.windSpeedScale * 100)}
              min={25}
              max={180}
              step={5}
              unit="%"
              onChange={(v) =>
                onUpdateParams({ weatherOperatingMode: 'scenario', windSpeedScale: v / 100 })
              }
            />
            <WxSlider
              id="wx-wind-dir-slider"
              label="Wind Direction"
              value={params.windDirectionDeg ?? 115}
              min={0}
              max={355}
              step={5}
              unit="°"
              onChange={(v) =>
                onUpdateParams({ weatherOperatingMode: 'scenario', windDirectionDeg: v })
              }
            />
            <WxSlider
              id="wx-rain-slider"
              label="Rainfall Intensity"
              value={params.rainfallMmPerHr ?? 0}
              min={0}
              max={40}
              step={1}
              unit="mm/h"
              onChange={(v) =>
                onUpdateParams({
                  weatherOperatingMode: 'scenario',
                  rainfallMmPerHr: v,
                  weatherCondition:
                    v >= 22
                      ? 'thunderstorm'
                      : v >= 10
                      ? 'heavy_rain'
                      : v >= 1
                      ? 'light_rain'
                      : params.weatherCondition,
                })
              }
            />
            <WxSlider
              id="wx-vis-slider"
              label="Atmospheric Visibility"
              value={params.visibilityKm ?? 24}
              min={0.5}
              max={24}
              step={0.5}
              unit="km"
              onChange={(v) =>
                onUpdateParams({ weatherOperatingMode: 'scenario', visibilityKm: v })
              }
            />
          </div>
        </div>

        {/* Scientific Provenance Classification */}
        <div className="bg-[#07090E] border border-slate-800 rounded px-2.5 py-2 text-[10px] text-slate-400 space-y-0.5">
          <div className="flex justify-between">
            <span>Weather Provenance:</span>
            <span className="text-slate-200 font-medium">{weather.provenanceLabel}</span>
          </div>
          <div className="flex justify-between">
            <span>Demand Profiles:</span>
            <span className="text-slate-300">Representative community curve</span>
          </div>
          <div className="flex justify-between">
            <span>Electrical Dispatch:</span>
            <span className="text-cyan-300">Simulated energy output</span>
          </div>
        </div>
      </div>
    </section>
  );
};

const WeatherMetric: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1.5 min-w-0">
    <div className="flex items-center gap-1 text-[10px] text-slate-500 truncate">
      {icon}
      <span className="truncate">{label}</span>
    </div>
    <div className="text-[11px] font-mono-tabular font-semibold text-slate-100 mt-0.5 truncate">
      {value}
    </div>
  </div>
);

const WxSlider: React.FC<{
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}> = ({ id, label, value, min, max, step, unit, onChange }) => (
  <div className="space-y-0.5">
    <div className="flex items-center justify-between text-[11px]">
      <label htmlFor={id} className="text-slate-300">
        {label}
      </label>
      <span className="font-mono-tabular text-cyan-300">
        {value} {unit}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
    />
  </div>
);
