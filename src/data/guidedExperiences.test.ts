import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAMA_ASSETS, DEFAULT_SIMULATION_PARAMS } from './adamaDefaults';
import { CINEMATIC_OVERVIEW_STEPS, GUIDED_SIMULATION_STEPS } from './guidedExperiences';
import { evaluateInstantStepAtSecond } from '../engine/astronomyAndWeather';
import { runMicrogridSimulation } from '../engine/microgridEngine';
import { PCC_INTERTIE_SPEC } from '../engine/urbanCityLayout';

const VALID_IDS = new Set([
  ...ADAMA_ASSETS.map((a) => a.id),
  PCC_INTERTIE_SPEC.id,
]);

test('guided simulation has 8 sequential steps with valid assets and finite simulation physics', () => {
  assert.equal(GUIDED_SIMULATION_STEPS.length, 8);
  assert.equal(CINEMATIC_OVERVIEW_STEPS.length, 8);

  for (const list of [GUIDED_SIMULATION_STEPS, CINEMATIC_OVERVIEW_STEPS]) {
    list.forEach((stepMeta, idx) => {
      assert.equal(stepMeta.stepNumber, idx + 1);
      assert.ok(stepMeta.durationSec >= 10);
      assert.ok(stepMeta.minReadSec >= 8);
      assert.ok(stepMeta.whatYouAreSeeing.trim().length > 20);
      assert.ok(stepMeta.howItWorks.trim().length > 20);
      assert.ok(stepMeta.whyItMatters.trim().length > 15);
      assert.ok(stepMeta.whatHappensNext.trim().length > 15);
      assert.ok(stepMeta.keyTerms.length >= 1);
      const narrationWords = stepMeta.narrationText.trim().split(/\s+/).length;
      assert.ok(narrationWords >= 22 && narrationWords <= 60, `Step ${stepMeta.id} narration words=${narrationWords}`);
      assert.ok(VALID_IDS.has(stepMeta.selectedAssetId), `Unknown asset ${stepMeta.selectedAssetId}`);
      for (const hid of stepMeta.highlightedAssetIds) {
        assert.ok(VALID_IDS.has(hid), `Unknown highlighted asset ${hid}`);
      }

      const simParams = {
        ...DEFAULT_SIMULATION_PARAMS,
        ...stepMeta.simParamsPatch,
      };
      const result = runMicrogridSimulation(simParams, stepMeta.scenarioId, ADAMA_ASSETS);
      const midSec = (stepMeta.simStartSeconds + stepMeta.simEndSeconds) / 2;
      const evaluated = evaluateInstantStepAtSecond(
        result.steps,
        midSec,
        simParams,
        simParams.simulationDate ?? '2026-06-21',
        null
      );

      assert.ok(Number.isFinite(evaluated.step.pvGenerationKw));
      assert.ok(Number.isFinite(evaluated.step.batterySocPct));
    });
  }
});

test('guided steps produce expected physical behaviors (solar gen, BESS charge, outage islanding, prioritization, restoration)', () => {
  // Step 2: Solar generation at midday
  const s2 = GUIDED_SIMULATION_STEPS[1];
  const p2 = { ...DEFAULT_SIMULATION_PARAMS, ...s2.simParamsPatch };
  const r2 = runMicrogridSimulation(p2, s2.scenarioId, ADAMA_ASSETS);
  const e2 = evaluateInstantStepAtSecond(r2.steps, s2.simStartSeconds, p2, '2026-06-21', null);
  assert.ok(e2.step.pvGenerationKw > 150, `Expected high midday PV, got ${e2.step.pvGenerationKw}`);

  // Step 3: Battery charging from solar surplus
  const s3 = GUIDED_SIMULATION_STEPS[2];
  const p3 = { ...DEFAULT_SIMULATION_PARAMS, ...s3.simParamsPatch };
  const r3 = runMicrogridSimulation(p3, s3.scenarioId, ADAMA_ASSETS);
  const e3 = evaluateInstantStepAtSecond(r3.steps, (s3.simStartSeconds + s3.simEndSeconds) / 2, p3, '2026-06-21', null);
  assert.ok(e3.step.batteryPowerKw > 0, `Expected BESS charging (>0), got ${e3.step.batteryPowerKw}`);

  // Step 5: Complete grid outage -> Islanded
  const s5 = GUIDED_SIMULATION_STEPS[4];
  const p5 = { ...DEFAULT_SIMULATION_PARAMS, ...s5.simParamsPatch };
  const r5 = runMicrogridSimulation(p5, s5.scenarioId, ADAMA_ASSETS);
  const e5 = evaluateInstantStepAtSecond(r5.steps, s5.simStartSeconds, p5, '2026-06-21', null);
  assert.equal(e5.step.gridConnected, false);
  assert.equal(e5.step.networkStatus, 'Islanded');

  // Step 6: Intelligent prioritization protects P1 critical loads
  const s6 = GUIDED_SIMULATION_STEPS[5];
  const p6 = { ...DEFAULT_SIMULATION_PARAMS, ...s6.simParamsPatch };
  const r6 = runMicrogridSimulation(p6, s6.scenarioId, ADAMA_ASSETS);
  const e6 = evaluateInstantStepAtSecond(r6.steps, s6.simStartSeconds, p6, '2026-06-21', null);
  assert.equal(e6.step.gridConnected, false);
  assert.ok(e6.step.p1ServedKw / Math.max(1, e6.step.p1DemandKw) >= 0.95);

  // Step 8: Grid restoration recovers after 07:00 EAT
  const s8 = GUIDED_SIMULATION_STEPS[7];
  const p8 = { ...DEFAULT_SIMULATION_PARAMS, ...s8.simParamsPatch };
  const r8 = runMicrogridSimulation(p8, s8.scenarioId, ADAMA_ASSETS);
  const e8Before = evaluateInstantStepAtSecond(r8.steps, 6 * 3600 + 45 * 60, p8, '2026-06-21', null);
  const e8After = evaluateInstantStepAtSecond(r8.steps, 7 * 3600 + 30 * 60, p8, '2026-06-21', null);
  assert.equal(e8Before.step.gridConnected, false);
  assert.equal(e8After.step.gridConnected, true);
  assert.equal(e8After.step.networkStatus, 'Nominal');
});
