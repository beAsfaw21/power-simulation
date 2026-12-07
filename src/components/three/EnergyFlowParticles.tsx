import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { HourlySimulationStep, MicrogridAsset } from '../../types/microgrid';
import { DISTRIBUTED_ROOFTOP_PV_SITES } from '../../engine/distributedRooftopPv';
import {
  HV_TOWER_SPECS,
  ROUTED_FEEDER_SPANS,
  SUBSTATION_INCOMING_GANTRY_WORLD,
  generateCatenaryPoints,
} from '../../engine/spatialLayout';

export const FLOW_COLORS = {
  pvToLoads: '#F59E0B',      // Solar Amber
  windToLoads: '#34D399',    // Wind Emerald-Mint
  pvToBess: '#10B981',       // Charge Emerald
  bessToLoads: '#06B6D4',    // BESS Discharge Cyan
  gridToLoads: '#3B82F6',    // Grid Import Blue
  gridExport: '#A855F7',     // Grid Export Violet
  curtailed: '#FB923C',      // Curtailed Orange
  unserved: '#EF4444',       // Unserved / Outage Red
  comms: '#C084FC',          // SCADA Comms Telemetry Link
};

interface FlowPath {
  id: string;
  points: [number, number, number][];
  color: string;
  powerKw: number;
  reverse?: boolean;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function samplePolyline(points: [number, number, number][], t: number, out: THREE.Vector3): void {
  const segCount = points.length - 1;
  if (segCount <= 0) return;
  const scaled = Math.max(0, Math.min(0.9999, t)) * segCount;
  const idx = Math.floor(scaled);
  const localT = scaled - idx;
  _vecA.set(...points[idx]);
  _vecB.set(...points[idx + 1]);
  out.lerpVectors(_vecA, _vecB, localT);
}

// Build smooth catenary polyline directly from a validated RoutedFeederSpan
function getSpanPolyline(spanId: string): [number, number, number][] {
  const span = ROUTED_FEEDER_SPANS.find((s) => s.id === spanId);
  if (!span) return [];
  const pts: [number, number, number][] = [];
  for (let i = 0; i < span.waypoints.length - 1; i++) {
    const segPts = generateCatenaryPoints(span.waypoints[i], span.waypoints[i + 1], span.sagM, 5);
    if (i > 0) segPts.shift();
    pts.push(...segPts);
  }
  return pts;
}

// Build smooth catenary centerline along HV Towers -> Substation Gantry -> Outgoing East Bay
function buildHvCorridorFlowPolyline(): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const towerPhaseBPts: [number, number, number][] = [
    [-134, 22.5, -195],
    ...HV_TOWER_SPECS.map((t): [number, number, number] => [
      t.position[0],
      t.crossarmHeightsM[1] + (t.role === 'angle_tension' || t.role === 'terminal_tension' ? 0.12 : -1.5),
      t.position[2],
    ]),
    [SUBSTATION_INCOMING_GANTRY_WORLD[0], SUBSTATION_INCOMING_GANTRY_WORLD[1], SUBSTATION_INCOMING_GANTRY_WORLD[2]],
    [-112, 3.6, 48.8],
    [-101.4, 6.1, 44],
  ];
  for (let i = 0; i < towerPhaseBPts.length - 1; i++) {
    const sag = i < 4 ? 2.0 : i === 4 ? 0.9 : 0.1;
    const segPts = generateCatenaryPoints(towerPhaseBPts[i], towerPhaseBPts[i + 1], sag, 6);
    if (i > 0) segPts.shift();
    pts.push(...segPts);
  }
  return pts;
}

const AnimatedFlowTrack: React.FC<{ path: FlowPath; speedMult: number; isPlaying: boolean }> = ({
  path,
  speedMult,
  isPlaying,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const particleCount = 5;
  const phaseRef = useRef(0);

  useFrame((_, delta) => {
    if (!meshRef.current || path.powerKw <= 0.2 || path.points.length < 2) return;
    if (isPlaying) {
      const kwSpeed = 0.16 + Math.min(0.85, path.powerKw / 190) * 0.45;
      phaseRef.current = (phaseRef.current + delta * kwSpeed * Math.min(speedMult, 3)) % 1;
    }

    for (let i = 0; i < particleCount; i++) {
      let t = (phaseRef.current + i / particleCount) % 1;
      if (path.reverse) t = 1 - t;
      samplePolyline(path.points, t, _pos);
      _dummy.position.copy(_pos);
      const scale = 0.24 + Math.min(0.2, path.powerKw / 480);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (path.powerKw <= 0.2 || path.points.length < 2) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, particleCount]}
      frustumCulled={false}
    >
      <sphereGeometry args={[0.72, 8, 8]} />
      <meshBasicMaterial color={path.color} />
    </instancedMesh>
  );
};

// Toggleable SCADA & AI-EMS Communication Telemetry Overlay
export const CommunicationNetworkOverlay: React.FC<{
  assets: MicrogridAsset[];
  visible: boolean;
  floodActive: boolean;
  isPlaying: boolean;
}> = ({ assets, visible, floodActive, isPlaying }) => {
  // Rooftop dish on Central AI Control Station (control_centre at [-22, 0, -22] + local [2.2, 7.6, -1.2])
  const hubPos: [number, number, number] = [-19.8, 7.65, -23.2];
  const packetMeshRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);

  const links = useMemo(() => {
    return assets
      .filter((a) => a.id !== 'control_centre' && (a.commsConnected || a.type === 'sensor'))
      .map((a) => {
        const yOff = a.type === 'wind_turbine' ? 32.8 : a.type === 'sensor' ? 2.6 : a.footprint[1] * 0.75 + 0.8;
        const target: [number, number, number] = [a.position[0], yOff, a.position[2]];
        const mid: [number, number, number] = [
          (hubPos[0] + target[0]) / 2,
          Math.max(hubPos[1], target[1]) + 4.5,
          (hubPos[2] + target[2]) / 2,
        ];
        const faulted = floodActive && a.floodExposed;
        return {
          id: a.id,
          points: [target, mid, hubPos] as [number, number, number][],
          color: faulted ? '#F59E0B' : FLOW_COLORS.comms,
        };
      });
  }, [assets, floodActive]);

  useFrame((_, delta) => {
    if (!visible || !packetMeshRef.current || links.length === 0) return;
    if (isPlaying) {
      phaseRef.current = (phaseRef.current + Math.min(delta, 0.05) * 0.45) % 1;
    }
    for (let i = 0; i < links.length; i++) {
      const t = (phaseRef.current + (i * 0.19) % 1) % 1;
      samplePolyline(links[i].points, t, _pos);
      _dummy.position.copy(_pos);
      _dummy.scale.setScalar(0.2);
      _dummy.updateMatrix();
      packetMeshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    packetMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible || links.length === 0) return null;

  return (
    <group>
      {links.map((lk) => (
        <Line
          key={`comms_${lk.id}`}
          points={lk.points}
          color={lk.color}
          lineWidth={1.1}
          dashed
          dashSize={1.4}
          gapSize={1.0}
          transparent
          opacity={0.28}
        />
      ))}
      <instancedMesh ref={packetMeshRef} args={[undefined, undefined, links.length]} frustumCulled={false}>
        <sphereGeometry args={[0.75, 6, 6]} />
        <meshBasicMaterial color={FLOW_COLORS.comms} />
      </instancedMesh>
    </group>
  );
};

export const EnergyFlowParticles: React.FC<{
  step: HourlySimulationStep;
  speedMult: number;
  floodActive: boolean;
  isPlaying?: boolean;
}> = ({ step, speedMult, floodActive, isPlaying = true }) => {
  const isPowered = (id: string): boolean => {
    const found = step.allocations.find((a) => a.assetId === id);
    return found ? found.allocatedKw > 0.2 : false;
  };

  const hvPathPts = useMemo(() => buildHvCorridorFlowPolyline(), []);

  const paths = useMemo<FlowPath[]>(() => {
    const list: FlowPath[] = [];

    // 1. HV Transmission Corridor -> EEU Substation -> Main 500 kVA Tx -> Control Bus
    if (step.gridConnected && step.flowGridToLoadsKw > 0.2) {
      list.push({
        id: 'hv_to_substation',
        points: hvPathPts,
        color: FLOW_COLORS.gridToLoads,
        powerKw: step.flowGridToLoadsKw,
      });
      list.push({
        id: 'mv_sub_t1_flow',
        points: getSpanPolyline('mv_sub_t1'),
        color: FLOW_COLORS.gridToLoads,
        powerKw: step.flowGridToLoadsKw,
      });
      list.push({
        id: 'grid_import_ctrl',
        points: getSpanPolyline('lv_t1_ctrl'),
        color: FLOW_COLORS.gridToLoads,
        powerKw: step.flowGridToLoadsKw,
      });
    }
    if (step.gridConnected && step.flowGridExportKw > 0.2) {
      list.push({
        id: 'grid_export_ctrl_t1',
        points: getSpanPolyline('lv_t1_ctrl'),
        color: FLOW_COLORS.gridExport,
        powerKw: step.flowGridExportKw,
        reverse: true,
      });
      list.push({
        id: 'grid_export_t1_sub',
        points: getSpanPolyline('mv_sub_t1'),
        color: FLOW_COLORS.gridExport,
        powerKw: step.flowGridExportKw,
        reverse: true,
      });
    }

    // 2. Solar PV -> BESS & Control AC Bus
    if (step.flowPvToBatteryKw > 0.2) {
      list.push({
        id: 'pv_to_bess',
        points: getSpanPolyline('lv_pv_bess'),
        color: FLOW_COLORS.pvToBess,
        powerKw: step.flowPvToBatteryKw,
      });
    }

    if (step.flowPvToLoadsKw > 0.2) {
      list.push({
        id: 'pv_to_bess_hub',
        points: getSpanPolyline('lv_pv_bess'),
        color: FLOW_COLORS.pvToLoads,
        powerKw: step.flowPvToLoadsKw,
      });
      list.push({
        id: 'pv_bess_to_ctrl',
        points: getSpanPolyline('lv_bess_ctrl'),
        color: FLOW_COLORS.pvToLoads,
        powerKw: step.flowPvToLoadsKw,
      });
    }

    // 3. Wind Turbine -> Control AC Bus
    if (step.flowWindToLoadsKw > 0.2) {
      list.push({
        id: 'wind_to_hub',
        points: getSpanPolyline('lv_wind_ctrl'),
        color: FLOW_COLORS.windToLoads,
        powerKw: step.flowWindToLoadsKw,
      });
    }
    if (step.flowWindToBatteryKw > 0.2) {
      list.push({
        id: 'wind_to_ctrl_chg',
        points: getSpanPolyline('lv_wind_ctrl'),
        color: FLOW_COLORS.pvToBess,
        powerKw: step.flowWindToBatteryKw,
      });
      list.push({
        id: 'ctrl_to_bess_chg',
        points: getSpanPolyline('lv_bess_ctrl'),
        color: FLOW_COLORS.pvToBess,
        powerKw: step.flowWindToBatteryKw,
        reverse: true,
      });
    }

    // 4. BESS -> Control AC Bus
    if (step.flowBatteryToLoadsKw > 0.2) {
      list.push({
        id: 'bess_to_hub',
        points: getSpanPolyline('lv_bess_ctrl'),
        color: FLOW_COLORS.bessToLoads,
        powerKw: step.flowBatteryToLoadsKw,
      });
    }

    const totalRenewToLoads = step.flowPvToLoadsKw + step.flowWindToLoadsKw;
    const feederColor =
      totalRenewToLoads >= step.flowBatteryToLoadsKw && totalRenewToLoads >= step.flowGridToLoadsKw
        ? step.flowWindToLoadsKw > step.flowPvToLoadsKw
          ? FLOW_COLORS.windToLoads
          : FLOW_COLORS.pvToLoads
        : step.flowBatteryToLoadsKw >= step.flowGridToLoadsKw
        ? FLOW_COLORS.bessToLoads
        : FLOW_COLORS.gridToLoads;

    const totalDownstreamKw = step.totalServedKw;

    // 5. Control Bus -> Health Centre, Shelter, North Homes
    if (isPowered('bldg_health_centre')) {
      list.push({
        id: 'hub_to_health',
        points: getSpanPolyline('lv_ctrl_health'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.22,
      });
    }
    if (isPowered('bldg_emergency_shelter')) {
      list.push({
        id: 'hub_to_shelter',
        points: getSpanPolyline('lv_ctrl_shelter'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.16,
      });
    }
    if (isPowered('bldg_res_north')) {
      list.push({
        id: 'hub_to_res_n',
        points: getSpanPolyline('lv_ctrl_resN'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.14,
      });
    }

    // 6. Pole Transformer T2 (160 kVA) -> Community, South Homes, School, Market
    if (
      isPowered('bldg_community_centre') ||
      isPowered('bldg_res_south') ||
      isPowered('bldg_school') ||
      (!floodActive && isPowered('bldg_marketplace'))
    ) {
      list.push({
        id: 'hub_to_t2',
        points: step.gridConnected ? getSpanPolyline('mv_sub_t2') : getSpanPolyline('lv_ctrl_t2'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.34,
      });
    }
    if (isPowered('bldg_community_centre')) {
      list.push({
        id: 't2_to_comm',
        points: getSpanPolyline('lv_t2_comm'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.14,
      });
    }
    if (isPowered('bldg_res_south')) {
      list.push({
        id: 't2_to_res_s',
        points: getSpanPolyline('lv_t2_resS'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.14,
      });
    }
    if (isPowered('bldg_school')) {
      list.push({
        id: 't2_to_school',
        points: getSpanPolyline('lv_t2_school'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.14,
      });
    }
    if (!floodActive && isPowered('bldg_marketplace')) {
      list.push({
        id: 't2_to_market',
        points: getSpanPolyline('lv_t2_mkt'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.16,
      });
    }

    // 7. Pole Transformer T3 (100 kVA) -> Water Pump & East Residential (Disabled when flood-isolated)
    if (!floodActive && (isPowered('bldg_water_pump') || isPowered('bldg_res_east'))) {
      list.push({
        id: 'mv_to_t3',
        points: getSpanPolyline('mv_t2_t3'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.24,
      });
    }
    if (!floodActive && isPowered('bldg_water_pump')) {
      list.push({
        id: 't3_to_water',
        points: getSpanPolyline('lv_t3_water'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.18,
      });
    }
    if (!floodActive && isPowered('bldg_res_east')) {
      list.push({
        id: 't3_to_res_e',
        points: getSpanPolyline('lv_t3_resE'),
        color: feederColor,
        powerKw: totalDownstreamKw * 0.14,
      });
    }

    // 8. Distributed Community Rooftop PV Exports to Collector / Microgrid Bus
    if (step.distributedPv && step.distributedPv.totalExportedKw > 0.2) {
      for (const siteTel of step.distributedPv.sites) {
        if (siteTel.exportedKw <= 0.2) continue;
        const spec = DISTRIBUTED_ROOFTOP_PV_SITES.find((s) => s.id === siteTel.siteId);
        if (!spec) continue;
        const midY = Math.max(spec.roofOriginWorld[1], spec.collectorTargetWorld[1]) + 3.0;
        const midPt: [number, number, number] = [
          (spec.roofOriginWorld[0] + spec.collectorTargetWorld[0]) / 2,
          midY,
          (spec.roofOriginWorld[2] + spec.collectorTargetWorld[2]) / 2,
        ];
        list.push({
          id: `rpv_export_${spec.id}`,
          points: [spec.roofOriginWorld, midPt, spec.collectorTargetWorld],
          color: siteTel.connectionScope === 'microgrid_direct' ? FLOW_COLORS.pvToLoads : '#22D3EE',
          powerKw: siteTel.exportedKw,
        });
      }
    }

    return list;
  }, [step, floodActive, hvPathPts]);

  return (
    <group>
      {paths.map((path) => (
        <AnimatedFlowTrack key={path.id} path={path} speedMult={speedMult} isPlaying={isPlaying} />
      ))}
    </group>
  );
};
