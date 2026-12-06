import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS, SCENARIOS } from '../data/adamaDefaults';
import {
  HV_TOWER_SPECS,
  LV_POLE_SPECS,
  MV_POLE_SPECS,
  ROUTED_FEEDER_SPANS,
  SITE_ROADS,
  generateCatenaryPoints,
  terrainHeightAt,
  validateSpatialLayout,
} from './spatialLayout';
import { runMicrogridSimulation } from './microgridEngine';
import { computeTransmissionTelemetry } from './networkTopology';

test('spatial layout passes full zero-overlap, road-clearance, HV ROW, and grounding validation', () => {
  const report = validateSpatialLayout(
    ADAMA_ASSETS,
    SITE_ROADS,
    HV_TOWER_SPECS,
    MV_POLE_SPECS,
    LV_POLE_SPECS,
    ROUTED_FEEDER_SPANS
  );

  assert.equal(
    report.valid,
    true,
    `Spatial validation failed with issues:\n${report.issues.map((i) => `  [${i.code}] ${i.message}`).join('\n')}`
  );
  assert.equal(report.checkedAssets, ADAMA_ASSETS.length);
  assert.ok(report.checkedSpans >= 16);
});

test('catenary curve generates realistic mid-span sag with exact endpoint attachment', () => {
  const start: [number, number, number] = [-112, 16.5, -32];
  const end: [number, number, number] = [-112, 14.0, 18];
  const pts = generateCatenaryPoints(start, end, 2.2, 16);

  assert.equal(pts.length, 17);
  assert.deepEqual(pts[0], start);
  assert.deepEqual(pts[pts.length - 1], end);

  const mid = pts[8];
  const linearMidY = (start[1] + end[1]) / 2;
  assert.ok(Math.abs(mid[1] - (linearMidY - 2.2)) < 0.01);
  // Road crossing clearance at Z=0 must exceed 9.5m
  assert.ok(mid[1] > 12.0, `Expected high road-crossing clearance > 12m, got ${mid[1]}`);
});

test('active urban site basin sits flat at y=0 while outer Rift-Valley hills rise outside perimeter', () => {
  assert.equal(terrainHeightAt(0, 0), 0);
  assert.equal(terrainHeightAt(-112, 46), 0);
  assert.equal(terrainHeightAt(86, -96), 0);
  assert.ok(terrainHeightAt(-240, -240) > 4);
  assert.ok(terrainHeightAt(240, 220) > 4);
});

test('computeTransmissionTelemetry returns all 10 required HV parameters and responds to outages', () => {
  const hv = ADAMA_ASSETS.find((a) => a.id === 'hv_corridor_132')!;
  const baseline = runMicrogridSimulation(DEFAULT_SIMULATION_PARAMS, 'A');
  const evening = baseline.steps[19];
  const tel = computeTransmissionTelemetry(hv, evening);

  assert.ok(tel.nominalVoltageLabel.includes('132'));
  assert.equal(tel.numberOfPhases, 3);
  assert.ok(tel.conductorType.includes('ACSR'));
  assert.equal(tel.lineLengthM, 192);
  assert.ok(tel.activePowerKw > 0);
  assert.ok(tel.reactivePowerKvar > 0);
  assert.ok(tel.currentAmps > 0);
  assert.ok(tel.loadingPct > 0);
  assert.equal(tel.operatingStatus, 'Energized');
  assert.equal(tel.isRepresentativeAssumption, true);

  const scC = SCENARIOS.find((s) => s.id === 'C')!;
  const outageSim = runMicrogridSimulation({ ...DEFAULT_SIMULATION_PARAMS, ...scC.patchParams }, 'C');
  const outageTel = computeTransmissionTelemetry(hv, outageSim.steps[12]);
  assert.equal(outageTel.operatingStatus, 'Disconnected (Grid Outage)');
  assert.equal(outageTel.currentAmps, 0);
  assert.equal(outageTel.activePowerKw, 0);
});
