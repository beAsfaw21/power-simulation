import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS, SCENARIOS } from '../data/adamaDefaults';
import { SITE_ROADS } from './spatialLayout';
import {
  DEFAULT_DISTRIBUTION_DESIGN_CONFIG,
  buildDistributionNetwork,
  computeDistributionItemTelemetry,
  getConductorAttachmentPoints,
  isDistributionSelectionId,
  traceDistributionSelection,
  validateDistributionNetwork,
} from './distributionNetwork';
import { runMicrogridSimulation } from './microgridEngine';

test('buildDistributionNetwork builds radial baseline and optional 11 kV ring backup tie', () => {
  const radial = buildDistributionNetwork('radial');
  const ring = buildDistributionNetwork('ring');

  assert.equal(radial.topologyMode, 'radial');
  assert.equal(ring.topologyMode, 'ring');
  assert.equal(radial.nodes.some((n) => n.feederId === 'MV-RING'), false);
  assert.equal(radial.segments.some((s) => s.feederId === 'MV-RING'), false);

  const ringNodes = ring.nodes.filter((n) => n.feederId === 'MV-RING');
  const ringSegs = ring.segments.filter((s) => s.feederId === 'MV-RING');
  assert.equal(ringNodes.length, 9);
  assert.equal(ringSegs.length, 10);
  assert.ok(ringNodes.some((n) => n.switchId === 'SW-RING'));
  assert.equal(ring.config.isRepresentativeAssumption, true);
});

test('validateDistributionNetwork passes all span, pole-placement, roof-clearance, and wire-attachment checks for radial & ring', () => {
  for (const mode of ['radial', 'ring'] as const) {
    const graph = buildDistributionNetwork(mode);
    const report = validateDistributionNetwork(graph, ADAMA_ASSETS, SITE_ROADS);

    assert.equal(
      report.valid,
      true,
      `Distribution validation (${mode}) failed:\n${report.errors.map((e) => `  - ${e}`).join('\n')}`
    );
    assert.ok(report.checkedNodes >= 50);
    assert.ok(report.checkedSegments >= 50);
  }
});

test('getConductorAttachmentPoints returns 3 MV insulator pins and 4 LV/service-drop pins offset from pole center', () => {
  const graph = buildDistributionNetwork('radial');
  const mvPole = graph.nodes.find((n) => n.id === 'mv_p06')!;
  const lvPole = graph.nodes.find((n) => n.id === 'lv_hc_01')!;
  const svcNode = graph.nodes.find((n) => n.id === 'svc_health_centre')!;

  const mvPins = getConductorAttachmentPoints(mvPole, 'mv_3phase', 'from', DEFAULT_DISTRIBUTION_DESIGN_CONFIG);
  assert.equal(mvPins.length, 3);
  // MV phases must be offset along crossarm rather than collapsed to pole centerline
  assert.ok(Math.hypot(mvPins[0][0] - mvPins[2][0], mvPins[0][2] - mvPins[2][2]) > 1.4);

  const sharedLvPins = getConductorAttachmentPoints(mvPole, 'lv_3phase_neutral', 'from', DEFAULT_DISTRIBUTION_DESIGN_CONFIG);
  assert.equal(sharedLvPins.length, 4);
  assert.ok(sharedLvPins[0][1] > sharedLvPins[3][1]);

  const lvPins = getConductorAttachmentPoints(lvPole, 'lv_3phase_neutral', 'from', DEFAULT_DISTRIBUTION_DESIGN_CONFIG);
  assert.equal(lvPins.length, 4);
  assert.ok(lvPins[0][1] > lvPins[3][1]);

  const svcPins = getConductorAttachmentPoints(svcNode, 'service_drop', 'to', DEFAULT_DISTRIBUTION_DESIGN_CONFIG);
  assert.equal(svcPins.length, 4);
});

test('traceDistributionSelection resolves upstream/downstream poles, spans, and assets accurately', () => {
  const graph = buildDistributionNetwork('radial');

  assert.equal(isDistributionSelectionId('mv_p06', graph), true);
  assert.equal(isDistributionSelectionId('seg_mv_07', graph), true);
  assert.equal(isDistributionSelectionId('bldg_health_centre', graph), false);

  const poleTrace = traceDistributionSelection('mv_p06', graph);
  assert.ok(poleTrace.upstreamNodeIds.has('substation_mv_bay'));
  assert.ok(poleTrace.upstreamNodeIds.has('mv_p05'));
  assert.ok(poleTrace.downstreamNodeIds.has('mv_p07'));
  assert.ok(poleTrace.downstreamNodeIds.has('tx_t2_node'));
  assert.ok(poleTrace.connectedAssetIds.has('substation_eeu'));
  assert.ok(poleTrace.connectedAssetIds.has('bldg_health_centre'));

  const spanTrace = traceDistributionSelection('seg_mv_07', graph);
  assert.ok(spanTrace.highlightedSegmentIds.has('seg_mv_07'));
  assert.ok(spanTrace.upstreamNodeIds.has('mv_p06'));
  assert.ok(spanTrace.downstreamNodeIds.has('mv_p07'));

  const svcTrace = traceDistributionSelection('seg_svc_health', graph);
  assert.ok(svcTrace.connectedAssetIds.has('bldg_health_centre'));
  assert.ok(svcTrace.upstreamNodeIds.has('lv_hc_01'));
  assert.ok(svcTrace.upstreamNodeIds.has('lv_ns_02'));

  const tx2Trace = traceDistributionSelection('tx_t2_node', graph);
  assert.ok(tx2Trace.upstreamNodeIds.has('mv_p08'));
  assert.ok(tx2Trace.downstreamNodeIds.has('lv_t2_01'));
  assert.ok(tx2Trace.connectedAssetIds.has('bldg_school'));
});

test('computeDistributionItemTelemetry produces synchronized telemetry across baseline, outage, flood, and ring modes', () => {
  const radialGraph = buildDistributionNetwork('radial');
  const ringGraph = buildDistributionNetwork('ring');

  const baseline = runMicrogridSimulation(DEFAULT_SIMULATION_PARAMS, 'A');
  const evening = baseline.steps[19];

  const mvSpanTel = computeDistributionItemTelemetry(
    'seg_mv_07',
    radialGraph,
    evening,
    DEFAULT_SIMULATION_PARAMS,
    ADAMA_ASSETS
  )!;
  assert.equal(mvSpanTel.category, 'MV 11 kV Feeder Span');
  assert.equal(mvSpanTel.topologyLabel, 'Radial');
  assert.ok(mvSpanTel.voltageKvLabel.includes('11 kV'));
  assert.ok(mvSpanTel.spanLengthM > 15 && mvSpanTel.spanLengthM <= 38);
  assert.ok(mvSpanTel.currentAmps > 0);
  assert.ok(mvSpanTel.activePowerKw > 0);
  assert.ok(mvSpanTel.reactivePowerKvar > 0);
  assert.equal(mvSpanTel.operationalStatus, 'Energized');

  const healthDropTel = computeDistributionItemTelemetry(
    'seg_svc_health',
    radialGraph,
    evening,
    DEFAULT_SIMULATION_PARAMS,
    ADAMA_ASSETS
  )!;
  assert.equal(healthDropTel.category, 'Building Service Drop');
  assert.ok(healthDropTel.voltageKvLabel.includes('0.4 kV'));
  assert.ok(healthDropTel.activePowerKw > 0);
  assert.equal(healthDropTel.operationalStatus, 'Energized');

  // Scenario C grid outage de-energizes MV radial feeder
  const scC = SCENARIOS.find((s) => s.id === 'C')!;
  const outageParams = { ...DEFAULT_SIMULATION_PARAMS, ...scC.patchParams };
  const outageSim = runMicrogridSimulation(outageParams, 'C');
  const outageMvTel = computeDistributionItemTelemetry(
    'mv_p06',
    radialGraph,
    outageSim.steps[12],
    outageParams,
    ADAMA_ASSETS
  )!;
  assert.equal(outageMvTel.operationalStatus, 'Disconnected');
  assert.equal(outageMvTel.currentAmps, 0);

  // Scenario G flood isolates Bus B3 / Water Pump service drop
  const scG = SCENARIOS.find((s) => s.id === 'G')!;
  const floodParams = { ...DEFAULT_SIMULATION_PARAMS, ...scG.patchParams };
  const floodSim = runMicrogridSimulation(floodParams, 'G');
  const floodDropTel = computeDistributionItemTelemetry(
    'seg_svc_water',
    radialGraph,
    floodSim.steps[12],
    floodParams,
    ADAMA_ASSETS
  )!;
  assert.equal(floodDropTel.operationalStatus, 'Flood Isolated');
  assert.equal(floodDropTel.activePowerKw, 0);

  // Ring Backup topology reduces loading share on MV feeder spans
  const ringParams = { ...DEFAULT_SIMULATION_PARAMS, distributionTopology: 'ring' as const };
  const ringSim = runMicrogridSimulation(ringParams, 'A');
  const ringMvTel = computeDistributionItemTelemetry(
    'seg_mv_07',
    ringGraph,
    ringSim.steps[19],
    ringParams,
    ADAMA_ASSETS
  )!;
  assert.equal(ringMvTel.topologyLabel, 'Ring Backup');
  assert.ok(ringMvTel.activePowerKw <= mvSpanTel.activePowerKw);
});

test('runMicrogridSimulation reflects ring backup topology with improved bus voltage and lower distribution losses', () => {
  const radialSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, distributionTopology: 'radial' },
    'A'
  );
  const ringSim = runMicrogridSimulation(
    { ...DEFAULT_SIMULATION_PARAMS, distributionTopology: 'ring' },
    'A'
  );

  const radialEvening = radialSim.steps[19];
  const ringEvening = ringSim.steps[19];
  assert.ok(
    ringEvening.distributionLossesKw < radialEvening.distributionLossesKw,
    `Expected ring losses (${ringEvening.distributionLossesKw}) < radial losses (${radialEvening.distributionLossesKw})`
  );
  assert.ok(
    ringEvening.busVoltagesPu.B3_RESIDENTIAL >= radialEvening.busVoltagesPu.B3_RESIDENTIAL,
    `Expected ring Bus B3 voltage (${ringEvening.busVoltagesPu.B3_RESIDENTIAL}) >= radial (${radialEvening.busVoltagesPu.B3_RESIDENTIAL})`
  );
});
