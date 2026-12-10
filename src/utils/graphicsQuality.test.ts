import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAPHICS_QUALITY_PRESETS,
  recommendGraphicsQuality,
} from './graphicsQuality.ts';

test('graphics quality presets expose progressive resource budgets', () => {
  const perf = GRAPHICS_QUALITY_PRESETS.performance;
  const bal = GRAPHICS_QUALITY_PRESETS.balanced;
  const high = GRAPHICS_QUALITY_PRESETS.high;

  assert.ok(perf.dprCap <= bal.dprCap && bal.dprCap <= high.dprCap);
  assert.ok(perf.shadowMapSize < bal.shadowMapSize && bal.shadowMapSize < high.shadowMapSize);
  assert.ok(perf.terrainSegments < bal.terrainSegments && bal.terrainSegments < high.terrainSegments);
  assert.ok(perf.maxRainCount < bal.maxRainCount && bal.maxRainCount < high.maxRainCount);
  assert.ok(perf.lodOuterDistance < bal.lodOuterDistance && bal.lodOuterDistance < high.lodOuterDistance);
});

test('recommendGraphicsQuality selects performance on constrained devices and balanced on capable desktops', () => {
  assert.equal(recommendGraphicsQuality({ isSoftwareRenderer: true }), 'performance');
  assert.equal(recommendGraphicsQuality({ isMobileViewport: true, hardwareConcurrency: 8 }), 'performance');
  assert.equal(recommendGraphicsQuality({ hardwareConcurrency: 4 }), 'performance');
  assert.equal(recommendGraphicsQuality({ deviceMemory: 4 }), 'performance');
  assert.equal(recommendGraphicsQuality({ prefersReducedMotion: true }), 'performance');
  assert.equal(
    recommendGraphicsQuality({
      isSoftwareRenderer: false,
      isMobileViewport: false,
      hardwareConcurrency: 8,
      deviceMemory: 16,
      prefersReducedMotion: false,
    }),
    'balanced',
  );
});
