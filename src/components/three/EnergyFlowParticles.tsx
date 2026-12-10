import React, { useEffect, useMemo, useRef } from 'react';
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
import { getVisualSpeedMultiplier } from '../../utils/playbackTiming';
import { getCachedBasicMaterial } from './proceduralMaterials';
import { UNIT_SPHERE_8_GEO } from './sharedPrimitives';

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
const _color = new THREE.Color();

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

const SPAN_POLYLINE_CACHE = new Map<string, [number, number, number][]>();

function getSpanPolyline(spanId: string): [number, number, number][] {
  const cached = SPAN_POLYLINE_CACHE.get(spanId);
  if (cached) return cached;
  const span = ROUTED_FEEDER_SPANS.find((s) => s.id === spanId);
  if (!span) return [];
  const pts: [number, number, number][] = [];
  for (let i = 0; i < span.waypoints.length - 1; i++) {
    const segPts = generateCatenaryPoints(span.waypoints[i], span.waypoints[i + 1], span.sagM, 5);
    if (i > 0) segPts.shift();
    pts.push(...segPts);
  }
  SPAN_POLYLINE_CACHE.set(spanId, pts);
  return pts;
}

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

// Toggleable SCADA & AI-EMS Communication Telemetry Overlay
export const CommunicationNetworkOverlay: React.FC<{
  assets: MicrogridAsset[];
  visible: boolean;
  floodActive: boolean;
  isPlaying: boolean;
  speedMult?: number;
  guidedActive?: boolean;
}> = React.memo(({ assets, visible, floodActive, isPlaying, speedMult = 1, guidedActive = false }) => {
  const hubPos: [number, number, number] = [-19.8, 7.65, -23.2];
  const packetMeshRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);
  const packetMat = getCachedBasicMaterial('comms_packet_mat', { color: FLOW_COLORS.comms });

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

  const updatePacketMatrices = (phase: number) => {
    if (!packetMeshRef.current || links.length === 0) return;
    for (let i = 0; i < links.length; i++) {
      const t = (phase + ((i * 0.19) % 1)) % 1;
      samplePolyline(links[i].points, t, _pos);
      _dummy.position.copy(_pos);
      _dummy.scale.setScalar(0.15);
      _dummy.updateMatrix();
      packetMeshRef.current.setMatrixAt(i, _dummy.matrix);
    }
    packetMeshRef.current.instanceMatrix.needsUpdate = true;
  };

  useEffect(() => {
    if (visible) {
      updatePacketMatrices(phaseRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, links]);

  useFrame((_, delta) => {
    if (!visible || !isPlaying || !packetMeshRef.current || links.length === 0) return;
    const dt = Math.min(delta, 0.12);
    const rate = getVisualSpeedMultiplier(speedMult, guidedActive);
    phaseRef.current = (phaseRef.current + dt * 0.45 * rate) % 1;
    updatePacketMatrices(phaseRef.current);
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
      <instancedMesh
        ref={packetMeshRef}
        args={[UNIT_SPHERE_8_GEO, packetMat, links.length]}
        frustumCulled={false}
      />
    </group>
  );
});

const MAX_POOLED_PARTICLES = 240;

export const EnergyFlowParticles: React.FC<{
  step: HourlySimulationStep;
  speedMult: number;
  guidedActive?: boolean;
  floodActive: boolean;
  isPlaying?: boolean;
  particlesPerTrack?: number;
}> = React.memo(({ step, speedMult, guidedActive = false, floodActive, isPlaying = true, particlesPerTrack = 4 }) => {
  const isPowered = (id: string): boolean => {
    const found = step.allocations.find((a) => a.assetId === id);
    return found ? found.allocatedKw > 0.2 : false;
  };

  const hvPathPts = useMemo(() => buildHvCorridorFlowPolyline(), []);

  const paths = useMemo<FlowPath[]>(() => {
    const list: FlowPath[] = [];

    if (step.gridConnected && step.flowGridToLoadsKw > 0.2) {
      list.push(
        { id: 'hv_to_substation', points: hvPathPts, color: FLOW_COLORS.gridToLoads, powerKw: step.flowGridToLoadsKw },
        { id: 'mv_sub_t1_flow', points: getSpanPolyline('mv_sub_t1'), color: FLOW_COLORS.gridToLoads, powerKw: step.flowGridToLoadsKw },
        { id: 'grid_import_ctrl', points: getSpanPolyline('lv_t1_ctrl'), color: FLOW_COLORS.gridToLoads, powerKw: step.flowGridToLoadsKw }
      );
    }
    if (step.gridConnected && step.flowGridExportKw > 0.2) {
      list.push(
        { id: 'grid_export_ctrl_t1', points: getSpanPolyline('lv_t1_ctrl'), color: FLOW_COLORS.gridExport, powerKw: step.flowGridExportKw, reverse: true },
        { id: 'grid_export_t1_sub', points: getSpanPolyline('mv_sub_t1'), color: FLOW_COLORS.gridExport, powerKw: step.flowGridExportKw, reverse: true }
      );
    }
    if (step.flowPvToBatteryKw > 0.2) {
      list.push({ id: 'pv_to_bess', points: getSpanPolyline('lv_pv_bess'), color: FLOW_COLORS.pvToBess, powerKw: step.flowPvToBatteryKw });
    }
    if (step.flowPvToLoadsKw > 0.2) {
      list.push(
        { id: 'pv_to_bess_hub', points: getSpanPolyline('lv_pv_bess'), color: FLOW_COLORS.pvToLoads, powerKw: step.flowPvToLoadsKw },
        { id: 'pv_bess_to_ctrl', points: getSpanPolyline('lv_bess_ctrl'), color: FLOW_COLORS.pvToLoads, powerKw: step.flowPvToLoadsKw }
      );
    }
    if (step.flowWindToLoadsKw > 0.2) {
      list.push({ id: 'wind_to_hub', points: getSpanPolyline('lv_wind_ctrl'), color: FLOW_COLORS.windToLoads, powerKw: step.flowWindToLoadsKw });
    }
    if (step.flowWindToBatteryKw > 0.2) {
      list.push(
        { id: 'wind_to_ctrl_chg', points: getSpanPolyline('lv_wind_ctrl'), color: FLOW_COLORS.pvToBess, powerKw: step.flowWindToBatteryKw },
        { id: 'ctrl_to_bess_chg', points: getSpanPolyline('lv_bess_ctrl'), color: FLOW_COLORS.pvToBess, powerKw: step.flowWindToBatteryKw, reverse: true }
      );
    }
    if (step.flowBatteryToLoadsKw > 0.2) {
      list.push({ id: 'bess_to_hub', points: getSpanPolyline('lv_bess_ctrl'), color: FLOW_COLORS.bessToLoads, powerKw: step.flowBatteryToLoadsKw });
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

    if (isPowered('bldg_health_centre')) {
      list.push({ id: 'hub_to_health', points: getSpanPolyline('lv_ctrl_health'), color: feederColor, powerKw: totalDownstreamKw * 0.22 });
    }
    if (isPowered('bldg_emergency_shelter')) {
      list.push({ id: 'hub_to_shelter', points: getSpanPolyline('lv_ctrl_shelter'), color: feederColor, powerKw: totalDownstreamKw * 0.16 });
    }
    if (isPowered('bldg_res_north')) {
      list.push({ id: 'hub_to_res_n', points: getSpanPolyline('lv_ctrl_resN'), color: feederColor, powerKw: totalDownstreamKw * 0.14 });
    }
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
      list.push({ id: 't2_to_comm', points: getSpanPolyline('lv_t2_comm'), color: feederColor, powerKw: totalDownstreamKw * 0.14 });
    }
    if (isPowered('bldg_res_south')) {
      list.push({ id: 't2_to_res_s', points: getSpanPolyline('lv_t2_resS'), color: feederColor, powerKw: totalDownstreamKw * 0.14 });
    }
    if (isPowered('bldg_school')) {
      list.push({ id: 't2_to_school', points: getSpanPolyline('lv_t2_school'), color: feederColor, powerKw: totalDownstreamKw * 0.14 });
    }
    if (!floodActive && isPowered('bldg_marketplace')) {
      list.push({ id: 't2_to_market', points: getSpanPolyline('lv_t2_mkt'), color: feederColor, powerKw: totalDownstreamKw * 0.16 });
    }
    if (!floodActive && (isPowered('bldg_water_pump') || isPowered('bldg_res_east'))) {
      list.push({ id: 'mv_to_t3', points: getSpanPolyline('mv_t2_t3'), color: feederColor, powerKw: totalDownstreamKw * 0.24 });
    }
    if (!floodActive && isPowered('bldg_water_pump')) {
      list.push({ id: 't3_to_water', points: getSpanPolyline('lv_t3_water'), color: feederColor, powerKw: totalDownstreamKw * 0.18 });
    }
    if (!floodActive && isPowered('bldg_res_east')) {
      list.push({ id: 't3_to_res_e', points: getSpanPolyline('lv_t3_resE'), color: feederColor, powerKw: totalDownstreamKw * 0.14 });
    }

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

    return list.filter((p) => p.powerKw > 0.2 && p.points.length >= 2);
  }, [step, floodActive, hvPathPts]);

  // Single pooled InstancedMesh across all energy flow tracks (1 draw call instead of 15-35!)
  const pooledMeshRef = useRef<THREE.InstancedMesh>(null);
  const phasesRef = useRef<Float32Array>(new Float32Array(64));
  const pooledMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);

  useEffect(() => {
    return () => {
      pooledMat.dispose();
    };
  }, [pooledMat]);

  const countPerTrack = Math.max(1, Math.min(6, particlesPerTrack));

  const updatePooledParticles = (dt: number, advance: boolean) => {
    const mesh = pooledMeshRef.current;
    if (!mesh) return;
    let instanceIdx = 0;

    const visualRate = getVisualSpeedMultiplier(speedMult, guidedActive);
    for (let pIdx = 0; pIdx < paths.length && instanceIdx < MAX_POOLED_PARTICLES; pIdx++) {
      const path = paths[pIdx];
      if (advance) {
        const kwSpeed = 0.16 + Math.min(0.85, path.powerKw / 190) * 0.45;
        phasesRef.current[pIdx] =
          (phasesRef.current[pIdx] + dt * kwSpeed * visualRate) % 1;
      }
      const scale = (0.24 + Math.min(0.2, path.powerKw / 480)) * 0.72;
      _color.set(path.color);

      for (let i = 0; i < countPerTrack && instanceIdx < MAX_POOLED_PARTICLES; i++) {
        let t = (phasesRef.current[pIdx] + i / countPerTrack) % 1;
        if (path.reverse) t = 1 - t;
        samplePolyline(path.points, t, _pos);
        _dummy.position.copy(_pos);
        _dummy.scale.setScalar(scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(instanceIdx, _dummy.matrix);
        mesh.setColorAt(instanceIdx, _color);
        instanceIdx++;
      }
    }

    mesh.count = instanceIdx;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  useEffect(() => {
    updatePooledParticles(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paths, countPerTrack]);

  useFrame((_, delta) => {
    if (!isPlaying || paths.length === 0) return;
    updatePooledParticles(Math.min(delta, 0.12), true);
  });

  if (paths.length === 0) return null;

  return (
    <instancedMesh
      ref={pooledMeshRef}
      args={[UNIT_SPHERE_8_GEO, pooledMat, MAX_POOLED_PARTICLES]}
      frustumCulled={false}
    />
  );
});
