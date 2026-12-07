import type {
  HourlySimulationStep,
  InstantWeatherState,
  LiveWeatherPayload,
  SimulationParams,
  SolarGeometry,
  WeatherCondition,
  WeatherOperatingMode,
  WeatherPresetId,
  WeatherProfile,
  WeatherProvenanceLabel,
} from '../types/microgrid';
import {
  applyDistributedPvCurtailment,
  computeDistributedRooftopPvStep,
} from './distributedRooftopPv';

export const ADAMA_LATITUDE = 8.54;
export const ADAMA_LONGITUDE = 39.27;
export const ADAMA_TZ = 'Africa/Addis_Ababa' as const;
export const ETHIOPIA_UTC_OFFSET_HOURS = 3; // EAT (UTC+3, no DST)

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Returns YYYY-MM-DD in Ethiopia local time (Africa/Addis_Ababa, UTC+3).
 */
export function getTodayEthiopiaDateIso(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: ADAMA_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '06';
    const d = parts.find((p) => p.type === 'day')?.value ?? '21';
    return `${y}-${m}-${d}`;
  } catch {
    return '2026-06-21';
  }
}

export function addDaysToDateIso(dateIso: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfYearFromIso(dateIso: string): { year: number; month: number; day: number; dayOfYear: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  const year = match ? Number(match[1]) : 2026;
  const month = match ? Number(match[2]) : 6;
  const day = match ? Number(match[3]) : 21;
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  const dayOfYear = Math.max(1, Math.min(366, Math.round((current - start) / 86400000)));
  return { year, month, day, dayOfYear };
}

export function formatSecondsToHms(totalSeconds: number): string {
  const norm = ((Math.floor(totalSeconds) % 86400) + 86400) % 86400;
  const hh = Math.floor(norm / 3600);
  const mm = Math.floor((norm % 3600) / 60);
  const ss = norm % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatSecondsToHm(totalSeconds: number): string {
  const norm = ((Math.round(totalSeconds) % 86400) + 86400) % 86400;
  const hh = Math.floor(norm / 3600);
  const mm = Math.floor((norm % 3600) / 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function windDirectionCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const norm = ((deg % 360) + 360) % 360;
  return dirs[Math.round(norm / 22.5) % 16];
}

/**
 * Pure TypeScript NOAA/Spencer astronomical solar geometry calculator for Adama (8.54°N, 39.27°E, UTC+3).
 * Computes continuous elevation, azimuth, 3D sun & moon vectors, exact sunrise/noon/sunset, and twilight transition.
 */
export function computeSolarGeometry(
  dateIso: string,
  timeSecondsOfDay: number,
  latitudeDeg: number = ADAMA_LATITUDE,
  longitudeDeg: number = ADAMA_LONGITUDE
): SolarGeometry {
  const normSec = ((timeSecondsOfDay % 86400) + 86400) % 86400;
  const { dayOfYear } = getDayOfYearFromIso(dateIso);

  // Fractional year gamma in radians (Spencer 1971 / NOAA Solar Equations)
  const localHour = normSec / 3600;
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (localHour - 12) / 24);

  // Equation of time (minutes)
  const eqTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination (radians)
  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = latitudeDeg * DEG2RAD;
  const timeOffsetMin = eqTimeMin + 4 * longitudeDeg - 60 * ETHIOPIA_UTC_OFFSET_HOURS;

  // Sunrise / Sunset using official solar zenith 90.833° (accounts for refraction + solar disc radius)
  const cosHaSunrise = clamp(
    Math.cos(90.833 * DEG2RAD) / (Math.cos(latRad) * Math.cos(declRad)) -
      Math.tan(latRad) * Math.tan(declRad),
    -0.999,
    0.999
  );
  const haSunriseDeg = Math.acos(cosHaSunrise) * RAD2DEG;
  const solarNoonMin = 720 - timeOffsetMin;
  const sunriseMin = solarNoonMin - 4 * haSunriseDeg;
  const sunsetMin = solarNoonMin + 4 * haSunriseDeg;

  const sunriseSeconds = Math.round(sunriseMin * 60);
  const solarNoonSeconds = Math.round(solarNoonMin * 60);
  const sunsetSeconds = Math.round(sunsetMin * 60);

  // Instantaneous True Solar Time & Hour Angle
  const tstMin = localHour * 60 + timeOffsetMin;
  const hourAngleDeg = tstMin / 4 - 180;
  const haRad = hourAngleDeg * DEG2RAD;

  const sinAlt = clamp(
    Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad),
    -1,
    1
  );
  const elevationRad = Math.asin(sinAlt);
  const elevationDeg = elevationRad * RAD2DEG;

  const cosAz = clamp(
    (Math.sin(declRad) - Math.sin(latRad) * sinAlt) /
      Math.max(1e-5, Math.cos(latRad) * Math.cos(elevationRad)),
    -1,
    1
  );
  let azimuthDeg = Math.acos(cosAz) * RAD2DEG;
  if (hourAngleDeg > 0) {
    azimuthDeg = 360 - azimuthDeg;
  }

  // Convert celestial Azimuth (0=N, 90=E, 180=S, 270=W) and Elevation into Three.js world coords (+X=East, +Z=South, +Y=Up)
  const azRad = azimuthDeg * DEG2RAD;
  const radius = 190;
  const cosEl = Math.cos(elevationRad);
  const sunX = Math.sin(azRad) * cosEl * radius;
  const sunY = Math.sin(elevationRad) * radius;
  const sunZ = -Math.cos(azRad) * cosEl * radius;

  // Approximate Lunar position (shifted slowly by dayOfYear for varied night lighting, always overhead at night)
  const lunarPhaseAngle = ((dayOfYear % 29.53) / 29.53) * Math.PI * 2;
  const moonHourRad = ((localHour + 12 + Math.sin(lunarPhaseAngle) * 2.2) / 24) * Math.PI * 2;
  const moonElevRad = clamp(0.65 * Math.cos(moonHourRad - Math.PI) + 0.35, -0.4, 1.1);
  const moonAzRad = (localHour / 24) * Math.PI * 2 + 0.4;
  const moonX = Math.sin(moonAzRad) * Math.cos(moonElevRad) * 180;
  const moonY = Math.max(24, Math.sin(moonElevRad) * 180);
  const moonZ = -Math.cos(moonAzRad) * Math.cos(moonElevRad) * 180;

  // Smooth daylight & civil-twilight curves (-6° to +10° smooth transitions)
  const daylightFactor = clamp((elevationDeg + 3.5) / 15.5, 0, 1);
  const twilightFactor = clamp(1 - Math.abs(elevationDeg - 1.5) / 8.5, 0, 1);
  // Streetlights ramp progressively on as sun falls below +4° down to -3°
  const streetlightDimFactor = clamp((4.0 - elevationDeg) / 7.0, 0, 1);
  const isNight = elevationDeg < -0.833;

  let phaseLabel = 'Night';
  if (Math.abs(normSec - sunriseSeconds) <= 1800) {
    phaseLabel = 'Sunrise';
  } else if (Math.abs(normSec - sunsetSeconds) <= 1800) {
    phaseLabel = 'Sunset';
  } else if (Math.abs(normSec - solarNoonSeconds) <= 1800) {
    phaseLabel = 'Solar Noon';
  } else if (normSec >= 0 && normSec < 18000) {
    phaseLabel = normSec < 3600 ? 'Midnight' : 'Pre-Dawn';
  } else if (normSec < sunriseSeconds) {
    phaseLabel = 'Early Morning';
  } else if (normSec < solarNoonSeconds) {
    phaseLabel = 'Morning';
  } else if (normSec < sunsetSeconds) {
    phaseLabel = 'Afternoon';
  } else if (normSec < 75600) {
    phaseLabel = 'Evening';
  } else {
    phaseLabel = 'Night';
  }

  return {
    dateIso,
    timeSecondsOfDay: normSec,
    formattedTime: formatSecondsToHms(normSec),
    timezone: ADAMA_TZ,
    sunriseSeconds,
    solarNoonSeconds,
    sunsetSeconds,
    sunriseFormatted: formatSecondsToHm(sunriseSeconds),
    solarNoonFormatted: formatSecondsToHm(solarNoonSeconds),
    sunsetFormatted: formatSecondsToHm(sunsetSeconds),
    elevationDeg: Math.round(elevationDeg * 100) / 100,
    azimuthDeg: Math.round(azimuthDeg * 100) / 100,
    sunVector: [sunX, sunY, sunZ],
    moonVector: [moonX, moonY, moonZ],
    daylightFactor,
    twilightFactor,
    streetlightDimFactor,
    isNight,
    phaseLabel,
  };
}

export const WEATHER_CONDITION_META: Record<
  Exclude<WeatherCondition, 'automatic'>,
  {
    label: string;
    defaultCloudPct: number;
    defaultRainMmHr: number;
    defaultVisibilityKm: number;
    defaultHumidityPct: number;
    defaultTempDeltaC: number;
    defaultWindBoostMs: number;
    dustAod: number;
    floodRisk: InstantWeatherState['floodRiskLevel'];
  }
> = {
  clear_sky: {
    label: 'Clear Sky',
    defaultCloudPct: 8,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 24,
    defaultHumidityPct: 38,
    defaultTempDeltaC: 1,
    defaultWindBoostMs: 0,
    dustAod: 0.08,
    floodRisk: 'None',
  },
  partly_cloudy: {
    label: 'Partly Cloudy',
    defaultCloudPct: 38,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 19,
    defaultHumidityPct: 48,
    defaultTempDeltaC: 0,
    defaultWindBoostMs: 0.5,
    dustAod: 0.1,
    floodRisk: 'None',
  },
  overcast: {
    label: 'Overcast',
    defaultCloudPct: 85,
    defaultRainMmHr: 0.1,
    defaultVisibilityKm: 13,
    defaultHumidityPct: 68,
    defaultTempDeltaC: -3,
    defaultWindBoostMs: 1.0,
    dustAod: 0.12,
    floodRisk: 'None',
  },
  light_rain: {
    label: 'Light Rain',
    defaultCloudPct: 88,
    defaultRainMmHr: 3.5,
    defaultVisibilityKm: 7.5,
    defaultHumidityPct: 82,
    defaultTempDeltaC: -4.5,
    defaultWindBoostMs: 1.4,
    dustAod: 0.05,
    floodRisk: 'Watch',
  },
  heavy_rain: {
    label: 'Heavy Rain',
    defaultCloudPct: 96,
    defaultRainMmHr: 18.5,
    defaultVisibilityKm: 3.2,
    defaultHumidityPct: 92,
    defaultTempDeltaC: -6,
    defaultWindBoostMs: 2.8,
    dustAod: 0.04,
    floodRisk: 'Warning',
  },
  thunderstorm: {
    label: 'Thunderstorm',
    defaultCloudPct: 99,
    defaultRainMmHr: 34.0,
    defaultVisibilityKm: 1.8,
    defaultHumidityPct: 95,
    defaultTempDeltaC: -6.5,
    defaultWindBoostMs: 5.2,
    dustAod: 0.04,
    floodRisk: 'Severe',
  },
  fog: {
    label: 'Fog / Mist',
    defaultCloudPct: 65,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 0.85,
    defaultHumidityPct: 94,
    defaultTempDeltaC: -5,
    defaultWindBoostMs: -2.2,
    dustAod: 0.14,
    floodRisk: 'None',
  },
  dusty: {
    label: 'Dusty / Hazy',
    defaultCloudPct: 22,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 3.6,
    defaultHumidityPct: 24,
    defaultTempDeltaC: 3.5,
    defaultWindBoostMs: 2.5,
    dustAod: 0.72,
    floodRisk: 'None',
  },
  hot_dry: {
    label: 'Hot & Dry',
    defaultCloudPct: 5,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 20,
    defaultHumidityPct: 18,
    defaultTempDeltaC: 9.5,
    defaultWindBoostMs: 0.4,
    dustAod: 0.22,
    floodRisk: 'None',
  },
  windy: {
    label: 'Windy Corridor',
    defaultCloudPct: 28,
    defaultRainMmHr: 0,
    defaultVisibilityKm: 16,
    defaultHumidityPct: 40,
    defaultTempDeltaC: -0.5,
    defaultWindBoostMs: 6.4,
    dustAod: 0.18,
    floodRisk: 'None',
  },
};

export interface WeatherPresetConfig {
  id: WeatherPresetId;
  label: string;
  shortDesc: string;
  condition: WeatherCondition;
  weatherProfile: WeatherProfile;
  cloudCoverPct: number;
  ambientTempC: number;
  windSpeedScale: number;
  windDirectionDeg: number;
  irradianceScale: number;
  rainfallMmPerHr: number;
  relativeHumidityPct: number;
  visibilityKm: number;
  floodSeverityActive: boolean;
}

export const RESEARCH_WEATHER_PRESETS: WeatherPresetConfig[] = [
  {
    id: 'clear_sunny',
    label: 'Clear Sunny (Bega Dry)',
    shortDesc: 'High Rift-Valley solar GHI (~960 W/m² peak), crisp shadows',
    condition: 'clear_sky',
    weatherProfile: 'clear_dry',
    cloudCoverPct: 8,
    ambientTempC: 26,
    windSpeedScale: 1.0,
    windDirectionDeg: 115,
    irradianceScale: 1.0,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 36,
    visibilityKm: 24,
    floodSeverityActive: false,
  },
  {
    id: 'partly_cloudy',
    label: 'Partly Cloudy (Belg)',
    shortDesc: 'Drifting cumulus patches with fluctuating PV ramps',
    condition: 'partly_cloudy',
    weatherProfile: 'partly_cloudy',
    cloudCoverPct: 42,
    ambientTempC: 24,
    windSpeedScale: 1.05,
    windDirectionDeg: 130,
    irradianceScale: 0.95,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 50,
    visibilityKm: 18,
    floodSeverityActive: false,
  },
  {
    id: 'overcast',
    label: 'Overcast Cloud Deck',
    shortDesc: 'Diffuse sky irradiance and muted thermal load',
    condition: 'overcast',
    weatherProfile: 'kiremt_overcast',
    cloudCoverPct: 86,
    ambientTempC: 21,
    windSpeedScale: 1.15,
    windDirectionDeg: 195,
    irradianceScale: 0.85,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 72,
    visibilityKm: 12,
    floodSeverityActive: false,
  },
  {
    id: 'rainy',
    label: 'Kiremt Rainy Day',
    shortDesc: 'Persistent rain, wet asphalt sheen, suppressed PV output',
    condition: 'heavy_rain',
    weatherProfile: 'kiremt_overcast',
    cloudCoverPct: 95,
    ambientTempC: 18,
    windSpeedScale: 1.25,
    windDirectionDeg: 215,
    irradianceScale: 0.7,
    rainfallMmPerHr: 16,
    relativeHumidityPct: 91,
    visibilityKm: 3.5,
    floodSeverityActive: false,
  },
  {
    id: 'strong_wind',
    label: 'Strong Rift-Valley Wind',
    shortDesc: 'Sustained 10–14 m/s corridor wind boosting 60 kW turbine',
    condition: 'windy',
    weatherProfile: 'partly_cloudy',
    cloudCoverPct: 26,
    ambientTempC: 23,
    windSpeedScale: 1.55,
    windDirectionDeg: 75,
    irradianceScale: 1.0,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 41,
    visibilityKm: 16,
    floodSeverityActive: false,
  },
  {
    id: 'thunderstorm',
    label: 'Severe Thunderstorm & Flood',
    shortDesc: 'Lightning storm, 34 mm/h rain, drainage flood-isolation trigger',
    condition: 'thunderstorm',
    weatherProfile: 'kiremt_overcast',
    cloudCoverPct: 99,
    ambientTempC: 17,
    windSpeedScale: 1.5,
    windDirectionDeg: 230,
    irradianceScale: 0.55,
    rainfallMmPerHr: 34,
    relativeHumidityPct: 95,
    visibilityKm: 1.8,
    floodSeverityActive: true,
  },
  {
    id: 'fog_mist',
    label: 'Morning Valley Fog / Mist',
    shortDesc: 'Low visibility (0.9 km), high humidity, cool diffused light',
    condition: 'fog',
    weatherProfile: 'partly_cloudy',
    cloudCoverPct: 68,
    ambientTempC: 16,
    windSpeedScale: 0.45,
    windDirectionDeg: 95,
    irradianceScale: 0.78,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 94,
    visibilityKm: 0.9,
    floodSeverityActive: false,
  },
  {
    id: 'dusty_hazy',
    label: 'Harmattan / Rift Dust Haze',
    shortDesc: 'Suspended particulate haze attenuating direct solar beam',
    condition: 'dusty',
    weatherProfile: 'partly_cloudy',
    cloudCoverPct: 22,
    ambientTempC: 29,
    windSpeedScale: 1.3,
    windDirectionDeg: 55,
    irradianceScale: 0.88,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 24,
    visibilityKm: 3.5,
    floodSeverityActive: false,
  },
  {
    id: 'hot_dry',
    label: 'Hot & Dry Heatwave (36 °C)',
    shortDesc: 'High ambient temp derating PV cell efficiency + extra cooling demand',
    condition: 'hot_dry',
    weatherProfile: 'clear_dry',
    cloudCoverPct: 5,
    ambientTempC: 36,
    windSpeedScale: 0.9,
    windDirectionDeg: 110,
    irradianceScale: 1.08,
    rainfallMmPerHr: 0,
    relativeHumidityPct: 18,
    visibilityKm: 20,
    floodSeverityActive: false,
  },
  {
    id: 'low_solar_shortfall',
    label: 'Low-Solar Multi-Day Shortfall',
    shortDesc: 'Dense monsoon cover stress-testing BESS autonomy',
    condition: 'light_rain',
    weatherProfile: 'kiremt_overcast',
    cloudCoverPct: 92,
    ambientTempC: 19,
    windSpeedScale: 0.75,
    windDirectionDeg: 200,
    irradianceScale: 0.65,
    rainfallMmPerHr: 4.5,
    relativeHumidityPct: 86,
    visibilityKm: 6.5,
    floodSeverityActive: false,
  },
];

export function mapWmoCodeToCondition(code: number, windSpeedMs: number, visibilityKm: number): Exclude<WeatherCondition, 'automatic'> {
  if (code >= 95) return 'thunderstorm';
  if (code === 65 || code === 67 || code === 82) return 'heavy_rain';
  if ((code >= 51 && code <= 63) || code === 66 || code === 80 || code === 81) return 'light_rain';
  if (code === 45 || code === 48 || visibilityKm < 1.5) return 'fog';
  if (code === 3) return 'overcast';
  if (code === 1 || code === 2) return windSpeedMs >= 10.5 ? 'windy' : 'partly_cloudy';
  if (windSpeedMs >= 10.5) return 'windy';
  return 'clear_sky';
}

export function resolveEffectiveCondition(
  params: SimulationParams,
  dateIso: string,
  timeSecondsOfDay: number
): Exclude<WeatherCondition, 'automatic'> {
  const selected = params.weatherCondition;
  if (selected && selected !== 'automatic') {
    return selected;
  }

  // Automatic mode derives seasonal & diurnal condition from dateIso + cloudCoverPct + weatherProfile
  const { month } = getDayOfYearFromIso(dateIso);
  const hour = (timeSecondsOfDay / 3600) % 24;
  const isKiremtWet = month >= 6 && month <= 9; // June - September Ethiopian main rainy season

  if (params.floodSeverityActive) return 'thunderstorm';
  if ((params.rainfallMmPerHr ?? 0) >= 22) return 'thunderstorm';
  if ((params.rainfallMmPerHr ?? 0) >= 10) return 'heavy_rain';
  if ((params.rainfallMmPerHr ?? 0) >= 0.5) return 'light_rain';

  if (params.weatherProfile === 'kiremt_overcast' || (isKiremtWet && params.cloudCoverPct > 65)) {
    if (hour >= 14 && hour <= 18.5) return 'light_rain';
    if (hour >= 5.5 && hour <= 7.5) return 'fog';
    return 'overcast';
  }
  if (params.weatherProfile === 'partly_cloudy' || params.cloudCoverPct >= 30) {
    if (params.windSpeedScale >= 1.4 && hour >= 13 && hour <= 19) return 'windy';
    return 'partly_cloudy';
  }
  if (params.ambientTempC >= 33) return 'hot_dry';
  if (params.windSpeedScale >= 1.45) return 'windy';
  return 'clear_sky';
}

/**
 * Computes instantaneous environmental & meteorological state for any date + time of day,
 * unifying Mode A (Live cached/fetched Open-Meteo data) and Mode B (Research scenario/manual weather).
 */
export function computeWeatherForTime(
  params: SimulationParams,
  dateIso: string,
  timeSecondsOfDay: number,
  liveWeather?: LiveWeatherPayload | null
): InstantWeatherState {
  const normSec = ((timeSecondsOfDay % 86400) + 86400) % 86400;
  const hourFloat = normSec / 3600;
  const solar = computeSolarGeometry(dateIso, normSec);
  const mode: WeatherOperatingMode = params.weatherOperatingMode ?? 'scenario';

  // Physical clear-sky horizontal GHI (Ineichen-inspired Adama 1,712m altitude curve)
  const sinElev = Math.max(0, Math.sin(solar.elevationDeg * DEG2RAD));
  const clearSkyIrradianceWm2 =
    solar.elevationDeg > 0 ? Math.round(1015 * Math.pow(sinElev, 1.15) * 10) / 10 : 0;

  // Mode A: Live / Forecast Open-Meteo Weather when available
  if (mode === 'live' && liveWeather && liveWeather.available && liveWeather.hourly.length > 0) {
    const hFloor = Math.floor(hourFloat) % 24;
    const hNext = (hFloor + 1) % 24;
    const frac = hourFloat - Math.floor(hourFloat);
    const p0 = liveWeather.hourly.find((h) => h.hourOfDay === hFloor) ?? liveWeather.hourly[0];
    const p1 = liveWeather.hourly.find((h) => h.hourOfDay === hNext) ?? p0;

    const temperatureC = Math.round(lerp(p0.temperatureC, p1.temperatureC, frac) * 10) / 10;
    const relativeHumidityPct = Math.round(lerp(p0.relativeHumidityPct, p1.relativeHumidityPct, frac));
    const windSpeedMs = Math.round(lerp(p0.windSpeedMs, p1.windSpeedMs, frac) * 100) / 100;
    const windDirectionDeg = Math.round(lerp(p0.windDirectionDeg, p1.windDirectionDeg, frac));
    const cloudCoverPct = Math.round(lerp(p0.cloudCoverPct, p1.cloudCoverPct, frac));
    const rainfallMmPerHr = Math.round(lerp(p0.rainfallMmPerHr, p1.rainfallMmPerHr, frac) * 10) / 10;
    const visibilityKm = Math.round(lerp(p0.visibilityKm, p1.visibilityKm, frac) * 10) / 10;
    const apiIrr = lerp(p0.shortwaveRadiationWm2, p1.shortwaveRadiationWm2, frac);
    const solarIrradianceWm2 =
      solar.elevationDeg <= 0 ? 0 : Math.max(0, Math.round(apiIrr * 10) / 10);

    const condition = mapWmoCodeToCondition(p0.weatherCode, windSpeedMs, visibilityKm);
    const meta = WEATHER_CONDITION_META[condition];

    return {
      condition,
      selectedCondition: params.weatherCondition ?? 'automatic',
      conditionLabel: meta.label,
      mode: 'live',
      temperatureC,
      relativeHumidityPct,
      windSpeedMs,
      windDirectionDeg,
      windDirectionCardinal: windDirectionCardinal(windDirectionDeg),
      solarIrradianceWm2,
      clearSkyIrradianceWm2,
      cloudCoverPct,
      rainfallMmPerHr,
      visibilityKm,
      dustAod: meta.dustAod,
      floodRiskLevel: rainfallMmPerHr >= 24 ? 'Severe' : rainfallMmPerHr >= 12 ? 'Warning' : rainfallMmPerHr >= 2 ? 'Watch' : 'None',
      weatherAlert:
        condition === 'thunderstorm'
          ? 'Severe thunderstorm warning (Open-Meteo): inspect drainage isolation'
          : rainfallMmPerHr >= 12
          ? 'Heavy precipitation advisory'
          : undefined,
      provenanceLabel: liveWeather.provenanceLabel,
      sourceAttribution: `${liveWeather.source} (${liveWeather.locationName})`,
      observedTimestamp: liveWeather.observedAt ?? liveWeather.fetchedAt,
      isFallback: false,
    };
  }

  // Mode B (or Live offline fallback): Physics-coupled diurnal & scenario weather model
  const condition = resolveEffectiveCondition(params, dateIso, normSec);
  const meta = WEATHER_CONDITION_META[condition];
  const explicitSelected = params.weatherCondition && params.weatherCondition !== 'automatic';

  // Diurnal temperature cycle: trough ~05:30 EAT, peak ~14:30 EAT (Adama ~11°C diurnal swing)
  const diurnalTempOffset = -5.2 * Math.cos(((hourFloat - 2.5) / 24) * Math.PI * 2);
  const baseTemp = params.ambientTempC;
  const conditionTempDelta = explicitSelected ? meta.defaultTempDeltaC * 0.65 : 0;
  const temperatureC = Math.round((baseTemp + diurnalTempOffset + conditionTempDelta) * 10) / 10;

  // Relative humidity responds inversely to diurnal warming & rises in rain/fog
  const diurnalRhShift = 16 * Math.cos(((hourFloat - 2.5) / 24) * Math.PI * 2);
  const baseRh = params.relativeHumidityPct ?? meta.defaultHumidityPct;
  const relativeHumidityPct = Math.round(clamp(baseRh + diurnalRhShift * 0.55, 12, 98));

  // Cloud cover with realistic passing patch modulation for partly_cloudy
  const baseCloud = explicitSelected
    ? Math.max(params.cloudCoverPct, meta.defaultCloudPct * 0.85)
    : params.cloudCoverPct;
  const cloudMod =
    condition === 'partly_cloudy'
      ? Math.sin(hourFloat * 1.15) * 14 + Math.cos(hourFloat * 2.6) * 7
      : condition === 'overcast' || condition === 'light_rain'
      ? Math.sin(hourFloat * 0.8) * 5
      : 0;
  const cloudCoverPct = Math.round(clamp(baseCloud + cloudMod, 0, 100));

  // Wind speed: Adama Rift Valley thermal corridor peaking ~16:00 EAT + weather gust shift
  const diurnalPhase = ((hourFloat - 16) / 24) * Math.PI * 2;
  const baseDiurnalWind = 5.2 + 2.6 * Math.cos(diurnalPhase) + Math.sin(hourFloat * 0.72) * 0.55;
  const windMs = Math.max(
    0.4,
    (baseDiurnalWind + (explicitSelected ? meta.defaultWindBoostMs : 0)) * (params.windSpeedScale ?? 1.0)
  );
  const windSpeedMs = Math.round(windMs * 100) / 100;

  // Wind direction slowly veers across the afternoon Rift-Valley corridor
  const baseDir = params.windDirectionDeg ?? 115;
  const windDirectionDeg = Math.round(((baseDir + Math.sin(hourFloat * 0.25) * 14) % 360 + 360) % 360);

  // Rainfall rate
  const rainfallMmPerHr =
    params.rainfallMmPerHr !== undefined && params.rainfallMmPerHr > 0
      ? params.rainfallMmPerHr
      : meta.defaultRainMmHr;

  // Visibility (fog, rain, dust reduce visibility sharply)
  const visibilityKm =
    params.visibilityKm !== undefined && params.visibilityKm < 24
      ? params.visibilityKm
      : meta.defaultVisibilityKm;

  // Solar attenuation: cloud cover + rain optical thickness + dust/fog scattering
  const cloudTransmittance = clamp(1 - 0.72 * Math.pow(cloudCoverPct / 100, 1.35), 0.14, 1.0);
  const rainTransmittance = clamp(1 - rainfallMmPerHr * 0.015, 0.42, 1.0);
  const dustTransmittance = clamp(1 - meta.dustAod * 0.28, 0.72, 1.0);
  const fogTransmittance = condition === 'fog' ? clamp(visibilityKm / 3.0, 0.45, 0.9) : 1.0;

  const rawIrr =
    clearSkyIrradianceWm2 *
    cloudTransmittance *
    rainTransmittance *
    dustTransmittance *
    fogTransmittance *
    params.irradianceScale;

  const solarIrradianceWm2 = solar.elevationDeg <= 0 ? 0 : Math.max(0, Math.round(rawIrr * 10) / 10);

  const isFallback = mode === 'live' && (!liveWeather || !liveWeather.available);
  const provenanceLabel: WeatherProvenanceLabel = 'Synthetic scenario weather';

  const floodRiskLevel: InstantWeatherState['floodRiskLevel'] =
    params.floodSeverityActive || condition === 'thunderstorm' || rainfallMmPerHr >= 24
      ? 'Severe'
      : rainfallMmPerHr >= 12 || condition === 'heavy_rain'
      ? 'Warning'
      : rainfallMmPerHr >= 2 || condition === 'light_rain'
      ? 'Watch'
      : 'None';

  let weatherAlert: string | undefined;
  if (condition === 'thunderstorm' || floodRiskLevel === 'Severe') {
    weatherAlert = 'Thunderstorm / Severe Rainfall Warning — eastern drainage flood risk elevated';
  } else if (windSpeedMs > (params.windCutOutMs ?? 22)) {
    weatherAlert = 'High Wind Cut-Out Alert — turbine protective brake engaged';
  } else if (condition === 'hot_dry' && temperatureC >= 33) {
    weatherAlert = 'Heatwave Thermal Derating — elevated PV cell temperature & cooling load';
  } else if (condition === 'fog' && visibilityKm < 1.5) {
    weatherAlert = 'Dense Fog Advisory — reduced atmospheric visibility';
  } else if (condition === 'dusty') {
    weatherAlert = 'Dust Haze Advisory — aerosol solar beam attenuation active';
  }

  return {
    condition,
    selectedCondition: params.weatherCondition ?? 'automatic',
    conditionLabel: meta.label,
    mode,
    presetId: params.weatherPresetId,
    temperatureC,
    relativeHumidityPct,
    windSpeedMs,
    windDirectionDeg,
    windDirectionCardinal: windDirectionCardinal(windDirectionDeg),
    solarIrradianceWm2,
    clearSkyIrradianceWm2,
    cloudCoverPct,
    rainfallMmPerHr,
    visibilityKm,
    dustAod: meta.dustAod,
    floodRiskLevel,
    weatherAlert,
    provenanceLabel,
    sourceAttribution: isFallback
      ? 'Live Open-Meteo feed unavailable — synthetic Adama weather fallback active'
      : 'Adama Rift-Valley Research Scenario Weather Model',
    observedTimestamp: isFallback && liveWeather?.error ? `Fallback (${liveWeather.error})` : undefined,
    isFallback,
  };
}

/**
 * Evaluates exact instantaneous microgrid telemetry at any continuous simulation second
 * (e.g., 14:23:18) by smoothly interpolating hourly dispatch + recomputing instantaneous
 * solar PV, wind turbine power curve, and street-lighting twilight load.
 */
export function evaluateInstantStepAtSecond(
  steps: HourlySimulationStep[],
  simSeconds: number,
  params: SimulationParams,
  dateIso: string,
  liveWeather?: LiveWeatherPayload | null
): {
  step: HourlySimulationStep;
  solar: SolarGeometry;
  weather: InstantWeatherState;
  hourIndexFloat: number;
} {
  const safeSteps = steps.length > 0 ? steps : [];
  const totalSeconds = Math.max(3600, safeSteps.length * 3600);
  const clampedSimSec = ((simSeconds % totalSeconds) + totalSeconds) % totalSeconds;
  const hourIndexFloat = clampedSimSec / 3600;

  const h0 = Math.min(safeSteps.length - 1, Math.floor(hourIndexFloat));
  const h1 = Math.min(safeSteps.length - 1, (h0 + 1) % Math.max(1, safeSteps.length));
  const frac = hourIndexFloat - Math.floor(hourIndexFloat);

  const s0 = safeSteps[h0];
  const s1 = safeSteps[h1] ?? s0;

  const timeOfDaySec = clampedSimSec % 86400;
  const solar = computeSolarGeometry(dateIso, timeOfDaySec);
  const weather = computeWeatherForTime(params, dateIso, timeOfDaySec, liveWeather);

  // Instantaneous PV output from instantaneous solar irradiance + temperature
  let parkPvPotentialKw = 0;
  let cellTempC = weather.temperatureC;
  if (weather.solarIrradianceWm2 > 0 && params.pvCapacityKwp > 0) {
    // Tilted array plane-of-array factor (panels tilted 10° south in Adama)
    const tiltFactor = clamp(1.0 + 0.05 * Math.cos(((solar.azimuthDeg - 180) * DEG2RAD)), 0.94, 1.06);
    cellTempC = weather.temperatureC + ((45 - 20) / 800) * weather.solarIrradianceWm2;
    const tempFactor = clamp(1 - 0.0038 * (cellTempC - 25), 0.72, 1.08);
    const effRatio = params.panelEfficiencyPct / 20.5;
    const dustSoilingLoss = weather.condition === 'dusty' ? 0.94 : weather.rainfallMmPerHr > 1 ? 0.99 : 0.98;
    parkPvPotentialKw =
      Math.round(
        params.pvCapacityKwp *
          (weather.solarIrradianceWm2 / 1000) *
          tiltFactor *
          effRatio *
          tempFactor *
          0.96 *
          dustSoilingLoss *
          100
      ) / 100;
  }

  const microgridBuildingDemandsKw: Record<string, number> = {};
  for (const a of s0.allocations) {
    microgridBuildingDemandsKw[a.assetId] = a.status === 'Flood Isolated' ? 0 : a.demandKw;
  }
  const distributedPvRaw = computeDistributedRooftopPvStep({
    irradianceWm2: weather.solarIrradianceWm2,
    solarAzimuthDeg: solar.azimuthDeg,
    ambientTempC: weather.temperatureC,
    weatherCondition: weather.condition,
    rainfallMmPerHr: weather.rainfallMmPerHr,
    hourOfDay: timeOfDaySec / 3600,
    gridConnected: s0.gridConnected,
    floodActive: params.floodSeverityActive,
    params,
    centralizedParkKw: parkPvPotentialKw,
    microgridBuildingDemandsKw,
  });
  const distributedContributionKw = distributedPvRaw.sites.reduce((sum, s) => {
    if (s.connectionScope === 'microgrid_direct') return sum + s.generationKw;
    return sum + s.exportedKw;
  }, 0);
  const pvPotentialKw = Math.round((parkPvPotentialKw + distributedContributionKw) * 100) / 100;

  // Instantaneous wind output from continuous windSpeedMs
  const cutIn = params.windCutInMs ?? 3.0;
  const rated = params.windRatedMs ?? 11.5;
  const cutOut = params.windCutOutMs ?? 22.0;
  let windPotentialKw = 0;
  let windRotorRpm = 0;
  let windStatus: HourlySimulationStep['windStatus'] = 'Offline';
  if (params.windCapacityKw > 0) {
    if (weather.windSpeedMs < cutIn) {
      windStatus = 'Below Cut-In';
      windRotorRpm = Math.round(weather.windSpeedMs * 1.5 * 10) / 10;
    } else if (weather.windSpeedMs > cutOut) {
      windStatus = 'Cut-Out Brake';
      windRotorRpm = 0;
    } else {
      windStatus = 'Generating';
      const powerRatio =
        weather.windSpeedMs >= rated
          ? 1
          : clamp(
              (Math.pow(weather.windSpeedMs, 3) - Math.pow(cutIn, 3)) /
                Math.max(1, Math.pow(rated, 3) - Math.pow(cutIn, 3)),
              0,
              1
            );
      windPotentialKw = Math.round(params.windCapacityKw * powerRatio * 0.95 * 100) / 100;
      const speedFrac = clamp((weather.windSpeedMs - cutIn) / Math.max(1, rated - cutIn), 0, 1);
      windRotorRpm = Math.round((12 + speedFrac * 22) * 10) / 10;
    }
  }

  const dayNumber = Math.floor(clampedSimSec / 86400) + 1;
  const hms = formatSecondsToHms(timeOfDaySec);
  const label = safeSteps.length > 24 ? `D${dayNumber} ${hms}` : hms;

  const streetLightingLoadKw =
    Math.round((params.streetLightingPeakKw ?? 14) * solar.streetlightDimFactor * 100) / 100;

  // Interpolate demand, battery SoC, and allocations smoothly between hourly solver steps
  const totalDemandBase = lerp(s0.totalDemandKw, s1.totalDemandKw, frac);
  const totalDemandKw = Math.round(totalDemandBase * 100) / 100;
  const batterySocPct = Math.round(lerp(s0.batterySocPct, s1.batterySocPct, frac) * 10) / 10;

  // Scale PV & wind actual generation smoothly while respecting curtailment / export ratio of hour
  const pvGenRatio = s0.pvPotentialKw > 0.1 ? clamp(s0.pvGenerationKw / s0.pvPotentialKw, 0, 1) : 1;
  const pvGenerationKw = Math.round(pvPotentialKw * pvGenRatio * 100) / 100;
  const pvCurtailmentKw = Math.max(0, Math.round((pvPotentialKw - pvGenerationKw) * 100) / 100);
  const windGenerationKw = windPotentialKw;
  const distributedPvCurtailed =
    pvGenRatio < 0.999 ? applyDistributedPvCurtailment(distributedPvRaw, 1 - pvGenRatio) : distributedPvRaw;
  const distributedPv = {
    ...distributedPvCurtailed,
    centralizedParkKw: Math.round(parkPvPotentialKw * pvGenRatio * 100) / 100,
  };

  const totalServedKw = Math.round(lerp(s0.totalServedKw, s1.totalServedKw, frac) * 100) / 100;
  const totalUnservedKw = Math.max(0, Math.round((totalDemandKw - totalServedKw) * 100) / 100);
  const batteryPowerKw = Math.round(lerp(s0.batteryPowerKw, s1.batteryPowerKw, frac) * 100) / 100;
  const gridImportKw = Math.round(lerp(s0.gridImportKw, s1.gridImportKw, frac) * 100) / 100;
  const gridExportKw = Math.round(lerp(s0.gridExportKw, s1.gridExportKw, frac) * 100) / 100;

  const step: HourlySimulationStep = {
    ...s0,
    hourIndex: h0,
    hourOfDay: Math.floor(timeOfDaySec / 3600),
    dayNumber,
    label,
    solarElevationDeg: solar.elevationDeg,
    solarAzimuthDeg: solar.azimuthDeg,
    irradianceWm2: weather.solarIrradianceWm2,
    forecastIrradianceWm2: Math.round(lerp(s0.forecastIrradianceWm2, s1.forecastIrradianceWm2, frac) * 10) / 10,
    cellTempC: Math.round(cellTempC * 10) / 10,
    pvPotentialKw,
    pvGenerationKw,
    pvForecastKw: Math.round(lerp(s0.pvForecastKw, s1.pvForecastKw, frac) * 100) / 100,
    pvCurtailmentKw,
    weatherCondition: weather.condition,
    airTempC: weather.temperatureC,
    relativeHumidityPct: weather.relativeHumidityPct,
    windDirectionDeg: weather.windDirectionDeg,
    cloudCoverPct: weather.cloudCoverPct,
    rainfallMmPerHr: weather.rainfallMmPerHr,
    visibilityKm: weather.visibilityKm,
    streetLightingLoadKw,
    sunriseFormatted: solar.sunriseFormatted,
    sunsetFormatted: solar.sunsetFormatted,
    weatherProvenance: weather.provenanceLabel,
    windSpeedMs: weather.windSpeedMs,
    windRotorRpm,
    windPotentialKw,
    windGenerationKw,
    windForecastKw: Math.round(lerp(s0.windForecastKw, s1.windForecastKw, frac) * 100) / 100,
    windStatus,
    batteryPowerKw,
    batterySocPct,
    batteryBackupHours: Math.round(lerp(s0.batteryBackupHours, s1.batteryBackupHours, frac) * 10) / 10,
    gridConnected: s0.gridConnected,
    gridImportKw,
    gridExportKw,
    flowPvToLoadsKw: Math.round(lerp(s0.flowPvToLoadsKw, s1.flowPvToLoadsKw, frac) * 100) / 100,
    flowPvToBatteryKw: Math.round(lerp(s0.flowPvToBatteryKw, s1.flowPvToBatteryKw, frac) * 100) / 100,
    flowWindToLoadsKw: Math.round(lerp(s0.flowWindToLoadsKw, s1.flowWindToLoadsKw, frac) * 100) / 100,
    flowWindToBatteryKw: Math.round(lerp(s0.flowWindToBatteryKw, s1.flowWindToBatteryKw, frac) * 100) / 100,
    flowBatteryToLoadsKw: Math.round(lerp(s0.flowBatteryToLoadsKw, s1.flowBatteryToLoadsKw, frac) * 100) / 100,
    flowGridToLoadsKw: Math.round(lerp(s0.flowGridToLoadsKw, s1.flowGridToLoadsKw, frac) * 100) / 100,
    flowGridExportKw: Math.round(lerp(s0.flowGridExportKw, s1.flowGridExportKw, frac) * 100) / 100,
    totalDemandKw,
    totalServedKw,
    totalUnservedKw,
    transformerLoadingPct: Math.round(lerp(s0.transformerLoadingPct, s1.transformerLoadingPct, frac) * 10) / 10,
    busVoltagesPu: {
      B0_GRID: Math.round(lerp(s0.busVoltagesPu.B0_GRID, s1.busVoltagesPu.B0_GRID, frac) * 1000) / 1000,
      B1_CRITICAL: Math.round(lerp(s0.busVoltagesPu.B1_CRITICAL, s1.busVoltagesPu.B1_CRITICAL, frac) * 1000) / 1000,
      B2_COMMUNITY: Math.round(lerp(s0.busVoltagesPu.B2_COMMUNITY, s1.busVoltagesPu.B2_COMMUNITY, frac) * 1000) / 1000,
      B3_RESIDENTIAL: Math.round(lerp(s0.busVoltagesPu.B3_RESIDENTIAL, s1.busVoltagesPu.B3_RESIDENTIAL, frac) * 1000) / 1000,
    },
    distributionLossesKw: Math.round(lerp(s0.distributionLossesKw, s1.distributionLossesKw, frac) * 100) / 100,
    distributedPv,
  };

  return { step, solar, weather, hourIndexFloat };
}
