import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS, SCENARIOS } from '../data/adamaDefaults';
import {
  DISTRIBUTED_ROOFTOP_PV_SITES,
  computeDistributedRooftopPvStep,
  getDefaultRooftopPvCapacitiesMap,
  getRooftopPvSiteByBuildingId,
  getTotalInstalledRooftopPvKwp,
} from './distributedRooftopPv';
import { runMicrogridSimulation } from './microgridEngine';
import { evaluateInstantStepAtSecond } from './astronomyAndWeather';
import { URBAN_BUILDINGS } from './urbanCityLayout';

test('distributed rooftop PV selects 23 participating buildings totaling 445 kWp and leaves non-PV consumers excluded', () => {
  assert.equal(DISTRIBUTED_ROOFTOP_PV_SITES.length, 23);
  const totalKwp = getTotalInstalledRooftopPvKwp(DEFAULT_SIMULATION_PARAMS);
  assert.equal(totalKwp, 445);

  // Selected participating buildings across microgrid core, residential, apartments, daycare, schools, university, commercial, market, stadium
  for (const id of [
    'bldg_health_centre',
    'bldg_community_centre',
    'bldg_school',
    'bldg_res_north',
    'bldg_marketplace',
    're_villa_corner_1',
    're_villa_exec_2',
    're_villa_garden_3',
    're_villa_3storey_4',
    'ord_west_n2',
    'apt_g6_adama_plaza',
    'apt_g5_oasis_res',
    'apt_g6_south_gateway',
    'apt_g4_south_parkview',
    'edu_daycare_kg',
    'edu_primary_secondary_school',
    'edu_university_halls_w',
    'edu_university_library',
    'edu_university_admin',
    'edu_university_labs_e',
    'com_bank_supermarket',
    'com_west_gebeya_market',
    'civic_adama_stadium',
  ]) {
    assert.ok(getRooftopPvSiteByBuildingId(id), `Expected rooftop PV on ${id}`);
  }

  // University solar fleet totals 124 kWp across 4 campus buildings
  const uniKwp = DISTRIBUTED_ROOFTOP_PV_SITES.filter((s) => s.category === 'university').reduce(
    (sum, s) => sum + s.defaultCapacityKwp,
    0
  );
  assert.equal(uniKwp, 124);

  // Non-participating buildings remain ordinary consumers without PV
  for (const nonPvId of [
    'bldg_water_pump',
    'bldg_res_south',
    'bldg_res_east',
    'bldg_emergency_shelter',
    'apt_g6_bole_north',
    'edu_university_faculty',
    'edu_university_cafeteria',
    'health_adama_clinic_pharmacy',
    'ord_west_n1',
  ]) {
    assert.equal(getRooftopPvSiteByBuildingId(nonPvId), undefined, `Expected no rooftop PV on ${nonPvId}`);
  }

  // Existing conventional city layout registry stays unmutated
  for (const b of URBAN_BUILDINGS) {
    assert.equal(b.gridType, 'conventional');
    assert.equal(b.hasSmartMeter, false);
  }
});

test('distributed rooftop PV responds to diurnal time, weather irradiance, and 1-second telemetry updates', () => {
  const clearSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'clear_sky', cloudCoverPct: 10, gridExportPermitted: true },
    'A',
    ADAMA_ASSETS
  );
  const overcastSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'heavy_rain', cloudCoverPct: 90, irradianceScale: 0.45, gridExportPermitted: true },
    'A',
    ADAMA_ASSETS
  );

  const midnight = clearSim.steps[0].distributedPv!;
  const middayClear = clearSim.steps[12].distributedPv!;
  const middayOvercast = overcastSim.steps[12].distributedPv!;

  assert.equal(midnight.totalGenerationKw, 0);
  assert.ok(midnight.sites.every((s) => s.inverterStatus === 'Standby (Night)'));

  assert.ok(middayClear.totalGenerationKw > 260, `Expected high midday rooftop output, got ${middayClear.totalGenerationKw}`);
  assert.ok(
    middayClear.totalGenerationKw > middayOvercast.totalGenerationKw * 1.5,
    'Clear-sky rooftop output should significantly exceed heavy-rain overcast output'
  );
  assert.ok(
    middayClear.totalLocalConsumedKw > 0 && middayClear.totalExportedKw > 0,
    'Midday rooftop solar should split between local building self-consumption and network export'
  );

  // Instantaneous 1-second evaluation at 12:15:30 updates distributedPv smoothly
  const instant = evaluateInstantStepAtSecond(
    clearSim.steps,
    12 * 3600 + 15 * 60 + 30,
    { ...DEFAULT_SIMULATION_PARAMS, weatherCondition: 'clear_sky', gridExportPermitted: true },
    '2025-04-24',
    null
  );
  assert.ok(instant.step.distributedPv);
  assert.ok(instant.step.distributedPv.totalGenerationKw > 180);
});

test('editable rooftop PV capacities and fleet disable flag scale output accurately', () => {
  const customCaps = {
    ...getDefaultRooftopPvCapacitiesMap(),
    civic_adama_stadium: 80,
    re_villa_corner_1: 12,
  };
  const customParams = {
    ...DEFAULT_SIMULATION_PARAMS,
    rooftopPvCapacitiesKwp: customCaps,
  };
  assert.equal(getTotalInstalledRooftopPvKwp(customParams), 445 - 54 + 80 - 6 + 12);

  const baseStep = computeDistributedRooftopPvStep({
    irradianceWm2: 850,
    solarAzimuthDeg: 180,
    ambientTempC: 25,
    weatherCondition: 'clear_sky',
    rainfallMmPerHr: 0,
    hourOfDay: 12,
    gridConnected: true,
    floodActive: false,
    params: DEFAULT_SIMULATION_PARAMS,
    centralizedParkKw: 180,
  });
  const scaledStep = computeDistributedRooftopPvStep({
    irradianceWm2: 850,
    solarAzimuthDeg: 180,
    ambientTempC: 25,
    weatherCondition: 'clear_sky',
    rainfallMmPerHr: 0,
    hourOfDay: 12,
    gridConnected: true,
    floodActive: false,
    params: customParams,
    centralizedParkKw: 180,
  });

  const baseVilla = baseStep.sites.find((s) => s.buildingId === 're_villa_corner_1')!;
  const scaledVilla = scaledStep.sites.find((s) => s.buildingId === 're_villa_corner_1')!;
  assert.ok(scaledVilla.generationKw > baseVilla.generationKw * 1.8);

  const disabledStep = computeDistributedRooftopPvStep({
    irradianceWm2: 850,
    solarAzimuthDeg: 180,
    ambientTempC: 25,
    weatherCondition: 'clear_sky',
    rainfallMmPerHr: 0,
    hourOfDay: 12,
    gridConnected: true,
    floodActive: false,
    params: { ...DEFAULT_SIMULATION_PARAMS, rooftopPvEnabled: false },
    centralizedParkKw: 180,
  });
  assert.equal(disabledStep.totalCapacityKwp, 0);
  assert.equal(disabledStep.totalGenerationKw, 0);
});

test('IEEE 1547 anti-islanding trips community feeder PV during EEU outage while microgrid PV syncs, and Scenario G isolates market PV', () => {
  const scC = SCENARIOS.find((s) => s.id === 'C')!;
  const outageSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, ...scC.patchParams, weatherCondition: 'clear_sky' },
    'C',
    ADAMA_ASSETS
  );
  const middayOutage = outageSim.steps[12].distributedPv!;

  const healthPv = middayOutage.sites.find((s) => s.buildingId === 'bldg_health_centre')!;
  const stadiumPv = middayOutage.sites.find((s) => s.buildingId === 'civic_adama_stadium')!;
  const villaPv = middayOutage.sites.find((s) => s.buildingId === 're_villa_corner_1')!;

  assert.equal(healthPv.inverterStatus, 'Islanded (Microgrid Sync)');
  assert.equal(healthPv.breakerClosed, true);
  assert.ok(healthPv.generationKw > 0);

  assert.equal(stadiumPv.inverterStatus, 'Anti-Islanding Isolated');
  assert.equal(stadiumPv.breakerClosed, false);
  assert.equal(stadiumPv.generationKw, 0);

  assert.equal(villaPv.inverterStatus, 'Anti-Islanding Isolated');
  assert.equal(villaPv.generationKw, 0);

  // Scenario G Flood trip on Marketplace
  const scG = SCENARIOS.find((s) => s.id === 'G')!;
  const floodSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, ...scG.patchParams, weatherCondition: 'clear_sky' },
    'G',
    ADAMA_ASSETS
  );
  const floodMidday = floodSim.steps[12].distributedPv!;
  const marketPv = floodMidday.sites.find((s) => s.buildingId === 'bldg_marketplace')!;
  assert.equal(marketPv.inverterStatus, 'Flood Isolated');
  assert.equal(marketPv.breakerClosed, false);
  assert.equal(marketPv.generationKw, 0);
});
