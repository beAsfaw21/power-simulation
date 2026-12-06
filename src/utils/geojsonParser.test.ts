import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_ADAMA_GEOJSON } from '../data/adamaDefaults';
import { parseGeoJsonToTwinFeatures } from './geojsonParser';

test('parseGeoJsonToTwinFeatures projects WGS84 sample GeoJSON into local metric coordinates', () => {
  const result = parseGeoJsonToTwinFeatures(SAMPLE_ADAMA_GEOJSON, 'Actual geographic data');
  assert.equal(result.error, null);
  assert.ok(result.centroid !== null);
  assert.equal(result.features.length, 4);
  for (const feat of result.features) {
    assert.equal(feat.layerClass, 'Actual geographic data');
    assert.ok(feat.polygonCoords.length >= 2);
  }
});

test('parseGeoJsonToTwinFeatures rejects invalid GeoJSON cleanly', () => {
  const result = parseGeoJsonToTwinFeatures({ type: 'Invalid' });
  assert.ok(result.error !== null);
  assert.equal(result.features.length, 0);
});
