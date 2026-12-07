import { MicrogridAsset } from '../types/microgrid';
import { buildDistributionNetwork } from './distributionNetwork';

export interface SiteDimensions {
  activeWidthM: number;
  activeDepthM: number;
  terrainSpanM: number;
  hvCorridorCenterX: number;
  hvRowHalfWidthM: number;
  drainageChannelX: number;
}

export const SITE_DIMENSIONS: SiteDimensions = {
  activeWidthM: 400,
  activeDepthM: 340,
  terrainSpanM: 960,
  hvCorridorCenterX: -112,
  hvRowHalfWidthM: 21,
  drainageChannelX: 106,
};

export interface RoadSegmentSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  length: number;
  surface: 'asphalt' | 'cobblestone' | 'laterite' | 'drainage';
  hasSidewalks: boolean;
}

export const SITE_ROADS: RoadSegmentSpec[] = [
  {
    id: 'road_main_ew',
    name: 'Main East-West Arterial Avenue',
    x: 0,
    z: 0,
    width: 396,
    length: 10,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_main_ns',
    name: 'Main North-South Collector Boulevard',
    x: 0,
    z: -3.5,
    width: 9,
    length: 309,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_north_st',
    name: 'North Community Street',
    x: 15,
    z: -48,
    width: 174,
    length: 7,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_south_st',
    name: 'South Community Street',
    x: 15,
    z: 48,
    width: 174,
    length: 7,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_west_access',
    name: 'West Substation & Generation Access Road',
    x: -70,
    z: 0,
    width: 7,
    length: 190,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_east_st',
    name: 'East Community Street',
    x: 62,
    z: 0,
    width: 7,
    length: 196,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'channel_east_drain',
    name: 'Eastern Stormwater Drainage Channel',
    x: 106,
    z: 0,
    width: 7,
    length: 230,
    surface: 'drainage',
    hasSidewalks: false,
  },
  // Connected Urban Arterial Ring & District Collector Streets
  {
    id: 'road_urban_north_ring',
    name: 'North Urban Apartment & Civic Ring Road',
    x: 18,
    z: -112,
    width: 344,
    length: 8,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_urban_south_ring',
    name: 'South Urban Estate & Gateway Boulevard',
    x: 18,
    z: 104,
    width: 344,
    length: 8,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_urban_west_collector',
    name: 'West Urban Commercial Collector',
    x: -146,
    z: -3.5,
    width: 8,
    length: 309,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_urban_east_collector',
    name: 'East Urban Kebele Collector Avenue',
    x: 124,
    z: -3.5,
    width: 8,
    length: 309,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_west_sub_north',
    name: 'West Residential Cobblestone Lane North',
    x: -170,
    z: -56,
    width: 42,
    length: 6,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_west_sub_south',
    name: 'West Residential Cobblestone Lane South',
    x: -170,
    z: 56,
    width: 42,
    length: 6,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_east_estate_lane',
    name: 'East Sunrise Real-Estate Access Street',
    x: 158,
    z: 54,
    width: 62,
    length: 6.5,
    surface: 'cobblestone',
    hasSidewalks: true,
  },
  {
    id: 'road_east_north_lane',
    name: 'Northeast Ordinary Kebele Access Lane',
    x: 158,
    z: -56,
    width: 62,
    length: 6,
    surface: 'laterite',
    hasSidewalks: false,
  },
  {
    id: 'road_north_apt_lane',
    name: 'North Perimeter Apartment & Civic Street',
    x: 16,
    z: -156,
    width: 592,
    length: 6.5,
    surface: 'cobblestone',
    hasSidewalks: true,
  },
  {
    id: 'road_south_estate_lane',
    name: 'South Perimeter Real-Estate Street',
    x: 0,
    z: 149,
    width: 546,
    length: 6.5,
    surface: 'cobblestone',
    hasSidewalks: true,
  },
  // Outer Adama Urban Collector & Public Infrastructure Road Extensions
  {
    id: 'road_outer_west_ew',
    name: 'West Market & Clinic Arterial Extension',
    x: -236,
    z: 0,
    width: 80,
    length: 10,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_stadium_ew',
    name: 'East Stadium & Park Boulevard',
    x: 252,
    z: 0,
    width: 112,
    length: 9,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_outer_west',
    name: 'Outer West Commercial & Church Collector',
    x: -206,
    z: 18,
    width: 7.5,
    length: 358,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_outer_west_rim',
    name: 'Far West Residential Perimeter Street',
    x: -270,
    z: -3.5,
    width: 6.5,
    length: 315,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_outer_east',
    name: 'Outer East Stadium & University Boulevard',
    x: 204,
    z: -21,
    width: 8,
    length: 438,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_outer_east_rim',
    name: 'Far East Stadium & Park Perimeter Street',
    x: 308,
    z: -2,
    width: 6.5,
    length: 314,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_outer_south',
    name: 'South Transit & Hotel Perimeter Boulevard',
    x: 0,
    z: 194,
    width: 416,
    length: 6.5,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_north_school',
    name: 'North School & Neighborhood Street',
    x: 18,
    z: -214,
    width: 216,
    length: 6.5,
    surface: 'cobblestone',
    hasSidewalks: true,
  },
  {
    id: 'road_north_conn_w',
    name: 'North School West Connector',
    x: -86,
    z: -185,
    width: 6.5,
    length: 64,
    surface: 'cobblestone',
    hasSidewalks: false,
  },
  {
    id: 'road_north_conn_e',
    name: 'North School East Connector',
    x: 124,
    z: -185,
    width: 8,
    length: 64,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_university_north',
    name: 'Adama University North Ring Road',
    x: 222,
    z: -244,
    width: 186,
    length: 6.5,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_university_west',
    name: 'Adama University West Campus Avenue',
    x: 132,
    z: -200,
    width: 6.5,
    length: 94,
    surface: 'asphalt',
    hasSidewalks: true,
  },
  {
    id: 'road_university_east',
    name: 'Adama University East Campus Avenue',
    x: 312,
    z: -200,
    width: 6.5,
    length: 94,
    surface: 'asphalt',
    hasSidewalks: true,
  },
];

export type TowerRole =
  | 'angle_tension'
  | 'suspension'
  | 'suspension_crossing'
  | 'terminal_tension';

export interface HvTowerSpec {
  id: string;
  label: string;
  role: TowerRole;
  position: [number, number, number];
  rotationY: number;
  baseWidthM: number;
  totalHeightM: number;
  crossarmHeightsM: [number, number];
  crossarmSpansM: [number, number];
  earthPeakHeightM: number;
}

/**
 * 4-Tower 132/66 kV Transmission Corridor terminating cleanly at the EEU Substation North Gantry ([-112, 0, +32]).
 * T1->T2 gentle 11° entry bend with Angle/Tension tower; T3->T4 crosses Main East-West Avenue (Z=0) at >12.5m clearance.
 */
export const HV_TOWER_SPECS: HvTowerSpec[] = [
  {
    id: 'HV-T1',
    label: 'TWR-01 ANGLE/TENSION',
    role: 'angle_tension',
    position: [-122, 0, -142],
    rotationY: -0.19,
    baseWidthM: 5.4,
    totalHeightM: 25.0,
    crossarmHeightsM: [17.0, 21.2],
    crossarmSpansM: [9.4, 7.6],
    earthPeakHeightM: 24.8,
  },
  {
    id: 'HV-T2',
    label: 'TWR-02 SUSPENSION',
    role: 'suspension',
    position: [-112, 0, -90],
    rotationY: 0,
    baseWidthM: 4.8,
    totalHeightM: 24.5,
    crossarmHeightsM: [16.8, 21.0],
    crossarmSpansM: [9.0, 7.2],
    earthPeakHeightM: 24.4,
  },
  {
    id: 'HV-T3',
    label: 'TWR-03 ROAD CROSSING',
    role: 'suspension_crossing',
    position: [-112, 0, -32],
    rotationY: 0,
    baseWidthM: 5.0,
    totalHeightM: 25.5,
    crossarmHeightsM: [17.6, 21.8],
    crossarmSpansM: [9.0, 7.2],
    earthPeakHeightM: 25.2,
  },
  {
    id: 'HV-T4',
    label: 'TWR-04 TERMINAL DEAD-END',
    role: 'terminal_tension',
    position: [-112, 0, 18],
    rotationY: 0,
    baseWidthM: 5.2,
    totalHeightM: 23.0,
    crossarmHeightsM: [14.8, 18.8],
    crossarmSpansM: [9.0, 7.2],
    earthPeakHeightM: 22.4,
  },
];

export const SUBSTATION_INCOMING_GANTRY_WORLD: [number, number, number] = [-112, 10.2, 34];

export interface PoleSpec {
  id: string;
  position: [number, number, number];
  voltageClass: 'MV' | 'LV';
  rotationY?: number;
  isAngleStay?: boolean;
  hasSwitch?: boolean;
}

export interface RoutedFeederSpan {
  id: string;
  voltageClass: 'MV' | 'LV';
  fromAssetId: string;
  toAssetId: string;
  waypoints: [number, number, number][];
  sagM: number;
}

const _defaultRadialDistributionGraph = buildDistributionNetwork('radial');

/**
 * 11 kV Medium-Voltage poles routed strictly along designated road shoulders/verges (never inside asphalt or building footprints).
 */
export const MV_POLE_SPECS: PoleSpec[] = _defaultRadialDistributionGraph.mvPoleSpecs;

/**
 * 0.4 kV Low-Voltage wooden/concrete poles placed along street verges for clean orthogonal service drops.
 */
export const LV_POLE_SPECS: PoleSpec[] = _defaultRadialDistributionGraph.lvPoleSpecs;

/**
 * Pole-following orthogonal distribution circuits generated from the single distribution network graph.
 */
export const ROUTED_FEEDER_SPANS: RoutedFeederSpan[] =
  _defaultRadialDistributionGraph.routedFeederSpans;

export const UNDERGROUND_CABLE_TRENCHES: { id: string; points: [number, number, number][]; color: string }[] = [
  {
    id: 'ug_pv_bess',
    points: [
      [-40, -1.0, 62],
      [-40, -1.0, 54],
      [-54, -1.0, 54],
      [-54, -1.0, 24],
      [-44, -1.0, 24],
    ],
    color: '#F59E0B',
  },
  {
    id: 'ug_bess_ctrl',
    points: [
      [-44, -1.0, 24],
      [-34, -1.0, 8],
      [-8, -1.0, 8],
      [-8, -1.0, -22],
      [-22, -1.0, -22],
    ],
    color: '#06B6D4',
  },
  {
    id: 'ug_sub_tx_ctrl',
    points: [
      [-104, -1.0, 44],
      [-80, -1.0, 38],
      [-74, -1.0, 8],
      [-8, -1.0, 8],
      [-22, -1.0, -22],
    ],
    color: '#3B82F6',
  },
  {
    id: 'ug_wind_ctrl',
    points: [
      [86, -1.0, -92],
      [67, -1.0, -80],
      [67, -1.0, -45],
      [-8, -1.0, -45],
      [-22, -1.0, -22],
    ],
    color: '#34D399',
  },
  {
    id: 'ug_ctrl_health',
    points: [
      [-22, -1.0, -22],
      [8, -1.0, -22],
      [26, -1.0, -24],
    ],
    color: '#10B981',
  },
];

/**
 * Generates smooth physical catenary sag points between two 3D attachment coordinates.
 * Uses symmetric parabolic catenary profile y(t) = lerp(y1, y2, t) - 4 * sag * t * (1 - t).
 */
export function generateCatenaryPoints(
  start: [number, number, number],
  end: [number, number, number],
  sagMeters: number,
  segments = 12
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = start[0] + (end[0] - start[0]) * t;
    const z = start[2] + (end[2] - start[2]) * t;
    const linearY = start[1] + (end[1] - start[1]) * t;
    const sagOffset = 4 * sagMeters * t * (1 - t);
    pts.push([x, linearY - sagOffset, z]);
  }
  return pts;
}

function distToPad(x: number, z: number, minX: number, maxX: number, minZ: number, maxZ: number): number {
  const dx = x < minX ? minX - x : x > maxX ? x - maxX : 0;
  const dz = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
  return Math.hypot(dx, dz);
}

/**
 * Terrain elevation model: flat graded urban/substation basin inside core plus level terraces
 * for surrounding Adama civic districts (Stadium, University, North Schools, West Market/Clinic,
 * South Terminal/Hotel), smoothly rising into Ethiopian Rift-Valley foothills outside city bounds.
 */
export function terrainHeightAt(x: number, z: number): number {
  const inCore = Math.abs(x) <= 198 && Math.abs(z) <= 168;
  if (inCore) {
    // Gentle east-side drainage depression along channel X in (98..114)
    return x > 98 && x < 114 && Math.abs(z) <= 122 ? -0.15 : 0;
  }

  const distCore = distToPad(x, z, -198, 198, -168, 168);
  const distEastStadium = distToPad(x, z, 198, 314, -158, 154);
  const distUniversity = distToPad(x, z, 122, 320, -252, -152);
  const distNorthSchool = distToPad(x, z, -92, 126, -222, -166);
  const distSouthTransit = distToPad(x, z, -210, 208, 164, 200);
  const distWestCivic = distToPad(x, z, -278, -198, -164, 158);

  const dist = Math.min(
    distCore,
    distEastStadium,
    distUniversity,
    distNorthSchool,
    distSouthTransit,
    distWestCivic
  );

  if (dist <= 0) {
    return 0;
  }

  const slope = Math.min(1, dist / 88);
  const ridge =
    Math.sin(x * 0.022 + 0.7) * Math.cos(z * 0.02 - 0.3) * 8.4 +
    Math.sin((x + z) * 0.014) * 5.6 +
    Math.cos(x * 0.011 - z * 0.013) * 4.2;
  const northLift = z < -170 ? Math.min(36, (-z - 170) * 0.24) : 0;
  const eastWestLift = Math.abs(x) > 215 ? Math.min(14, (Math.abs(x) - 215) * 0.11) : 0;
  return Math.max(-0.3, slope * slope * 26 + Math.max(0, ridge) * slope + (northLift + eastWestLift) * slope);
}

export interface SpatialValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface SpatialValidationReport {
  valid: boolean;
  issues: SpatialValidationIssue[];
  checkedAssets: number;
  checkedSpans: number;
}

function boxesOverlap2D(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  margin = 0
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + margin &&
    Math.abs(az - bz) < (ad + bd) / 2 + margin
  );
}

/**
 * Automated Engineering Layout & Collision Audit:
 * Verifies zero asset overlaps, zero road intrusions, strict HV ROW protection,
 * minimum conductor clearances, and valid topology linkages.
 */
export function validateSpatialLayout(
  assets: MicrogridAsset[],
  roads: RoadSegmentSpec[] = SITE_ROADS,
  hvTowers: HvTowerSpec[] = HV_TOWER_SPECS,
  mvPoles: PoleSpec[] = MV_POLE_SPECS,
  lvPoles: PoleSpec[] = LV_POLE_SPECS,
  spans: RoutedFeederSpan[] = ROUTED_FEEDER_SPANS
): SpatialValidationReport {
  const issues: SpatialValidationIssue[] = [];
  const assetIds = new Set(assets.map((a) => a.id));

  // 1. Asset-to-asset footprint + safety clearance check (skip sensors intentionally mounted beside host equipment)
  const majorAssets = assets.filter((a) => a.type !== 'sensor');
  for (let i = 0; i < majorAssets.length; i++) {
    for (let j = i + 1; j < majorAssets.length; j++) {
      const a = majorAssets[i];
      const b = majorAssets[j];
      const safetyMargin = a.type === 'hv_transmission' || b.type === 'hv_transmission' ? 4.0 : 2.5;
      if (
        boxesOverlap2D(
          a.position[0],
          a.position[2],
          a.footprint[0],
          a.footprint[2],
          b.position[0],
          b.position[2],
          b.footprint[0],
          b.footprint[2],
          safetyMargin
        )
      ) {
        issues.push({
          code: 'ASSET_OVERLAP',
          severity: 'error',
          message: `Overlap or insufficient clearance between ${a.id} and ${b.id}`,
        });
      }
    }
  }

  // 2. Asset-to-road clearance (nothing placed inside roadways or drainage channel)
  for (const a of assets) {
    for (const r of roads) {
      // hv_corridor_132 is a multi-tower corridor whose centerline spans Z=0 overhead; check individual tower footprints instead
      if (a.type === 'hv_transmission') continue;
      if (
        boxesOverlap2D(
          a.position[0],
          a.position[2],
          a.footprint[0],
          a.footprint[2],
          r.x,
          r.z,
          r.width,
          r.length,
          0.5
        )
      ) {
        issues.push({
          code: 'ASSET_IN_ROAD',
          severity: 'error',
          message: `Asset ${a.id} encroaches on ${r.id}`,
        });
      }
    }
  }

  // 3. Individual HV Towers must never sit in roads or overlap substation/buildings
  for (const twr of hvTowers) {
    for (const r of roads) {
      if (
        boxesOverlap2D(
          twr.position[0],
          twr.position[2],
          twr.baseWidthM,
          twr.baseWidthM,
          r.x,
          r.z,
          r.width,
          r.length,
          1.5
        )
      ) {
        issues.push({
          code: 'TOWER_IN_ROAD',
          severity: 'error',
          message: `HV tower ${twr.id} encroaches on ${r.id}`,
        });
      }
    }
  }

  // 4. HV Transmission Right-of-Way protection (no non-HV/non-substation building inside HV ROW)
  for (const a of assets) {
    if (a.type === 'hv_transmission' || a.type === 'substation') continue;
    const minX = a.position[0] - a.footprint[0] / 2;
    const maxX = a.position[0] + a.footprint[0] / 2;
    const rowMin = SITE_DIMENSIONS.hvCorridorCenterX - SITE_DIMENSIONS.hvRowHalfWidthM;
    const rowMax = SITE_DIMENSIONS.hvCorridorCenterX + SITE_DIMENSIONS.hvRowHalfWidthM;
    if (maxX > rowMin && minX < rowMax) {
      issues.push({
        code: 'HV_ROW_ENCROACHMENT',
        severity: 'error',
        message: `Asset ${a.id} violates the 132/66 kV transmission Right-of-Way`,
      });
    }
  }

  // 5. MV & LV Poles must stay clear of asphalt/cobblestone road beds and building footprints
  for (const pole of [...mvPoles, ...lvPoles]) {
    for (const r of roads) {
      if (boxesOverlap2D(pole.position[0], pole.position[2], 0.8, 0.8, r.x, r.z, r.width, r.length, 0)) {
        issues.push({
          code: 'POLE_IN_ROAD',
          severity: 'error',
          message: `Pole ${pole.id} placed inside roadway ${r.id}`,
        });
      }
    }
    for (const b of assets.filter((x) => x.type === 'building')) {
      if (
        boxesOverlap2D(
          pole.position[0],
          pole.position[2],
          1.0,
          1.0,
          b.position[0],
          b.position[2],
          b.footprint[0],
          b.footprint[2],
          0.4
        )
      ) {
        issues.push({
          code: 'POLE_IN_BUILDING',
          severity: 'error',
          message: `Pole ${pole.id} intersects building ${b.id}`,
        });
      }
    }
  }

  // 6. HV Conductor road crossing clearance check (lowest catenary point over Z=0 Main Road)
  for (let i = 0; i < hvTowers.length - 1; i++) {
    const tA = hvTowers[i];
    const tB = hvTowers[i + 1];
    const lowestCrossarmY = Math.min(tA.crossarmHeightsM[0], tB.crossarmHeightsM[0]) - 1.5; // minus insulator hang
    const midY = lowestCrossarmY - 2.6; // max catenary sag
    if (midY < 9.5) {
      issues.push({
        code: 'HV_CLEARANCE_LOW',
        severity: 'error',
        message: `HV span ${tA.id}->${tB.id} min clearance ${midY.toFixed(1)}m is below 9.5m`,
      });
    }
  }

  // 7. Routed feeder spans must reference valid asset endpoints and avoid cutting through non-endpoint buildings
  const buildings = assets.filter((a) => a.type === 'building');
  for (const span of spans) {
    if (!assetIds.has(span.fromAssetId) || !assetIds.has(span.toAssetId)) {
      issues.push({
        code: 'SPAN_INVALID_ENDPOINT',
        severity: 'error',
        message: `Feeder span ${span.id} has unknown asset endpoint`,
      });
    }
    if (span.waypoints.length < 2) {
      issues.push({
        code: 'SPAN_EMPTY_PATH',
        severity: 'error',
        message: `Feeder span ${span.id} has < 2 waypoints`,
      });
    }
    // Check intermediate segment midpoints do not pierce unrelated buildings
    for (let k = 0; k < span.waypoints.length - 1; k++) {
      const p1 = span.waypoints[k];
      const p2 = span.waypoints[k + 1];
      for (const frac of [0.25, 0.5, 0.75]) {
        const sx = p1[0] + (p2[0] - p1[0]) * frac;
        const sz = p1[2] + (p2[2] - p1[2]) * frac;
        for (const b of buildings) {
          if (b.id === span.fromAssetId || b.id === span.toAssetId) continue;
          if (
            boxesOverlap2D(sx, sz, 0.6, 0.6, b.position[0], b.position[2], b.footprint[0], b.footprint[2], 0)
          ) {
            issues.push({
              code: 'CONDUCTOR_THROUGH_BUILDING',
              severity: 'error',
              message: `Span ${span.id} segment ${k} passes over/through ${b.id}`,
            });
          }
        }
      }
    }
  }

  // 8. Grounding check: every asset base y === terrainHeightAt(x, z)
  for (const a of assets) {
    const expectedY = terrainHeightAt(a.position[0], a.position[2]);
    if (Math.abs(a.position[1] - expectedY) > 0.25) {
      issues.push({
        code: 'FLOATING_ASSET',
        severity: 'error',
        message: `Asset ${a.id} y=${a.position[1]} does not sit flush on terrain y=${expectedY}`,
      });
    }
  }

  return {
    valid: issues.filter((i) => i.severity === 'error').length === 0,
    issues,
    checkedAssets: assets.length,
    checkedSpans: spans.length,
  };
}
