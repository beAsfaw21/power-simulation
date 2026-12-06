import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SIMULATION_PARAMS } from '../data/adamaDefaults';
import {
  addDaysToDateIso,
  computeSolarGeometry,
  computeWeatherForTime,
  evaluateInstantStepAtSecond,
  formatSecondsToHms,
} from './astronomyAndWeather';
import { runMicrogridSimulation } from './microgridEngine';
import type { LiveWeatherPayload } from '../types/microgrid';

test('solar astronomy computes seasonal variation in sunrise and sunset for Adama (8.54N, 39.27E)', () => {
  const juneSolstice = computeSolarGeometry('2026-06-21', 12 * 3600);
  const decSolstice = computeSolarGeometry('2026-12-21', 12 * 3600);

  // June and December sunrise/sunset must differ genuinely (not hardcoded!)
  assert.notEqual(juneSolstice.sunriseFormatted, decSolstice.sunriseFormatted);
  assert.notEqual(juneSolstice.sunsetFormatted, decSolstice.sunsetFormatted);

  // Adama (UTC+3 at 39.27E) has sunrise between 05:50 and 06:50 and sunset between 17:55 and 18:55
  assert.ok(juneSolstice.sunriseSeconds >= 5.5 * 3600 && juneSolstice.sunriseSeconds <= 6.8 * 3600);
  assert.ok(decSolstice.sunsetSeconds >= 17.8 * 3600 && decSolstice.sunsetSeconds <= 18.9 * 3600);

  // Noon elevation > 55 deg; Midnight elevation < -45 deg
  assert.ok(juneSolstice.elevationDeg > 55);
  const midnight = computeSolarGeometry('2026-06-21', 0);
  assert.ok(midnight.elevationDeg < -45);
  assert.equal(midnight.isNight, true);
  assert.equal(midnight.streetlightDimFactor, 1);
  assert.equal(juneSolstice.streetlightDimFactor, 0);
});

test('progressive twilight dims streetlights smoothly around sunset', () => {
  const juneNoon = computeSolarGeometry('2026-06-21', 12 * 3600);
  const sunsetTime = juneNoon.sunsetSeconds;
  const beforeSunset = computeSolarGeometry('2026-06-21', sunsetTime - 40 * 60);
  const atSunset = computeSolarGeometry('2026-06-21', sunsetTime);
  const afterDusk = computeSolarGeometry('2026-06-21', sunsetTime + 35 * 60);

  assert.ok(beforeSunset.streetlightDimFactor < atSunset.streetlightDimFactor);
  assert.ok(atSunset.streetlightDimFactor < afterDusk.streetlightDimFactor);
  assert.equal(afterDusk.streetlightDimFactor, 1);
});

test('dynamic weather conditions couple physically with irradiance, wind, visibility, and flood risk', () => {
  const clear = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'clear_sky', cloudCoverPct: 8 },
    '2026-06-21',
    12.5 * 3600
  );
  const overcast = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'overcast', cloudCoverPct: 85 },
    '2026-06-21',
    12.5 * 3600
  );
  const storm = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'thunderstorm', cloudCoverPct: 99 },
    '2026-06-21',
    12.5 * 3600
  );
  const windy = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'windy', windSpeedScale: 1.3 },
    '2026-06-21',
    16 * 3600
  );
  const foggy = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'fog' },
    '2026-06-21',
    6.5 * 3600
  );

  assert.ok(clear.solarIrradianceWm2 > overcast.solarIrradianceWm2 * 2);
  assert.ok(overcast.solarIrradianceWm2 > storm.solarIrradianceWm2);
  assert.equal(storm.floodRiskLevel, 'Severe');
  assert.ok(storm.rainfallMmPerHr > 20);
  assert.ok(windy.windSpeedMs > clear.windSpeedMs + 3);
  assert.ok(foggy.visibilityKm < 2);
});

test('Mode A live weather interpolates hourly forecast and reports live provenance cleanly', () => {
  const mockLive: LiveWeatherPayload = {
    available: true,
    source: 'Open-Meteo API',
    locationName: 'Adama, Ethiopia',
    latitude: 8.54,
    longitude: 39.27,
    timezone: 'Africa/Addis_Ababa',
    fetchedAt: '2026-06-21T09:00:00Z',
    observedAt: '2026-06-21T12:00',
    provenanceLabel: 'Live observed/analysis weather',
    current: null,
    hourly: [
      {
        timeIso: '2026-06-21T12:00',
        hourOfDay: 12,
        dayOffset: 0,
        temperatureC: 28,
        relativeHumidityPct: 42,
        windSpeedMs: 6.0,
        windDirectionDeg: 100,
        cloudCoverPct: 20,
        rainfallMmPerHr: 0,
        shortwaveRadiationWm2: 880,
        visibilityKm: 22,
        weatherCode: 1,
        condition: 'partly_cloudy',
      },
      {
        timeIso: '2026-06-21T13:00',
        hourOfDay: 13,
        dayOffset: 0,
        temperatureC: 30,
        relativeHumidityPct: 38,
        windSpeedMs: 8.0,
        windDirectionDeg: 120,
        cloudCoverPct: 30,
        rainfallMmPerHr: 0,
        shortwaveRadiationWm2: 920,
        visibilityKm: 20,
        weatherCode: 2,
        condition: 'partly_cloudy',
      },
    ],
  };

  const weatherMid = computeWeatherForTime(
    { ...DEFAULT_SIMULATION_PARAMS, weatherOperatingMode: 'live' },
    '2026-06-21',
    12.5 * 3600,
    mockLive
  );

  assert.equal(weatherMid.provenanceLabel, 'Live observed/analysis weather');
  assert.equal(weatherMid.isFallback, false);
  assert.equal(weatherMid.temperatureC, 29);
  assert.equal(weatherMid.windSpeedMs, 7);
  assert.equal(weatherMid.solarIrradianceWm2, 900);
});

test('coupled simulation responds to weather changes and evaluates continuous HH:MM:SS timestamps', () => {
  const clearSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'clear_sky', cloudCoverPct: 5 },
    'A'
  );
  const stormSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'thunderstorm', cloudCoverPct: 98, floodSeverityActive: true },
    'A'
  );

  assert.ok(clearSim.summary.solarGenerationKwh > stormSim.summary.solarGenerationKwh * 2);

  // Evaluate at 18:15:30 EAT (around sunset transition)
  const instant = evaluateInstantStepAtSecond(
    clearSim.steps,
    18 * 3600 + 15 * 60 + 30,
    DEFAULT_SIMULATION_PARAMS,
    '2026-06-21'
  );
  assert.equal(instant.step.label, '18:15:30');
  assert.equal(formatSecondsToHms(18 * 3600 + 15 * 60 + 30), '18:15:30');
  assert.equal(addDaysToDateIso('2026-12-31', 1), '2027-01-01');
});
