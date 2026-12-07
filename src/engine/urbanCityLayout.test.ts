import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS, SCENARIOS } from '../data/adamaDefaults';
import { runMicrogridSimulation } from './microgridEngine';
import {
  CONVENTIONAL_POLES,
  CONVENTIONAL_SPANS,
  CONVENTIONAL_TRANSFORMERS,
  PCC_INTERTIE_SPEC,
  URBAN_BUILDINGS,
  computeUrbanElementTelemetry,
  validateUrbanCityLayout,
} from './urbanCityLayout';
import { SITE_ROADS } from './spatialLayout';

test('urban city layout passes zero-overlap, road clearance, HV ROW, and grounding checks across all 4 zones', () => {
  const report = validateUrbanCityLayout(ADAMA_ASSETS, SITE_ROADS);

  assert.equal(
    report.valid,
    true,
    `Urban layout validation failed:\n${report.errors.map((e) => `  - ${e}`).join('\n')}`
  );
  assert.ok(report.checkedBuildings >= 28);
  assert.ok(report.checkedPoles >= 36);
  assert.ok(CONVENTIONAL_SPANS.length >= 40);

  // Verify diverse G+5 and G+6 apartments exist in Zone A
  const g5g6 = URBAN_BUILDINGS.filter((b) => b.zone === 'zone_a_apartments' && b.floors >= 6);
  assert.ok(g5g6.length >= 6);
  assert.ok(g5g6.some((b) => b.category === 'apartment_g6' && b.floors === 7));
  assert.ok(g5g6.some((b) => b.category === 'apartment_g5' && b.floors === 6));

  // Verify Zone B real-estate villas/duplexes/townhouses, Zone C ordinary homes, Zone D commercial/cultural
  assert.ok(URBAN_BUILDINGS.filter((b) => b.zone === 'zone_b_realestate').length >= 9);
  assert.ok(URBAN_BUILDINGS.filter((b) => b.zone === 'zone_c_ordinary').length >= 12);
  assert.ok(URBAN_BUILDINGS.filter((b) => b.zone === 'zone_d_commercial').length >= 6);

  // Verify 6-building Adama University Campus, Schools, Daycare, Stadium, Parks, Terminal & Clinic
  assert.ok(URBAN_BUILDINGS.some((b) => b.id === 'civic_adama_stadium' && b.category === 'stadium'));
  const uniBuildings = URBAN_BUILDINGS.filter((b) => b.category === 'university_building');
  assert.equal(uniBuildings.length, 6);
  for (const uid of [
    'edu_university_halls_w',
    'edu_university_faculty',
    'edu_university_cafeteria',
    'edu_university_library',
    'edu_university_admin',
    'edu_university_labs_e',
  ]) {
    assert.ok(uniBuildings.some((b) => b.id === uid), `Expected university building ${uid}`);
  }
  assert.ok(URBAN_BUILDINGS.some((b) => b.id === 'edu_daycare_kg' && b.category === 'daycare'));
  assert.ok(URBAN_BUILDINGS.some((b) => b.id === 'health_adama_clinic_pharmacy' && b.category === 'clinic_health'));
  assert.ok(URBAN_BUILDINGS.some((b) => b.id === 'com_central_bus_terminal' && b.category === 'bus_terminal'));
  assert.ok(URBAN_BUILDINGS.some((b) => b.id === 'civic_orthodox_church' && b.category === 'orthodox_church'));
});

test('conventional city buildings and pole transformers never receive smart meters or AI EMS', () => {
  for (const b of URBAN_BUILDINGS) {
    assert.equal(b.gridType, 'conventional');
    assert.equal(b.hasSmartMeter, false);
    assert.equal(b.hasAiEms, false);
  }
  for (const tx of CONVENTIONAL_TRANSFORMERS) {
    assert.equal(tx.gridType, 'conventional');
    assert.equal(tx.hasSmartMeter, false);
    assert.equal(tx.hasAiEms, false);
  }
  assert.ok(CONVENTIONAL_POLES.some((p) => p.feederId === 'MV-CITY'));
  assert.ok(CONVENTIONAL_POLES.some((p) => p.kind === 'lv_conv_pole'));
});

test('PCC isolates microgrid while conventional city buildings lose power during EEU grid outage', () => {
  const normalSim = runMicrogridSimulation(DEFAULT_SIMULATION_PARAMS, 'A');
  const normalDay = normalSim.steps[12];

  const pccNormal = computeUrbanElementTelemetry(PCC_INTERTIE_SPEC.id, normalDay)!;
  const aptNormal = computeUrbanElementTelemetry('apt_g6_bole_north', normalDay)!;
  const villaNormal = computeUrbanElementTelemetry('re_villa_corner_1', normalDay)!;
  const stadiumNormal = computeUrbanElementTelemetry('civic_adama_stadium', normalDay)!;
  const uniNormal = computeUrbanElementTelemetry('edu_university_library', normalDay)!;

  assert.ok(pccNormal.badge.includes('CLOSED'));
  assert.equal(aptNormal.isEnergized, true);
  assert.equal(villaNormal.isEnergized, true);
  assert.equal(stadiumNormal.isEnergized, true);
  assert.equal(uniNormal.isEnergized, true);

  const scC = SCENARIOS.find((s) => s.id === 'C')!;
  const outageSim = runMicrogridSimulation({ ...DEFAULT_SIMULATION_PARAMS, ...scC.patchParams }, 'C');
  const outageStep = outageSim.steps[12];

  const pccOutage = computeUrbanElementTelemetry(PCC_INTERTIE_SPEC.id, outageStep)!;
  const aptOutage = computeUrbanElementTelemetry('apt_g6_bole_north', outageStep)!;
  const txOutage = computeUrbanElementTelemetry('tx_conv_apt_north', outageStep)!;
  const stadiumOutage = computeUrbanElementTelemetry('civic_adama_stadium', outageStep)!;
  const uniOutage = computeUrbanElementTelemetry('edu_university_library', outageStep)!;
  const clinicOutage = computeUrbanElementTelemetry('health_adama_clinic_pharmacy', outageStep)!;

  assert.ok(pccOutage.badge.includes('OPEN'));
  assert.equal(pccOutage.isEnergized, true);
  assert.equal(aptOutage.isEnergized, false);
  assert.equal(txOutage.isEnergized, false);
  assert.equal(stadiumOutage.isEnergized, false);
  assert.equal(uniOutage.isEnergized, false);
  assert.equal(clinicOutage.isEnergized, false);
});
