import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS, SCENARIOS } from '../data/adamaDefaults';
import {
  compareDispatchStrategies,
  computeIrradianceForHour,
  computeJainsFairnessIndex,
  computePvOutputKw,
  computeWindOutputKw,
  computeWindSpeedForHour,
  runMicrogridSimulation,
} from './microgridEngine';
import { computeTransformerTelemetry, getConnectedAssetIds } from './networkTopology';
import { computeSensorTelemetry } from './sensorTelemetry';

test('solar irradiance is zero at night and peaks near midday in Adama', () => {
  const midnight = computeIrradianceForHour(0, 'clear_dry', 1.0, 10);
  const noon = computeIrradianceForHour(12, 'clear_dry', 1.0, 10);
  assert.equal(midnight.irradianceWm2, 0);
  assert.ok(noon.irradianceWm2 > 750, `Expected noon irradiance > 750 W/m2, got ${noon.irradianceWm2}`);
});

test('PV output responds to irradiance and temperature derating', () => {
  const highIrr = computePvOutputKw(900, DEFAULT_SIMULATION_PARAMS);
  const lowIrr = computePvOutputKw(300, DEFAULT_SIMULATION_PARAMS);
  assert.ok(highIrr.pvKw > lowIrr.pvKw * 2.5);
  assert.ok(highIrr.cellTempC > DEFAULT_SIMULATION_PARAMS.ambientTempC);
});

test('wind turbine physics obeys cut-in, cubic power curve, rated cap, and cut-out braking', () => {
  const below = computeWindOutputKw(2.2, DEFAULT_SIMULATION_PARAMS);
  assert.equal(below.windKw, 0);
  assert.equal(below.windStatus, 'Below Cut-In');

  const mid = computeWindOutputKw(7.5, DEFAULT_SIMULATION_PARAMS);
  const high = computeWindOutputKw(11.8, DEFAULT_SIMULATION_PARAMS);
  assert.ok(mid.windKw > 5 && mid.windKw < DEFAULT_SIMULATION_PARAMS.windCapacityKw);
  assert.equal(mid.windStatus, 'Generating');
  assert.ok(high.windKw > mid.windKw);
  assert.ok(high.rotorRpm > mid.rotorRpm);

  const storm = computeWindOutputKw(25.0, DEFAULT_SIMULATION_PARAMS);
  assert.equal(storm.windKw, 0);
  assert.equal(storm.rotorRpm, 0);
  assert.equal(storm.windStatus, 'Cut-Out Brake');

  const afternoonWind = computeWindSpeedForHour(16, 'clear_dry', 1.0);
  const dawnWind = computeWindSpeedForHour(4, 'clear_dry', 1.0);
  assert.ok(afternoonWind > dawnWind);
});

test('battery SoC remains within configured min and max bounds across 72h outage', () => {
  const scD = SCENARIOS.find((s) => s.id === 'D')!;
  const params = { ...DEFAULT_SIMULATION_PARAMS, ...scD.patchParams };
  const result = runMicrogridSimulation(params, 'D');

  assert.equal(result.steps.length, 72);
  for (const step of result.steps) {
    assert.ok(step.batterySocPct >= params.minSocPct - 0.1, `SoC dipped below min: ${step.batterySocPct}`);
    assert.ok(step.batterySocPct <= 98.5, `SoC exceeded max: ${step.batterySocPct}`);
    assert.equal(step.gridImportKw, 0, 'Grid import must be 0 during 72h outage');
  }
});

test('Scenario G flood emergency deterministically isolates flood-exposed Bus B3 assets', () => {
  const scG = SCENARIOS.find((s) => s.id === 'G')!;
  const params = { ...DEFAULT_SIMULATION_PARAMS, ...scG.patchParams };
  const result = runMicrogridSimulation(params, 'G');

  const noonStep = result.steps[12];
  const isolated = noonStep.allocations.filter((a) => a.status === 'Flood Isolated');
  assert.ok(isolated.length >= 3, 'Expected Water Pump, Marketplace, and East Residential to be flood isolated');
  assert.equal(noonStep.networkStatus, 'Flood Isolation');
  for (const item of isolated) {
    assert.equal(item.allocatedKw, 0);
  }
});

test('Equity-aware optimization preserves household lifeline access and critical resilience better than greedy rule-based', () => {
  const scC = SCENARIOS.find((s) => s.id === 'C')!;
  const paramsC = {
    ...DEFAULT_SIMULATION_PARAMS,
    ...scC.patchParams,
    minHouseholdEquityFloorPct: 35,
  };
  const compC = compareDispatchStrategies(paramsC, 'C');
  const ruleC = compC.find((c) => c.strategy === 'rule_based')!;
  const optC = compC.find((c) => c.strategy === 'optimization')!;
  const aiC = compC.find((c) => c.strategy === 'ai_optimization')!;

  assert.ok(
    aiC.criticalServedPct >= 99 && optC.criticalServedPct >= 99,
    `Expected Scenario C optimization critical served >= 99%, got opt=${optC.criticalServedPct}%, ai=${aiC.criticalServedPct}%`
  );
  assert.ok(
    aiC.criticalServedPct > ruleC.criticalServedPct,
    `Expected Scenario C AI-opt P1 survival (${aiC.criticalServedPct}%) > rule-based (${ruleC.criticalServedPct}%)`
  );
  assert.ok(
    aiC.householdAccessPct >= 35,
    `Expected Scenario C AI-opt household lifeline access >= 35%, got ${aiC.householdAccessPct}%`
  );

  const scH = SCENARIOS.find((s) => s.id === 'H')!;
  const stressedParams = {
    ...DEFAULT_SIMULATION_PARAMS,
    ...scH.patchParams,
    minHouseholdEquityFloorPct: 35,
  };
  const compH = compareDispatchStrategies(stressedParams, 'H');
  const ruleH = compH.find((c) => c.strategy === 'rule_based')!;
  const aiH = compH.find((c) => c.strategy === 'ai_optimization')!;

  assert.ok(
    aiH.criticalServedPct >= ruleH.criticalServedPct,
    `Expected Scenario H AI-opt P1 critical served (${aiH.criticalServedPct}%) >= rule-based (${ruleH.criticalServedPct}%)`
  );
});

test('Jain fairness index equals 1.0 when all groups have equal share and < 1 when skewed', () => {
  assert.equal(computeJainsFairnessIndex([0.8, 0.8, 0.8]), 1);
  const skewed = computeJainsFairnessIndex([1.0, 1.0, 0.0]);
  assert.ok(skewed > 0.65 && skewed < 0.68);
});

test('computeTransformerTelemetry calculates loading, kVAR, losses, oil temp, and flood isolation accurately', () => {
  const baseline = runMicrogridSimulation(DEFAULT_SIMULATION_PARAMS, 'A');
  const eveningStep = baseline.steps[19];

  const mainTx = ADAMA_ASSETS.find((a) => a.id === 'tx_main_11_04')!;
  const mainTel = computeTransformerTelemetry(mainTx, eveningStep, DEFAULT_SIMULATION_PARAMS);
  assert.equal(mainTel.ratedKva, 500);
  assert.equal(mainTel.primaryVoltageKv, 11);
  assert.equal(mainTel.secondaryVoltageKv, 0.4);
  assert.ok(mainTel.activePowerKw > 0);
  assert.ok(mainTel.reactivePowerKvar > 0);
  assert.ok(mainTel.oilTempC > DEFAULT_SIMULATION_PARAMS.ambientTempC);
  assert.ok(mainTel.efficiencyPct > 90 && mainTel.efficiencyPct <= 100);
  assert.equal(mainTel.operatingStatus, 'Nominal');

  const poleT2 = ADAMA_ASSETS.find((a) => a.id === 'tx_pole_b2_community')!;
  const poleT2Tel = computeTransformerTelemetry(poleT2, baseline.steps[11], DEFAULT_SIMULATION_PARAMS);
  assert.equal(poleT2Tel.ratedKva, 160);
  assert.ok(poleT2Tel.loadingPct > 0);
  assert.ok(poleT2Tel.connectedCircuits.includes('school'));

  const scG = SCENARIOS.find((s) => s.id === 'G')!;
  const floodParams = { ...DEFAULT_SIMULATION_PARAMS, ...scG.patchParams };
  const floodSim = runMicrogridSimulation(floodParams, 'G');
  const poleT3 = ADAMA_ASSETS.find((a) => a.id === 'tx_pole_b3_east')!;
  const floodTel = computeTransformerTelemetry(poleT3, floodSim.steps[12], floodParams);
  assert.equal(floodTel.operatingStatus, 'Flood Isolated');
  assert.equal(floodTel.activePowerKw, 0);
});

test('computeSensorTelemetry derives live readings and 24h histories from simulation state', () => {
  const baseline = runMicrogridSimulation(DEFAULT_SIMULATION_PARAMS, 'A');
  const noon = baseline.steps[12];

  const weatherSensor = ADAMA_ASSETS.find((a) => a.id === 'sensor_weather_station')!;
  const weatherSnap = computeSensorTelemetry(weatherSensor, noon, baseline.steps, DEFAULT_SIMULATION_PARAMS, ADAMA_ASSETS);
  assert.equal(weatherSnap.unit, 'W/m²');
  assert.equal(weatherSnap.history24h.length, 24);
  assert.ok(Number(weatherSnap.currentReading) > 600);

  const anemometer = ADAMA_ASSETS.find((a) => a.id === 'sensor_wind_anemometer')!;
  const windSnap = computeSensorTelemetry(anemometer, baseline.steps[16], baseline.steps, DEFAULT_SIMULATION_PARAMS, ADAMA_ASSETS);
  assert.equal(windSnap.unit, 'm/s');
  assert.ok(Number(windSnap.currentReading) > 3);

  const scG = SCENARIOS.find((s) => s.id === 'G')!;
  const floodParams = { ...DEFAULT_SIMULATION_PARAMS, ...scG.patchParams };
  const floodSim = runMicrogridSimulation(floodParams, 'G');
  const feederSensor = ADAMA_ASSETS.find((a) => a.id === 'sensor_feeder_pq')!;
  const feederSnap = computeSensorTelemetry(feederSensor, floodSim.steps[12], floodSim.steps, floodParams, ADAMA_ASSETS);
  assert.equal(feederSnap.commStatus, 'Fault / Isolated');
  assert.equal(feederSnap.currentReading, '0.0');
});

test('getConnectedAssetIds traverses HV -> Substation -> Transformer -> Building topology paths accurately', () => {
  const t2Links = getConnectedAssetIds('tx_pole_b2_community', ADAMA_ASSETS);
  assert.ok(t2Links.upstream.has('hv_corridor_132'));
  assert.ok(t2Links.upstream.has('substation_eeu'));
  assert.ok(t2Links.upstream.has('control_centre'));
  assert.ok(t2Links.upstream.has('solar_pv_park'));
  assert.ok(t2Links.upstream.has('wind_turbine_north'));
  assert.ok(t2Links.downstream.has('bldg_school'));
  assert.ok(t2Links.downstream.has('bldg_community_centre'));
  assert.ok(t2Links.downstream.has('bldg_marketplace'));

  const healthLinks = getConnectedAssetIds('bldg_health_centre', ADAMA_ASSETS);
  assert.ok(healthLinks.upstream.has('control_centre'));
  assert.ok(healthLinks.upstream.has('tx_main_11_04'));
  assert.ok(healthLinks.upstream.has('substation_eeu'));
  assert.ok(healthLinks.upstream.has('hv_corridor_132'));
  assert.equal(healthLinks.downstream.size, 0);
});
