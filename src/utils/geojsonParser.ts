import { ImportedGeoFeature, SpatialLayerClass } from '../types/microgrid';

interface RawGeoJsonFeature {
  type?: string;
  id?: string | number;
  properties?: Record<string, unknown>;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface RawGeoJsonCollection {
  type?: string;
  features?: RawGeoJsonFeature[];
}

function collectLonLatPairs(coords: unknown, acc: [number, number][]): void {
  if (!Array.isArray(coords)) return;
  if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    acc.push([coords[0], coords[1]]);
    return;
  }
  for (const child of coords) {
    collectLonLatPairs(child, acc);
  }
}

function extractRing(geometry: { type?: string; coordinates?: unknown }): [number, number][] {
  const { type, coordinates } = geometry;
  if (!coordinates) return [];

  if (type === 'Polygon' && Array.isArray(coordinates) && Array.isArray(coordinates[0])) {
    return (coordinates[0] as number[][]).map((pt) => [pt[0], pt[1]]);
  }
  if (
    type === 'MultiPolygon' &&
    Array.isArray(coordinates) &&
    Array.isArray(coordinates[0]) &&
    Array.isArray((coordinates[0] as unknown[])[0])
  ) {
    return ((coordinates[0] as unknown[])[0] as number[][]).map((pt) => [pt[0], pt[1]]);
  }
  if (type === 'LineString' && Array.isArray(coordinates)) {
    return (coordinates as number[][]).map((pt) => [pt[0], pt[1]]);
  }
  if (type === 'Point' && Array.isArray(coordinates) && coordinates.length >= 2) {
    const lon = Number(coordinates[0]);
    const lat = Number(coordinates[1]);
    const d = 0.00003;
    return [
      [lon - d, lat - d],
      [lon + d, lat - d],
      [lon + d, lat + d],
      [lon - d, lat + d],
    ];
  }
  return [];
}

/**
 * Projects WGS84 GeoJSON geometries into local metric coordinates (meters around centroid),
 * clamping within the 160m x 140m digital twin viewport while marking every imported item
 * strictly as 'Actual geographic data'.
 */
export function parseGeoJsonToTwinFeatures(
  rawInput: unknown,
  layerClass: SpatialLayerClass = 'Actual geographic data'
): { features: ImportedGeoFeature[]; error: string | null; centroid: [number, number] | null } {
  const collection = rawInput as RawGeoJsonCollection;
  if (!collection || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    return {
      features: [],
      error: 'Invalid GeoJSON: Expected a FeatureCollection with a features array.',
      centroid: null,
    };
  }

  const allPts: [number, number][] = [];
  for (const feat of collection.features) {
    if (feat.geometry?.coordinates) {
      collectLonLatPairs(feat.geometry.coordinates, allPts);
    }
  }

  if (allPts.length === 0) {
    return {
      features: [],
      error: 'GeoJSON FeatureCollection contains no valid coordinate geometries.',
      centroid: null,
    };
  }

  // If coordinates look like lon/lat (abs <= 180), project using equirectangular scale at Adama (~8.54°N)
  const isGeographic = Math.abs(allPts[0][0]) <= 180 && Math.abs(allPts[0][1]) <= 90;
  const meanLon = allPts.reduce((s, p) => s + p[0], 0) / allPts.length;
  const meanLat = allPts.reduce((s, p) => s + p[1], 0) / allPts.length;

  const metersPerDegLat = 110574;
  const metersPerDegLon = 111320 * Math.cos((meanLat * Math.PI) / 180);

  const projectPoint = (lon: number, lat: number): [number, number] => {
    if (!isGeographic) {
      // Already local/projected meters — center around mean
      return [lon - meanLon, -(lat - meanLat)];
    }
    const x = (lon - meanLon) * metersPerDegLon;
    const z = -(lat - meanLat) * metersPerDegLat;
    return [x, z];
  };

  // Compute span to fit comfortably if user imports a slightly wider neighborhood
  const projectedSamples = allPts.map(([lon, lat]) => projectPoint(lon, lat));
  const maxSpan = Math.max(
    ...projectedSamples.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z))),
    1
  );
  const scaleFactor = maxSpan > 65 ? 60 / maxSpan : 1;

  const features: ImportedGeoFeature[] = [];
  collection.features.forEach((feat, idx) => {
    if (!feat.geometry) return;
    const ring = extractRing(feat.geometry);
    if (ring.length < 2) return;

    const props = (feat.properties ?? {}) as Record<string, string | number | boolean>;
    const rawType = String(props.featureType || props.building || props.highway || feat.geometry.type || '').toLowerCase();

    let featureType: ImportedGeoFeature['featureType'] = 'building';
    if (rawType.includes('road') || rawType.includes('highway') || feat.geometry.type === 'LineString') {
      featureType = 'road';
    } else if (rawType.includes('boundary') || rawType.includes('zone')) {
      featureType = 'boundary';
    } else if (rawType.includes('substation') || rawType.includes('solar') || rawType.includes('infra')) {
      featureType = 'infrastructure';
    }

    const polygonCoords: [number, number][] = ring.map(([lon, lat]) => {
      const [px, pz] = projectPoint(lon, lat);
      return [Math.round(px * scaleFactor * 100) / 100, Math.round(pz * scaleFactor * 100) / 100];
    });

    const heightVal = Number(props.heightM ?? props.height ?? (featureType === 'building' ? 4.2 : 0.15));

    features.push({
      id: String(feat.id ?? `gis_feat_${idx + 1}`),
      name: String(props.name ?? `GIS Feature #${idx + 1}`),
      featureType,
      layerClass,
      polygonCoords,
      heightM: Number.isFinite(heightVal) && heightVal > 0 ? heightVal : 4.0,
      properties: props,
    });
  });

  return {
    features,
    error: null,
    centroid: [Math.round(meanLon * 100000) / 100000, Math.round(meanLat * 100000) / 100000],
  };
}
