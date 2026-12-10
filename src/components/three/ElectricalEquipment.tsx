import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { HourlySimulationStep, SensorKind } from '../../types/microgrid';
import { getVisualSpeedMultiplier } from '../../utils/playbackTiming';
import {
  HV_TOWER_SPECS,
  HvTowerSpec,
  SUBSTATION_INCOMING_GANTRY_WORLD,
  generateCatenaryPoints,
  terrainHeightAt,
} from '../../engine/spatialLayout';
import {
  DistributionNetworkGraph,
  DistributionNode,
  DistributionSegment,
  DistributionTraceResult,
  getConductorAttachmentPoints,
} from '../../engine/distributionNetwork';
import {
  drawScadaWallCanvas,
  getBessContainerMaterial,
  getCachedBasicMaterial,
  getCachedStandardMaterial,
  getCopperMaterial,
  getGalvanizedSteelMaterial,
  getGravelPadMaterial,
  getPorcelainInsulatorMaterial,
  getSafetySignTexture,
  getSolarPanelMaterial,
  getSpunConcretePoleMaterial,
  getStuccoMaterial,
  getTransformerNameplateTexture,
  getTransformerTankMaterial,
  getWindTowerMaterial,
  getWoodPoleMaterial,
} from './proceduralMaterials';
import {
  GeometryPart,
  UNIT_BOX_GEO,
  UNIT_RING_32_GEO,
  getSharedCylinderGeometry,
  mergeStaticParts,
} from './sharedPrimitives';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

function computeBarTransform(
  from: [number, number, number],
  to: [number, number, number]
): { position: [number, number, number]; rotation: [number, number, number]; len: number } {
  _v1.set(from[0], from[1], from[2]);
  _v2.set(to[0], to[1], to[2]);
  _mid.addVectors(_v1, _v2).multiplyScalar(0.5);
  _dir.subVectors(_v2, _v1);
  const len = _dir.length();
  if (len > 0.0001) {
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_upY, _dir);
  } else {
    _quat.identity();
  }
  _euler.setFromQuaternion(_quat);
  return {
    position: [_mid.x, _mid.y, _mid.z],
    rotation: [_euler.x, _euler.y, _euler.z],
    len,
  };
}

/**
 * Exact node-to-node structural steel bar using shared unit box geometry.
 */
const LatticeBar: React.FC<{
  from: [number, number, number];
  to: [number, number, number];
  thickness?: number;
  material: THREE.Material;
  castShadow?: boolean;
}> = ({ from, to, thickness = 0.1, material, castShadow = false }) => {
  const { pos, quat, len } = useMemo(() => {
    _v1.set(from[0], from[1], from[2]);
    _v2.set(to[0], to[1], to[2]);
    _mid.addVectors(_v1, _v2).multiplyScalar(0.5);
    _dir.subVectors(_v2, _v1);
    const length = _dir.length();
    if (length > 0.0001) {
      _dir.divideScalar(length);
      _quat.setFromUnitVectors(_upY, _dir);
    } else {
      _quat.identity();
    }
    return {
      pos: [_mid.x, _mid.y, _mid.z] as [number, number, number],
      quat: [_quat.x, _quat.y, _quat.z, _quat.w] as [number, number, number, number],
      len: length,
    };
  }, [from, to]);

  return (
    <mesh
      position={pos}
      quaternion={quat}
      scale={[thickness, len, thickness]}
      geometry={UNIT_BOX_GEO}
      material={material}
      castShadow={castShadow}
    />
  );
};

const porcelainBushingGeoCache = new Map<string, THREE.BufferGeometry>();

function getPorcelainBushingGeo(height: number, radius: number): THREE.BufferGeometry {
  const key = `${height.toFixed(3)}_${radius.toFixed(3)}`;
  const existing = porcelainBushingGeoCache.get(key);
  if (existing) return existing;
  const parts: GeometryPart[] = [
    { cylinder: [radius * 0.72, radius, height, 8], position: [0, height / 2, 0] },
    ...[0.25, 0.55, 0.8].map((frac): GeometryPart => ({
      cylinder: [radius * 1.38, radius * 1.38, height * 0.1, 8],
      position: [0, height * frac, 0],
    })),
  ];
  const merged = mergeStaticParts(parts);
  porcelainBushingGeoCache.set(key, merged);
  return merged;
}

// Shared 3-rib porcelain bushing insulator (1 merged draw call, cached globally)
const PorcelainBushing: React.FC<{
  position: [number, number, number];
  height?: number;
  radius?: number;
  rotation?: [number, number, number];
}> = ({ position, height = 0.65, radius = 0.08, rotation = [0, 0, 0] }) => {
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const geo = useMemo(() => getPorcelainBushingGeo(height, radius), [height, radius]);
  return <mesh position={position} rotation={rotation} geometry={geo} material={porcelainMat} />;
};

// Catenary 3D conductor tube geometry (no shadow casting on thin cables, cached material)
const CatenaryConductorTube: React.FC<{
  points: [number, number, number][];
  radius: number;
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  tubularSegments?: number;
  radialSegments?: number;
  metalness?: number;
  roughness?: number;
}> = ({
  points,
  radius,
  color,
  emissive = '#000000',
  emissiveIntensity = 0,
  tubularSegments,
  radialSegments = 5,
  metalness = 0.68,
  roughness = 0.34,
}) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const segs = tubularSegments ?? Math.max(10, points.length * 2);
    return new THREE.TubeGeometry(curve, segs, radius, radialSegments, false);
  }, [points, radius, tubularSegments, radialSegments]);

  const mat = useMemo(
    () =>
      getCachedStandardMaterial(
        `cond_${color}_${emissive}_${emissiveIntensity.toFixed(2)}_${metalness.toFixed(2)}_${roughness.toFixed(2)}`,
        { color, metalness, roughness, emissive, emissiveIntensity }
      ),
    [color, emissive, emissiveIntensity, metalness, roughness]
  );

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  return <mesh geometry={geo} material={mat} />;
};

// Helper: rotate local tower offset [lx, ly, lz] by tower.rotationY into world coordinates
function toTowerWorld(twr: HvTowerSpec, lx: number, ly: number, lz: number): [number, number, number] {
  const c = Math.cos(twr.rotationY);
  const s = Math.sin(twr.rotationY);
  const wx = twr.position[0] + lx * c + lz * s;
  const wz = twr.position[2] - lx * s + lz * c;
  return [wx, twr.position[1] + ly, wz];
}

// 1. 132/66 kV Regional HV Transmission Steel-Lattice Towers & Catenary Corridor (hv_corridor_132 at [-112, 0, -62])
const HV_CORRIDOR_ORIGIN: [number, number, number] = [-112, 0, -62];

function worldToHvLocal(w: [number, number, number]): [number, number, number] {
  return [
    w[0] - HV_CORRIDOR_ORIGIN[0],
    w[1] - HV_CORRIDOR_ORIGIN[1],
    w[2] - HV_CORRIDOR_ORIGIN[2],
  ];
}

const LatticeTransmissionTower: React.FC<{
  spec: HvTowerSpec;
  steelMat: THREE.Material;
  porcelainMat: THREE.Material;
  gravelMat: THREE.Material;
}> = ({ spec, steelMat, porcelainMat, gravelMat }) => {
  const localPos = worldToHvLocal(spec.position);
  // Cached globally by getSafetySignTexture — never dispose here
  const idSignTex = useMemo(
    () => getSafetySignTexture(spec.label, 'DANGER 132/66 kV'),
    [spec.label]
  );

  const halfBase = spec.baseWidthM / 2;
  const waistY = spec.crossarmHeightsM[0] * 0.68;
  const arm1Y = spec.crossarmHeightsM[0];
  const arm2Y = spec.crossarmHeightsM[1];
  const peakY = spec.earthPeakHeightM;

  const isTension = spec.role === 'angle_tension' || spec.role === 'terminal_tension';
  const span1Half = spec.crossarmSpansM[0] / 2;
  const span2Half = spec.crossarmSpansM[1] / 2;
  const phaseAOffset = spec.role === 'terminal_tension' ? -3.8 : -span1Half * 0.9;
  const phaseCOffset = spec.role === 'terminal_tension' ? 3.8 : span1Half * 0.9;

  // Merge all 4 concrete piers, ~90 steel lattice bars + insulator hardware, and ~21–42 porcelain discs into 3 static draw calls
  const { pierGeo, steelLatticeGeo, porcelainDiscsGeo } = useMemo(() => {
    const tiers: { y: number; hw: number }[] = [
      { y: 0.45, hw: halfBase },
      { y: 4.0, hw: halfBase * 0.78 },
      { y: 7.8, hw: halfBase * 0.56 },
      { y: waistY, hw: 1.02 },
      { y: arm1Y, hw: 0.88 },
      { y: arm2Y, hw: 0.72 },
    ];

    const pierParts: GeometryPart[] = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) => ({
      box: [0.92, 0.76, 0.92],
      position: [sx * halfBase, 0.38, sz * halfBase],
    }));

    const bars: { from: [number, number, number]; to: [number, number, number]; t: number }[] = [];
    const signs: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    for (let ti = 0; ti < tiers.length - 1; ti++) {
      const a = tiers[ti];
      const b = tiers[ti + 1];
      for (const [sx, sz] of signs) {
        bars.push({
          from: [sx * a.hw, a.y, sz * a.hw],
          to: [sx * b.hw, b.y, sz * b.hw],
          t: ti < 3 ? 0.16 : 0.13,
        });
      }
      for (let f = 0; f < 4; f++) {
        const [sx1, sz1] = signs[f];
        const [sx2, sz2] = signs[(f + 1) % 4];
        const a1: [number, number, number] = [sx1 * a.hw, a.y, sz1 * a.hw];
        const a2: [number, number, number] = [sx2 * a.hw, a.y, sz2 * a.hw];
        const b1: [number, number, number] = [sx1 * b.hw, b.y, sz1 * b.hw];
        const b2: [number, number, number] = [sx2 * b.hw, b.y, sz2 * b.hw];
        bars.push({ from: b1, to: b2, t: 0.095 });
        bars.push({ from: a1, to: b2, t: 0.075 });
        bars.push({ from: a2, to: b1, t: 0.075 });
      }
    }

    const addCrossarmTruss = (armY: number, shaftHw: number, tipX: number, rootHeight: number) => {
      for (const side of [-1, 1]) {
        const rx = side * shaftHw;
        const tx = side * tipX;
        const topRootF: [number, number, number] = [rx, armY + rootHeight, 0.35];
        const topRootB: [number, number, number] = [rx, armY + rootHeight, -0.35];
        const botRootF: [number, number, number] = [rx, armY, shaftHw];
        const botRootB: [number, number, number] = [rx, armY, -shaftHw];
        const tipPt: [number, number, number] = [tx, armY + 0.15, 0];

        bars.push({ from: botRootF, to: tipPt, t: 0.1 });
        bars.push({ from: botRootB, to: tipPt, t: 0.1 });
        bars.push({ from: topRootF, to: tipPt, t: 0.09 });
        bars.push({ from: topRootB, to: tipPt, t: 0.09 });

        const mx = side * (shaftHw + (tipX - shaftHw) * 0.5);
        const mTopF: [number, number, number] = [mx, armY + rootHeight * 0.55, 0.18];
        const mTopB: [number, number, number] = [mx, armY + rootHeight * 0.55, -0.18];
        const mBotF: [number, number, number] = [mx, armY + 0.08, shaftHw * 0.5];
        const mBotB: [number, number, number] = [mx, armY + 0.08, -shaftHw * 0.5];
        bars.push({ from: mTopF, to: mBotF, t: 0.065 });
        bars.push({ from: mTopB, to: mBotB, t: 0.065 });
        bars.push({ from: mBotF, to: mBotB, t: 0.065 });
        bars.push({ from: mTopF, to: mTopB, t: 0.065 });
      }
      bars.push({ from: [-shaftHw, armY + rootHeight, 0.35], to: [shaftHw, armY + rootHeight, 0.35], t: 0.09 });
      bars.push({ from: [-shaftHw, armY + rootHeight, -0.35], to: [shaftHw, armY + rootHeight, -0.35], t: 0.09 });
    };

    addCrossarmTruss(arm1Y, 0.88, span1Half, 1.35);
    addCrossarmTruss(arm2Y, 0.72, span2Half, 1.15);

    const topHw = 0.72;
    for (const side of [-1, 1]) {
      const peakPt: [number, number, number] = [side * 2.15, peakY, 0];
      bars.push({ from: [side * topHw, arm2Y, topHw], to: peakPt, t: 0.095 });
      bars.push({ from: [side * topHw, arm2Y, -topHw], to: peakPt, t: 0.095 });
      bars.push({ from: [0, arm2Y + 1.15, 0], to: peakPt, t: 0.08 });
    }
    bars.push({ from: [-2.15, peakY, 0], to: [2.15, peakY, 0], t: 0.075 });

    const steelParts: GeometryPart[] = bars.map((b) => {
      const t = computeBarTransform(b.from, b.to);
      return {
        box: [b.t, t.len, b.t],
        position: t.position,
        rotation: t.rotation,
      };
    });

    const porcelainParts: GeometryPart[] = [];
    const appendInsulatorString = (
      pos: [number, number, number],
      rotX: number,
      length = 1.55,
      discCount = 7
    ) => {
      const mat = new THREE.Matrix4().makeTranslation(pos[0], pos[1], pos[2]);
      if (rotX !== 0) {
        mat.multiply(new THREE.Matrix4().makeRotationX(rotX));
      }
      const addSteelPart = (part: GeometryPart, localPos: [number, number, number]) => {
        const p = new THREE.Vector3(...localPos).applyMatrix4(mat);
        steelParts.push({ ...part, position: [p.x, p.y, p.z], rotation: [rotX, 0, 0] });
      };
      addSteelPart({ box: [0.14, 0.18, 0.14] }, [0, -0.08, 0]);
      addSteelPart({ cylinder: [0.045, 0.045, length, 6] }, [0, -length / 2, 0]);
      addSteelPart({ box: [0.18, 0.14, 0.28] }, [0, -length - 0.05, 0]);
      for (let idx = 0; idx < discCount; idx++) {
        const y = -0.22 - (idx / Math.max(1, discCount - 1)) * (length - 0.38);
        const p = new THREE.Vector3(0, y, 0).applyMatrix4(mat);
        porcelainParts.push({
          cylinder: [0.19, 0.22, 0.085, 8],
          position: [p.x, p.y, p.z],
          rotation: [rotX, 0, 0],
        });
      }
    };

    const phaseAnchors: [number, number][] = isTension
      ? [
          [phaseAOffset, arm1Y + 0.12],
          [0, arm2Y + 0.12],
          [phaseCOffset, arm1Y + 0.12],
        ]
      : [
          [phaseAOffset, arm1Y + 0.08],
          [0, arm2Y + 0.08],
          [phaseCOffset, arm1Y + 0.08],
        ];

    for (const [px, py] of phaseAnchors) {
      if (isTension) {
        appendInsulatorString([px, py, -0.15], -Math.PI / 2, 1.55, 7);
        appendInsulatorString([px, py, 0.15], Math.PI / 2, 1.55, 7);
      } else {
        appendInsulatorString([px, py, 0], 0, 1.55, 7);
      }
    }

    return {
      pierGeo: mergeStaticParts(pierParts),
      steelLatticeGeo: mergeStaticParts(steelParts),
      porcelainDiscsGeo: mergeStaticParts(porcelainParts),
    };
  }, [arm1Y, arm2Y, halfBase, isTension, peakY, phaseAOffset, phaseCOffset, span1Half, span2Half, waistY]);

  useEffect(() => {
    return () => {
      pierGeo.dispose();
      steelLatticeGeo.dispose();
      porcelainDiscsGeo.dispose();
    };
  }, [pierGeo, steelLatticeGeo, porcelainDiscsGeo]);

  const pierMat = useMemo(() => getCachedStandardMaterial('tower_pier_conc', { color: '#71717A', roughness: 0.92 }), []);
  const signMat = useMemo(() => new THREE.MeshBasicMaterial({ map: idSignTex }), [idSignTex]);

  useEffect(() => {
    return () => {
      signMat.dispose();
    };
  }, [signMat]);

  return (
    <group position={localPos} rotation={[0, spec.rotationY, 0]}>
      {/* Gravel Maintenance Pad */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[spec.baseWidthM + 1.8, 0.14, spec.baseWidthM + 1.8]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>

      {/* Merged 4 Concrete Pier Footings, Full Steel Lattice Frame + Hardware, and Porcelain Discs */}
      <mesh geometry={pierGeo} material={pierMat} castShadow receiveShadow />
      <mesh geometry={steelLatticeGeo} material={steelMat} castShadow />
      <mesh geometry={porcelainDiscsGeo} material={porcelainMat} />

      {/* Under-arm jumper loops on tension towers */}
      {isTension &&
        [
          [phaseAOffset, arm1Y + 0.12],
          [0, arm2Y + 0.12],
          [phaseCOffset, arm1Y + 0.12],
        ].map(([px, py], idx) => (
          <Line
            key={`tens_${idx}`}
            points={[
              [px, py, -1.65],
              [px, py - 0.75, 0],
              [px, py, 1.65],
            ]}
            color="#94A3B8"
            lineWidth={2.0}
          />
        ))}

      {/* Tower Identification & HV Warning Plate */}
      <mesh position={[0, 2.8, halfBase * 0.86]} material={signMat}>
        <planeGeometry args={[1.95, 0.95]} />
      </mesh>
      <mesh position={[0, 2.8, -halfBase * 0.86]} rotation={[0, Math.PI, 0]} material={signMat}>
        <planeGeometry args={[1.95, 0.95]} />
      </mesh>
    </group>
  );
};

export const HvTransmissionCorridorModel: React.FC<{ gridOnline: boolean }> = ({ gridOnline }) => {
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);

  const conductorColor = gridOnline ? '#B8C2CC' : '#717B86';
  const conductorEmissive = '#000000';

  const horizonTowerSpec = useMemo<HvTowerSpec>(() => {
    const hy = terrainHeightAt(-134, -195);
    return {
      id: 'HV-T0-HORIZON',
      label: 'TWR-00 RIDGE',
      role: 'suspension',
      position: [-134, hy, -195],
      rotationY: -0.22,
      baseWidthM: 5.2,
      totalHeightM: 25.0,
      crossarmHeightsM: [17.0, 21.2],
      crossarmSpansM: [9.0, 7.2],
      earthPeakHeightM: 24.8,
    };
  }, []);

  // Compute exact attachment points per tower in corridor-local coordinates
  const spans = useMemo(() => {
    const getTowerAttachments = (twr: HvTowerSpec, side: 'north' | 'south') => {
      const span1Half = twr.crossarmSpansM[0] / 2;
      const phaseA = twr.role === 'terminal_tension' ? -3.8 : -span1Half * 0.9;
      const phaseC = twr.role === 'terminal_tension' ? 3.8 : span1Half * 0.9;
      const zOff =
        twr.role === 'angle_tension' || twr.role === 'terminal_tension'
          ? side === 'north'
            ? -1.7
            : 1.7
          : 0;
      const yDrop =
        twr.role === 'angle_tension' || twr.role === 'terminal_tension' ? 0.12 : -1.52;

      return {
        phases: [
          worldToHvLocal(toTowerWorld(twr, phaseA, twr.crossarmHeightsM[0] + yDrop, zOff)),
          worldToHvLocal(toTowerWorld(twr, 0, twr.crossarmHeightsM[1] + yDrop, zOff)),
          worldToHvLocal(toTowerWorld(twr, phaseC, twr.crossarmHeightsM[0] + yDrop, zOff)),
        ] as [number, number, number][],
        earth: [
          worldToHvLocal(toTowerWorld(twr, -2.15, twr.earthPeakHeightM, 0)),
          worldToHvLocal(toTowerWorld(twr, 2.15, twr.earthPeakHeightM, 0)),
        ] as [number, number, number][],
      };
    };

    const list: { id: string; points: [number, number, number][]; isEarth: boolean }[] = [];

    // Incoming span from ridge horizon tower HV-T0 -> T1 north side
    const t0South = getTowerAttachments(horizonTowerSpec, 'south');
    const t1North = getTowerAttachments(HV_TOWER_SPECS[0], 'north');
    t0South.phases.forEach((start, pi) => {
      list.push({
        id: `hv_in_${pi}`,
        points: generateCatenaryPoints(start, t1North.phases[pi], 2.4, 14),
        isEarth: false,
      });
    });
    t0South.earth.forEach((start, ei) => {
      list.push({
        id: `hv_in_earth_${ei}`,
        points: generateCatenaryPoints(start, t1North.earth[ei], 1.7, 14),
        isEarth: true,
      });
    });

    // Tower-to-tower spans T1->T2->T3->T4
    for (let i = 0; i < HV_TOWER_SPECS.length - 1; i++) {
      const a = getTowerAttachments(HV_TOWER_SPECS[i], 'south');
      const b = getTowerAttachments(HV_TOWER_SPECS[i + 1], 'north');
      const sag = i === 2 ? 2.1 : 2.35;
      a.phases.forEach((pStart, pi) => {
        list.push({
          id: `hv_span_${i}_p${pi}`,
          points: generateCatenaryPoints(pStart, b.phases[pi], sag, 16),
          isEarth: false,
        });
      });
      a.earth.forEach((eStart, ei) => {
        list.push({
          id: `hv_span_${i}_e${ei}`,
          points: generateCatenaryPoints(eStart, b.earth[ei], sag * 0.72, 16),
          isEarth: true,
        });
      });
    }

    // Final span: T4 south -> Substation Incoming North Dead-End Gantry ([-112, 10.2, +34])
    const t4South = getTowerAttachments(HV_TOWER_SPECS[3], 'south');
    const gantryPhaseX = [-3.8, 0, 3.8];
    gantryPhaseX.forEach((gx, pi) => {
      const end = worldToHvLocal([
        SUBSTATION_INCOMING_GANTRY_WORLD[0] + gx,
        SUBSTATION_INCOMING_GANTRY_WORLD[1],
        SUBSTATION_INCOMING_GANTRY_WORLD[2] - 1.3,
      ]);
      list.push({
        id: `hv_drop_p${pi}`,
        points: generateCatenaryPoints(t4South.phases[pi], end, 0.9, 14),
        isEarth: false,
      });
    });
    [-4.2, 4.2].forEach((ex, ei) => {
      const end = worldToHvLocal([
        SUBSTATION_INCOMING_GANTRY_WORLD[0] + ex,
        SUBSTATION_INCOMING_GANTRY_WORLD[1] + 3.2,
        SUBSTATION_INCOMING_GANTRY_WORLD[2],
      ]);
      list.push({
        id: `hv_drop_e${ei}`,
        points: generateCatenaryPoints(t4South.earth[ei], end, 0.65, 14),
        isEarth: true,
      });
    });

    return list;
  }, [horizonTowerSpec]);

  return (
    <group>
      {/* 42m ROW Boundary Markers along Z=-150..+24 */}
      {[-19.5, 19.5].map((rx, ri) =>
        [-70, -30, 10, 50, 82].map((rz, zi) => (
          <mesh key={`row_${ri}_${zi}`} position={[rx, 0.5, rz]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 1.0, 6]} />
            <meshStandardMaterial color="#EAB308" roughness={0.5} />
          </mesh>
        ))
      )}

      {/* Horizon Hillside Tower + 4 Multi-Class Steel Lattice Towers */}
      <LatticeTransmissionTower
        spec={horizonTowerSpec}
        steelMat={steelMat}
        porcelainMat={porcelainMat}
        gravelMat={gravelMat}
      />
      {HV_TOWER_SPECS.map((spec) => (
        <LatticeTransmissionTower
          key={spec.id}
          spec={spec}
          steelMat={steelMat}
          porcelainMat={porcelainMat}
          gravelMat={gravelMat}
        />
      ))}

      {/* True Catenary 3-Phase Metallic ACSR Conductors & Dual OPGW Earth Shield Wires */}
      {spans.map((sp) => (
        <CatenaryConductorTube
          key={sp.id}
          points={sp.points}
          radius={sp.isEarth ? 0.028 : 0.048}
          color={sp.isEarth ? '#94A3B8' : conductorColor}
          emissive={conductorEmissive}
          emissiveIntensity={0}
        />
      ))}
    </group>
  );
};

// 2. Detailed EEU 132/15/11 kV Main Receiving Substation (substation_eeu at [-112, 0, +46], 28m x 28m yard)
export const SubstationModel: React.FC<{ gridOnline: boolean }> = ({ gridOnline }) => {
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const tankMat = useMemo(() => getTransformerTankMaterial(), []);
  const stuccoMat = useMemo(() => getStuccoMaterial('#D4D8DD'), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  // Cached globally by getSafetySignTexture — never dispose here
  const dangerTex = useMemo(() => getSafetySignTexture('DANGER 132/15 kV', 'EEU SUBSTATION'), []);

  const fenceMeshMat = useMemo(
    () =>
      getCachedStandardMaterial('substation_fence', {
        color: '#64748B',
        transparent: true,
        opacity: 0.38,
        metalness: 0.65,
        roughness: 0.4,
      }),
    []
  );
  const concretePadMat = useMemo(
    () => getCachedStandardMaterial('concrete_pad_64748b', { color: '#64748B', roughness: 0.9 }),
    []
  );
  const breakerMat = useMemo(
    () => getCachedStandardMaterial('breaker_475569', { color: '#475569', roughness: 0.48 }),
    []
  );
  const deadEndGeo = useMemo(() => {
    const parts: GeometryPart[] = [
      { box: [0.14, 0.18, 0.14], position: [0, -0.08, 0] },
      { cylinder: [0.045, 0.045, 1.15, 6], position: [0, -0.575, 0] },
      { box: [0.18, 0.14, 0.28], position: [0, -1.2, 0] },
    ];
    return mergeStaticParts(parts);
  }, []);
  const deadEndPorcelainGeo = useMemo(() => {
    const parts: GeometryPart[] = Array.from({ length: 5 }).map((_, idx) => ({
      cylinder: [0.19, 0.22, 0.085, 8],
      position: [0, -0.22 - (idx / 4) * (1.15 - 0.38), 0],
    }));
    return mergeStaticParts(parts);
  }, []);

  useEffect(() => {
    return () => {
      deadEndGeo.dispose();
      deadEndPorcelainGeo.dispose();
    };
  }, [deadEndGeo, deadEndPorcelainGeo]);

  // Phase X alignments matching T4 -> North Gantry [-3.8, 0, +3.8]
  const phaseXs = [-3.8, 0, 3.8];

  return (
    <group>
      {/* Compacted Crushed-Stone Substation Yard (27m x 27m inside 28m footprint) */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[27.0, 0.28, 27.0]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>

      {/* Perimeter Security Fence Panels & Corner Posts (Gate on East side facing West Access Road) */}
      {[
        [-13.2, 0, 26.4, 0.1, 0],
        [0, -13.2, 26.4, 0.1, Math.PI / 2],
        [0, 13.2, 26.4, 0.1, Math.PI / 2],
        [13.2, -7.8, 10.8, 0.1, 0],
        [13.2, 7.8, 10.8, 0.1, 0],
      ].map(([fx, fz, len, thick, rotY], i) => (
        <mesh
          key={i}
          position={[fx, 1.35, fz]}
          rotation={[0, rotY, 0]}
          scale={[thick, 2.3, len]}
          geometry={UNIT_BOX_GEO}
          material={fenceMeshMat}
        />
      ))}
      {[
        [-13.2, -13.2],
        [13.2, -13.2],
        [-13.2, 13.2],
        [13.2, 13.2],
        [13.2, -2.4],
        [13.2, 2.4],
      ].map(([px, pz], i) => (
        <mesh
          key={i}
          position={[px, 1.4, pz]}
          geometry={getSharedCylinderGeometry(0.09, 0.09, 2.6, 6)}
          material={steelMat}
        />
      ))}

      {/* Substation Safety Warning Sign at East Gate */}
      <mesh position={[13.35, 1.65, 5.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.1, 1.0]} />
        <meshBasicMaterial map={dangerTex} />
      </mesh>

      {/* BAY 1: Incoming North HV Open-Lattice Steel Gantry (local z = -12 => world Z = +34, y = 10.2m) */}
      <group position={[0, 0, -12.0]}>
        {[-5.4, 5.4].map((gx, i) => (
          <group key={`ng_${i}`} position={[gx, 0, 0]}>
            {[-0.48, 0.48].map((ox, oi) =>
              [-0.48, 0.48].map((oz, ozi) => (
                <LatticeBar
                  key={`c_${oi}_${ozi}`}
                  from={[ox, 0.28, oz]}
                  to={[ox * 0.55, 10.4, oz * 0.55]}
                  thickness={0.11}
                  material={steelMat}
                  castShadow
                />
              ))
            )}
            {[2.5, 5.2, 7.8, 10.2].map((gy, gi) => {
              const s = 0.48 - (gy / 10.4) * 0.22;
              return (
                <React.Fragment key={`g_${gi}`}>
                  <LatticeBar from={[-s, gy, -s]} to={[s, gy, s]} thickness={0.075} material={steelMat} />
                  <LatticeBar from={[s, gy, -s]} to={[-s, gy, s]} thickness={0.075} material={steelMat} />
                </React.Fragment>
              );
            })}
            {/* Lightning Earth Shield Lattice Peak Spire */}
            <mesh
              position={[gx > 0 ? -1.2 : 1.2, 11.8, 0]}
              geometry={getSharedCylinderGeometry(0.05, 0.14, 3.2, 6)}
              material={steelMat}
            />
          </group>
        ))}
        {/* Open-lattice Gantry Cross-Bridge */}
        <LatticeBar from={[-5.7, 10.0, -0.35]} to={[5.7, 10.0, -0.35]} thickness={0.11} material={steelMat} castShadow />
        <LatticeBar from={[-5.7, 10.0, 0.35]} to={[5.7, 10.0, 0.35]} thickness={0.11} material={steelMat} castShadow />
        <LatticeBar from={[-5.7, 10.65, 0]} to={[5.7, 10.65, 0]} thickness={0.11} material={steelMat} />
        {[-4.2, -2.1, 0, 2.1, 4.2].map((tx, ti) => (
          <React.Fragment key={`tb_${ti}`}>
            <LatticeBar from={[tx, 10.0, -0.35]} to={[tx, 10.65, 0]} thickness={0.07} material={steelMat} />
            <LatticeBar from={[tx, 10.0, 0.35]} to={[tx, 10.65, 0]} thickness={0.07} material={steelMat} />
          </React.Fragment>
        ))}
        {phaseXs.map((px, i) => (
          <group key={`gant_ins_${i}`} position={[px, 10.2, 0]}>
            <group position={[0, 0, -0.25]} rotation={[-Math.PI / 2, 0, 0]}>
              <mesh geometry={deadEndGeo} material={steelMat} />
              <mesh geometry={deadEndPorcelainGeo} material={porcelainMat} />
            </group>
            <CatenaryConductorTube
              points={[
                [0, 0, 0.25],
                [0, -4.5, 1.3],
                [0, -6.7, 2.4],
              ]}
              radius={0.032}
              color={gridOnline ? '#B8C2CC' : '#717B86'}
              tubularSegments={10}
            />
          </group>
        ))}
      </group>

      {/* BAYS 2–5: Ordered 3-Phase Switchyard Equipment (Arresters -> Disconnects -> SF6 Breakers -> CT/VTs -> Busbars) */}
      {phaseXs.map((px, i) => (
        <group key={`bay_${i}`} position={[px, 0.28, 0]}>
          {/* Bay 2: Surge Arrester Column (z = -9.6) */}
          <mesh
            position={[0, 0.85, -9.6]}
            geometry={getSharedCylinderGeometry(0.16, 0.2, 1.7, 8)}
            material={steelMat}
          />
          <PorcelainBushing position={[0, 1.7, -9.6]} height={1.35} radius={0.12} />

          {/* Bay 3: Horizontal Disconnect Switch (z = -7.0) — opens visibly on Grid Outage */}
          <mesh
            position={[0, 0.95, -7.0]}
            scale={[0.28, 1.9, 1.1]}
            geometry={UNIT_BOX_GEO}
            material={steelMat}
          />
          <PorcelainBushing position={[0, 1.9, -7.38]} height={1.15} radius={0.09} />
          <PorcelainBushing position={[0, 1.9, -6.62]} height={1.15} radius={0.09} />
          <mesh
            position={[0, gridOnline ? 3.06 : 3.42, -7.0]}
            rotation={[gridOnline ? 0 : -0.62, 0, 0]}
            scale={[0.07, 0.08, 0.95]}
            geometry={UNIT_BOX_GEO}
            material={copperMat}
          />

          {/* Bay 4: SF6 Circuit Breaker Pole (z = -4.3) */}
          <mesh
            position={[0, 1.05, -4.3]}
            scale={[0.56, 1.65, 0.68]}
            geometry={UNIT_BOX_GEO}
            material={breakerMat}
          />
          <PorcelainBushing position={[0, 1.88, -4.45]} height={1.18} radius={0.1} rotation={[-0.22, 0, 0]} />
          <PorcelainBushing position={[0, 1.88, -4.15]} height={1.18} radius={0.1} rotation={[0.22, 0, 0]} />

          {/* Bay 5: CT / VT Instrument Transformer Column (z = -1.8) */}
          <mesh
            position={[0, 0.95, -1.8]}
            geometry={getSharedCylinderGeometry(0.14, 0.18, 1.9, 8)}
            material={steelMat}
          />
          <PorcelainBushing position={[0, 1.9, -1.8]} height={1.15} radius={0.12} />

          {/* Overhead Tubular Aluminum Busbar Spine connecting Bays 2->5 */}
          <mesh
            position={[0, 3.06, -5.6]}
            rotation={[Math.PI / 2, 0, 0]}
            geometry={getSharedCylinderGeometry(0.055, 0.055, 8.2, 6)}
            material={steelMat}
          />
          <mesh
            position={[0, 3.3, -1.5]}
            geometry={getSharedCylinderGeometry(0.04, 0.04, 0.5, 6)}
            material={steelMat}
          />
        </group>
      ))}

      {/* Cross-Busbars linking the 3 Phases to the 2 Main Power Transformers */}
      {[-1.5, -0.6, 0.3].map((bz, bi) => (
        <mesh
          key={`xbus_${bi}`}
          position={[0, 3.55, bz]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={getSharedCylinderGeometry(0.05, 0.05, 9.6, 6)}
          material={steelMat}
        />
      ))}

      {/* BAY 6: Two Main Power Transformer Bays (z = +2.8, x = ±3.2) */}
      {[-3.2, 3.2].map((txX, bayIdx) => (
        <group key={bayIdx} position={[txX, 0.28, 2.8]}>
          <mesh position={[0, 0.14, 0]} scale={[4.4, 0.28, 3.8]} geometry={UNIT_BOX_GEO} material={concretePadMat} receiveShadow />
          <mesh position={[0, 1.6, 0]} scale={[2.3, 2.6, 1.9]} geometry={UNIT_BOX_GEO} material={tankMat} castShadow />
          {[-1.38, 1.38].map((rx, ri) => (
            <group key={ri} position={[rx, 1.58, 0]}>
              {[-0.6, -0.3, 0, 0.3, 0.6].map((fz, fi) => (
                <mesh
                  key={fi}
                  position={[0, 0, fz]}
                  scale={[0.42, 2.1, 0.07]}
                  geometry={UNIT_BOX_GEO}
                  material={steelMat}
                />
              ))}
            </group>
          ))}
          {/* Conservator Drum & Silica Breather */}
          <mesh position={[0, 3.3, -0.45]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.32, 0.32, 1.9, 12]} />
            <primitive object={tankMat} attach="material" />
          </mesh>
          {/* 3 HV Bushings (North side) + 3 MV Bushings (South side) */}
          {[-0.62, 0, 0.62].map((bx, bi) => (
            <React.Fragment key={bi}>
              <PorcelainBushing position={[bx, 2.9, -0.45]} height={0.82} radius={0.09} />
              <PorcelainBushing position={[bx, 2.9, 0.5]} height={0.62} radius={0.075} />
            </React.Fragment>
          ))}
        </group>
      ))}

      {/* Conductive tubular aluminum risers from Power Transformer MV sides to Outgoing 11 kV Feeder Breakers & East Gantry */}
      {[-1.4, 0, 1.4].map((gz, i) => (
        <CatenaryConductorTube
          key={`out_bus_${i}`}
          points={[
            [3.2 + gz * 0.44, 3.6, 3.3],
            [8.2, 3.5, -2.0 + gz * 0.6],
            [10.6, 6.08, -2.0 + gz],
          ]}
          radius={0.026}
          color={gridOnline ? '#B8C2CC' : '#717B86'}
          tubularSegments={12}
        />
      ))}

      {/* BAY 7: Outgoing 11 kV Feeder Switchgear & East Gantry (x = +10.2, z = -2.0 -> connects straight east to mv_p1 at [-94, 0, 44]) */}
      <group position={[10.4, 0.28, -2.0]}>
        {[-2.2, 2.2].map((gz, i) => (
          <mesh key={`og_${i}`} position={[0, 3.2, gz]} castShadow>
            <boxGeometry args={[0.3, 6.2, 0.3]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 6.0, 0]} castShadow>
          <boxGeometry args={[0.32, 0.32, 5.2]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        {[-1.4, 0, 1.4].map((iz, i) => (
          <PorcelainBushing key={i} position={[0.2, 5.8, iz]} height={0.68} radius={0.08} rotation={[0, 0, -Math.PI / 2]} />
        ))}
        {/* Outgoing 11 kV Feeder Breakers */}
        <mesh position={[-2.2, 1.25, 0]} castShadow>
          <boxGeometry args={[1.6, 2.2, 4.2]} />
          <meshStandardMaterial color="#334155" roughness={0.48} metalness={0.4} />
        </mesh>
      </group>

      {/* BAY 8: Relay & Protection Control House (SW quadrant) */}
      <group position={[-8.2, 0.28, 7.6]}>
        <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 3.3, 4.8]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[0, 3.42, 0]} castShadow>
          <boxGeometry args={[5.9, 0.26, 5.3]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        <mesh position={[2.72, 1.2, 0]}>
          <boxGeometry args={[0.06, 2.2, 1.1]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[2.72, 2.4, 1.4]}>
          <boxGeometry args={[0.08, 0.32, 0.32]} />
          <meshStandardMaterial
            color={gridOnline ? '#10B981' : '#EF4444'}
            emissive={gridOnline ? '#10B981' : '#EF4444'}
            emissiveIntensity={1.1}
          />
        </mesh>
      </group>

      {/* Exposed Copper Earthing Grid Risers */}
      {[
        [-11.8, -11.5],
        [11.8, -11.5],
        [-11.8, 11.5],
        [11.8, 11.5],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 0.85, cz]}>
          <boxGeometry args={[0.08, 1.4, 0.08]} />
          <primitive object={copperMat} attach="material" />
        </mesh>
      ))}
    </group>
  );
};

// 3. Pad-Mounted 500 kVA Distribution Transformer (tx_main_11_04 at [-80, 0, +38])
export const MainTransformerModel: React.FC<{ loadingPct: number; gridOnline: boolean }> = ({
  loadingPct,
  gridOnline,
}) => {
  const tankMat = useMemo(() => getTransformerTankMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const nameplateTex = useMemo(() => getTransformerNameplateTexture(500, 11, 0.4), []);
  const signTex = useMemo(() => getSafetySignTexture('DANGER 11 kV', '500 kVA PAD TX'), []);
  const indicator = !gridOnline ? '#EF4444' : loadingPct > 80 ? '#F59E0B' : '#10B981';

  return (
    <group>
      {/* Concrete Mounting Plinth */}
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <boxGeometry args={[7.0, 0.32, 7.0]} />
        <meshStandardMaterial color="#64748B" roughness={0.92} />
      </mesh>

      {/* Corner Yellow Steel Protective Bollards */}
      {[
        [-3.0, -3.0],
        [3.0, -3.0],
        [-3.0, 3.0],
        [3.0, 3.0],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.78, bz]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 1.1, 10]} />
          <meshStandardMaterial color="#EAB308" roughness={0.42} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.0, 3.0]}>
        <boxGeometry args={[5.9, 0.07, 0.07]} />
        <meshStandardMaterial color="#EAB308" roughness={0.42} metalness={0.3} />
      </mesh>
      <mesh position={[1.5, 1.0, 3.06]}>
        <planeGeometry args={[1.25, 0.6]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Main Oil-Immersed Steel Tank */}
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.8, 2.4, 2.2]} />
        <primitive object={tankMat} attach="material" />
      </mesh>

      {/* 10 Individual Cooling Radiator Fin Plates + Manifold Header Pipes */}
      {[-1.72, 1.72].map((fx, sideIdx) => (
        <group key={sideIdx} position={[fx, 1.56, 0]}>
          {[-0.8, -0.4, 0, 0.4, 0.8].map((fz, finIdx) => (
            <mesh key={finIdx} position={[0, 0, fz]} castShadow>
              <boxGeometry args={[0.54, 1.9, 0.07]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 1.8, 8]} />
            <primitive object={tankMat} attach="material" />
          </mesh>
          <mesh position={[0, -0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 1.8, 8]} />
            <primitive object={tankMat} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Cylindrical Oil Conservator + Buchholz Relay Pipe + Silica-Gel Breather */}
      <mesh position={[0, 3.2, -0.45]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.35, 0.35, 2.0, 14]} />
        <primitive object={tankMat} attach="material" />
      </mesh>
      <mesh position={[0.6, 2.85, -0.45]}>
        <cylinderGeometry args={[0.07, 0.07, 0.45, 8]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[1.04, 3.0, -0.45]}>
        <cylinderGeometry args={[0.085, 0.085, 0.28, 10]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.78} roughness={0.2} />
      </mesh>

      {/* 3x HV 11 kV Porcelain Bushings */}
      {[-0.75, 0, 0.75].map((bx, i) => (
        <PorcelainBushing key={`hv_${i}`} position={[bx, 2.8, 0.5]} height={0.8} radius={0.095} />
      ))}

      {/* LV 0.4 kV Cable Termination Box + 4x Copper Busbar Drops */}
      <mesh position={[0, 1.75, -1.36]} castShadow>
        <boxGeometry args={[1.55, 1.2, 0.52]} />
        <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.45} />
      </mesh>
      {[-0.48, -0.16, 0.16, 0.48].map((lx, i) => (
        <group key={`lv_${i}`} position={[lx, 2.4, -1.24]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.3, 8]} />
            <meshStandardMaterial color="#5C3326" roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.9, -0.18]}>
            <cylinderGeometry args={[0.035, 0.035, 1.55, 6]} />
            <primitive object={copperMat} attach="material" />
          </mesh>
        </group>
      ))}

      <mesh position={[0, 1.65, 1.12]}>
        <planeGeometry args={[1.45, 0.72]} />
        <meshBasicMaterial map={nameplateTex} />
      </mesh>

      <mesh position={[-1.46, 0.68, 0.95]}>
        <boxGeometry args={[0.06, 1.05, 0.06]} />
        <primitive object={copperMat} attach="material" />
      </mesh>
      <mesh position={[0, 3.72, -0.45]}>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color={indicator} emissive={indicator} emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
};

// 4. H-Frame Pole-Mounted Distribution Transformer (160 kVA / 100 kVA) with Primary Dead-Ends, Fuse Cutouts, Surge Arresters, LV Cabinet & 4-Spool Take-off
export const PoleTransformerModel: React.FC<{
  ratedKva: number;
  loadingPct: number;
  isFloodIsolated: boolean;
}> = ({ ratedKva, loadingPct, isFloodIsolated }) => {
  const poleMat = useMemo(() => getSpunConcretePoleMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const tankMat = useMemo(() => getTransformerTankMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const nameplateTex = useMemo(() => getTransformerNameplateTexture(ratedKva, 11, 0.4), [ratedKva]);
  const statusColor = isFloodIsolated ? '#EF4444' : loadingPct > 80 ? '#F59E0B' : '#10B981';

  return (
    <group>
      {/* Twin 8.0m Spun-Concrete H-Frame Poles + Base Foundation Collars */}
      {[-0.95, 0.95].map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <cylinderGeometry args={[0.28, 0.34, 0.28, 10]} />
            <meshStandardMaterial color="#64748B" roughness={0.92} />
          </mesh>
          <mesh position={[0, 4.0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.12, 0.18, 8.0, 10]} />
            <primitive object={poleMat} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Main Transformer Mounting Cradle Channels */}
      <mesh position={[0, 3.55, 0]} castShadow>
        <boxGeometry args={[2.45, 0.16, 1.0]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[0, 5.85, 0]} castShadow>
        <boxGeometry args={[2.25, 0.1, 0.1]} />
        <primitive object={steelMat} attach="material" />
      </mesh>

      {/* Primary 11 kV Steel Crossarm (y = 7.05m) + Diagonal V-Braces */}
      <mesh position={[0, 7.05, 0]} castShadow>
        <boxGeometry args={[2.7, 0.15, 0.15]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <LatticeBar from={[-0.95, 6.45, 0.08]} to={[-0.45, 7.02, 0.08]} thickness={0.045} material={steelMat} />
      <LatticeBar from={[0.95, 6.45, 0.08]} to={[0.45, 7.02, 0.08]} thickness={0.045} material={steelMat} />

      {/* Secondary Fuse Cutout & Surge Arrester Crossarm (y = 6.25m) */}
      <mesh position={[0, 6.25, 0.24]} castShadow>
        <boxGeometry args={[2.45, 0.12, 0.12]} />
        <primitive object={steelMat} attach="material" />
      </mesh>

      {/* 3-Phase Primary Insulators, Expulsion Fuse Cutouts, Surge Arresters & Jumper Risers */}
      {[-0.9, 0, 0.9].map((bx, i) => {
        const hvBushingX = (i - 1) * 0.34;
        return (
          <group key={i}>
            {/* Primary 11 kV Post/Dead-end Insulator at y=7.05..7.25 */}
            <PorcelainBushing position={[bx, 7.05, 0]} height={0.28} radius={0.052} />
            {/* Expulsion Fuse Cutout angled forward */}
            <mesh position={[bx, 6.28, 0.36]} rotation={[0.45, 0, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 0.44, 6]} />
              <meshStandardMaterial color="#D6CFC2" roughness={0.25} />
            </mesh>
            <mesh position={[bx, 6.18, 0.42]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.36, 6]} />
              <primitive object={copperMat} attach="material" />
            </mesh>
            {/* Surge / Lightning Arrester behind fuse cutout */}
            <PorcelainBushing position={[bx, 6.25, -0.22]} height={0.32} radius={0.04} />
            {/* Bare aluminum jumper from primary crossarm -> fuse cutout -> HV bushing */}
            <CatenaryConductorTube
              points={[
                [bx, 7.25, 0],
                [bx, 6.48, 0.3],
                [hvBushingX, 5.44, 0.15],
              ]}
              radius={0.011}
              color="#AEB8C4"
              tubularSegments={8}
            />
          </group>
        );
      })}

      {/* Oil-Immersed Transformer Tank & Cooling Radiator Fins */}
      <mesh position={[0, 4.3, 0.08]} castShadow>
        <boxGeometry args={[1.22, 1.38, 1.0]} />
        <primitive object={tankMat} attach="material" />
      </mesh>
      {[-0.72, 0.72].map((fx, sideIdx) => (
        <group key={sideIdx} position={[fx, 4.3, 0.08]}>
          {[-0.28, 0, 0.28].map((fz, fi) => (
            <mesh key={fi} position={[0, 0, fz]} castShadow>
              <boxGeometry args={[0.22, 1.08, 0.05]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3x HV 11 kV Porcelain Bushings */}
      {[-0.34, 0, 0.34].map((bx, i) => (
        <PorcelainBushing key={i} position={[bx, 4.98, 0.15]} height={0.46} radius={0.055} />
      ))}

      {/* 4x LV 0.4 kV Bushings (3 Phases + Neutral) + Insulated Drop Leads to LV Breaker Cabinet */}
      {[-0.36, -0.12, 0.12, 0.36].map((lx, i) => (
        <group key={i}>
          <mesh position={[lx, 4.45, -0.48]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.24, 8]} />
            <meshStandardMaterial color="#5C3326" roughness={0.25} />
          </mesh>
          <CatenaryConductorTube
            points={[
              [lx, 4.45, -0.6],
              [lx * 0.7, 3.8, -0.52],
              [lx * 0.45, 3.15, -0.34],
            ]}
            radius={0.011}
            color={i === 3 ? '#738090' : '#272E38'}
            metalness={0.2}
            roughness={0.65}
            tubularSegments={8}
          />
        </group>
      ))}

      {/* Pole-Mounted LV Main Breaker & Metering Cabinet */}
      <mesh position={[0, 2.75, -0.38]} castShadow>
        <boxGeometry args={[0.72, 0.85, 0.34]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh position={[0, 2.82, -0.56]}>
        <planeGeometry args={[0.38, 0.24]} />
        <meshStandardMaterial color="#0F172A" roughness={0.3} />
      </mesh>

      {/* Secondary 4-Spool Vertical LV Take-Off Rack (matches getConductorAttachmentPoints at [-0.55, 5.45..4.79, -0.12]) */}
      <group position={[-0.55, 5.12, -0.12]}>
        <mesh>
          <boxGeometry args={[0.08, 0.82, 0.12]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        {[0.33, 0.11, -0.11, -0.33].map((sy, si) => (
          <mesh key={si} position={[0, sy, -0.04]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.08, 8]} />
            <primitive object={porcelainMat} attach="material" />
          </mesh>
        ))}
      </group>
      {[0, 1, 2, 3].map((idx) => (
        <CatenaryConductorTube
          key={`lv_riser_${idx}`}
          points={[
            [-0.22 + idx * 0.14, 3.15, -0.36],
            [-0.55, 4.1, -0.26],
            [-0.55, 5.45 - idx * 0.22, -0.12],
          ]}
          radius={0.01}
          color={idx === 3 ? '#738090' : '#272E38'}
          metalness={0.2}
          roughness={0.65}
          tubularSegments={8}
        />
      ))}

      {/* Copper Earthing Down-Conductor & Ground Rod */}
      <mesh position={[1.05, 2.8, 0.08]}>
        <cylinderGeometry args={[0.018, 0.018, 5.6, 6]} />
        <primitive object={copperMat} attach="material" />
      </mesh>

      {/* Transformer Nameplate & Status Beacon */}
      <mesh position={[0, 4.3, 0.6]}>
        <planeGeometry args={[0.96, 0.48]} />
        <meshBasicMaterial map={nameplateTex} />
      </mesh>
      <mesh position={[0, 5.15, 0.48]}>
        <sphereGeometry args={[0.11, 8, 8]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
};

// 5. Community Wind Turbine Installation (60 kW Proposed — 32m Hub Height, 18m Rotor Diameter, wind_turbine_north at [86, 0, -96])
export const WindTurbineModel: React.FC<{
  step: HourlySimulationStep;
  isPlaying: boolean;
  speedMult: number;
  guidedActive?: boolean;
}> = ({ step, isPlaying, speedMult, guidedActive = false }) => {
  const rotorRef = useRef<THREE.Group>(null);
  const towerMat = useMemo(() => getWindTowerMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const signTex = useMemo(() => getSafetySignTexture('WIND 60 kW', 'PROPOSED DESIGN'), []);

  // Tapered aerodynamic turbine blade + red aviation tip cap geometries
  const { bladeGeo, tipGeo } = useMemo(() => {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.24, 0);
    bladeShape.quadraticCurveTo(-0.46, 1.4, -0.34, 4.2);
    bladeShape.lineTo(-0.18, 6.95);
    bladeShape.lineTo(0.11, 6.95);
    bladeShape.lineTo(0.24, 4.2);
    bladeShape.quadraticCurveTo(0.28, 1.4, 0.2, 0);
    bladeShape.closePath();

    const mainBlade = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 10,
    });
    mainBlade.translate(0, 1.55, -0.06);

    const tipShape = new THREE.Shape();
    tipShape.moveTo(-0.18, 6.92);
    tipShape.lineTo(-0.08, 8.25);
    tipShape.quadraticCurveTo(0, 8.42, 0.07, 8.25);
    tipShape.lineTo(0.11, 6.92);
    tipShape.closePath();

    const redTip = new THREE.ExtrudeGeometry(tipShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 6,
    });
    redTip.translate(0, 1.55, -0.045);

    return { bladeGeo: mainBlade, tipGeo: redTip };
  }, []);

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
      tipGeo.dispose();
    };
  }, [bladeGeo, tipGeo]);

  useFrame((_, delta) => {
    if (!isPlaying || !rotorRef.current) return;
    const rpm = step.windRotorRpm ?? 0;
    if (rpm <= 0.05) return;
    const dt = Math.min(delta, 0.12);
    const rate = getVisualSpeedMultiplier(speedMult, guidedActive);
    const radPerSec = (rpm / 60) * Math.PI * 2 * rate;
    rotorRef.current.rotation.z -= radPerSec * dt;
  });

  const hubHeight = 32.0;
  const windDirDeg = step.windDirectionDeg ?? 115;
  const nacelleYawRad = -((windDirDeg - 180) * Math.PI) / 180;
  const statusColor =
    step.windStatus === 'Generating'
      ? '#10B981'
      : step.windStatus === 'Cut-Out Brake'
      ? '#EF4444'
      : '#F59E0B';

  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[12.8, 0.2, 12.8]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>

      <mesh position={[0, 0.42, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.3, 2.7, 0.75, 12]} />
        <meshStandardMaterial color="#71717A" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[1.35, 1.45, 0.18, 16]} />
        <primitive object={steelMat} attach="material" />
      </mesh>

      {/* Step-Up PCS Transformer & Protection Kiosk at south edge (local z=+4 => world Z=-92) */}
      <group position={[0, 0.2, 4.0]}>
        <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 1.8, 1.4]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[-0.92, 1.1, 0]}>
          <boxGeometry args={[0.06, 0.28, 0.28]} />
          <meshStandardMaterial color="#DC2626" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.35, 0.72]}>
          <planeGeometry args={[1.25, 0.6]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        <mesh position={[0, 1.95, 0]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.9} />
        </mesh>
      </group>

      {[
        [-5.4, -5.4],
        [5.4, -5.4],
        [-5.4, 5.4],
        [5.4, 5.4],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.6, bz]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 1.0, 8]} />
          <meshStandardMaterial color="#EAB308" roughness={0.4} />
        </mesh>
      ))}

      <mesh position={[-1.4, 0.5, 0]}>
        <boxGeometry args={[0.06, 0.9, 0.06]} />
        <primitive object={copperMat} attach="material" />
      </mesh>

      {/* Tapered 3-Section Tubular Steel Tower (32m hub) */}
      <mesh position={[0, 5.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.0, 1.28, 10.4, 20]} />
        <primitive object={towerMat} attach="material" />
      </mesh>
      <mesh position={[0, 16.0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.76, 1.0, 10.4, 20]} />
        <primitive object={towerMat} attach="material" />
      </mesh>
      <mesh position={[0, 26.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.54, 0.76, 10.6, 20]} />
        <primitive object={towerMat} attach="material" />
      </mesh>
      <mesh position={[0, 1.85, 1.24]}>
        <boxGeometry args={[0.74, 1.75, 0.08]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.55} />
      </mesh>

      <group position={[0, hubHeight, 0]} rotation={[0, nacelleYawRad, 0]}>
        {/* Aerodynamic Rounded Nacelle Housing */}
        <mesh position={[0, 0, -0.65]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.92, 2.7, 8, 16]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.28} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.1, -2.75]} castShadow>
          <boxGeometry args={[1.38, 1.2, 0.45]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.42} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.02, -2.1]}>
          <cylinderGeometry args={[0.1, 0.12, 0.26, 10]} />
          <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0.5, 1.18, -2.0]}>
          <cylinderGeometry args={[0.028, 0.028, 0.72, 6]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        <mesh position={[0.5, 1.54, -2.0]}>
          <boxGeometry args={[0.38, 0.05, 0.09]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.3} />
        </mesh>

        <group ref={rotorRef} position={[0, 0, 1.65]}>
          <mesh position={[0, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.82, 1.55, 20]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.26} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.82, 0.82, 0.52, 20]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
          </mesh>

          {[0, 1, 2].map((bIdx) => (
            <group key={bIdx} rotation={[0, 0, (bIdx * Math.PI * 2) / 3]}>
              <mesh position={[0, 1.1, 0]} castShadow>
                <cylinderGeometry args={[0.23, 0.3, 1.4, 10]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.32} />
              </mesh>
              <mesh geometry={bladeGeo} rotation={[0, 0.15, 0]} castShadow>
                <meshStandardMaterial color="#F8FAFC" roughness={0.24} metalness={0.12} />
              </mesh>
              <mesh geometry={tipGeo} rotation={[0, 0.15, 0]} castShadow>
                <meshStandardMaterial color="#DC2626" roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

// 6. Solar PV Array Park (20 Tilted Monocrystalline Tables + Combiner Boxes + 2 Inverter Skids, batched into 8 draw calls)
export const SolarPvParkModel: React.FC<{ step: HourlySimulationStep }> = ({ step }) => {
  const pvActive = step.pvGenerationKw > 1;
  const pvMat = useMemo(() => getSolarPanelMaterial(pvActive), [pvActive]);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const fenceMat = useMemo(
    () =>
      getCachedStandardMaterial('pv_park_fence', {
        color: '#64748B',
        transparent: true,
        opacity: 0.35,
        metalness: 0.6,
        roughness: 0.4,
      }),
    []
  );
  const concreteMat = useMemo(
    () => getCachedStandardMaterial('pv_park_conc', { color: '#64748B', roughness: 0.9 }),
    []
  );
  const kioskMat = useMemo(
    () => getCachedStandardMaterial('pv_park_kiosk', { color: '#E2E8F0', roughness: 0.42, metalness: 0.35 }),
    []
  );
  const combinerMat = useMemo(
    () => getCachedStandardMaterial('pv_park_combiner', { color: '#E2E8F0', roughness: 0.4, metalness: 0.3 }),
    []
  );
  const redSwitchMat = useMemo(
    () => getCachedStandardMaterial('pv_park_red', { color: '#DC2626', roughness: 0.4 }),
    []
  );
  const bollardMat = useMemo(
    () => getCachedStandardMaterial('safety_bollard_yellow', { color: '#EAB308', roughness: 0.4 }),
    []
  );

  const { fenceGeo, footingGeo, steelGeo, pvGeo, combinerGeo, bollardGeo } = useMemo(() => {
    const fenceParts: GeometryPart[] = [
      [-19.0, 0, 26.0, 0],
      [19.0, 0, 26.0, 0],
      [0, 13.0, 38.0, Math.PI / 2],
      [-10.5, -13.0, 17.0, Math.PI / 2],
      [10.5, -13.0, 17.0, Math.PI / 2],
    ].map(([fx, fz, len, ry]) => ({
      box: [0.06, 1.7, len],
      position: [fx, 0.95, fz],
      rotation: [0, ry, 0],
    }));

    const footingParts: GeometryPart[] = [];
    const steelParts: GeometryPart[] = [];
    const pvParts: GeometryPart[] = [];
    const combinerParts: GeometryPart[] = [];

    const zRows = [-8.4, -2.8, 2.8, 8.4];
    const xCols = [-13.5, -6.75, 0, 6.75, 13.5];

    for (const rz of zRows) {
      for (let ci = 0; ci < xCols.length; ci++) {
        const rx = xCols[ci];
        for (const px of [-1.7, 1.7]) {
          footingParts.push({ box: [0.42, 0.24, 0.42], position: [rx + px, 0.3, rz] });
          steelParts.push({ cylinder: [0.075, 0.08, 1.38, 8], position: [rx + px, 0.9, rz] });
          const brace = computeBarTransform([rx + px, 0.53, rz - 0.55], [rx + px, 1.43, rz]);
          steelParts.push({
            box: [0.055, brace.len, 0.055],
            position: brace.position,
            rotation: brace.rotation,
          });
        }
        steelParts.push({
          cylinder: [0.065, 0.065, 4.4, 8],
          position: [rx, 1.5, rz],
          rotation: [0, 0, Math.PI / 2],
        });
        steelParts.push({
          box: [5.5, 0.09, 3.5],
          position: [rx, 1.6, rz],
          rotation: [0.22, 0, 0],
        });
        // Tilted PV surface offset by [0, 0.06, 0] in table local rotated space
        pvParts.push({
          box: [5.3, 0.035, 3.3],
          position: [rx, 1.6 + 0.06 * Math.cos(0.22), rz + 0.06 * Math.sin(0.22)],
          rotation: [0.22, 0, 0],
        });
        if (ci === 4) {
          combinerParts.push({ box: [0.42, 0.52, 0.28], position: [rx + 2.3, 1.18, rz + 0.35] });
        }
      }
    }

    const bollardParts: GeometryPart[] = [-5.2, 5.2].map((bx) => ({
      cylinder: [0.08, 0.08, 0.9, 8],
      position: [bx, 0.55, -12.6],
    }));

    return {
      fenceGeo: mergeStaticParts(fenceParts),
      footingGeo: mergeStaticParts(footingParts),
      steelGeo: mergeStaticParts(steelParts),
      pvGeo: mergeStaticParts(pvParts),
      combinerGeo: mergeStaticParts(combinerParts),
      bollardGeo: mergeStaticParts(bollardParts),
    };
  }, []);

  useEffect(() => {
    return () => {
      fenceGeo.dispose();
      footingGeo.dispose();
      steelGeo.dispose();
      pvGeo.dispose();
      combinerGeo.dispose();
      bollardGeo.dispose();
    };
  }, [fenceGeo, footingGeo, steelGeo, pvGeo, combinerGeo, bollardGeo]);

  return (
    <group>
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[38.4, 0.18, 26.4]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>
      <mesh geometry={fenceGeo} material={fenceMat} />
      <mesh geometry={footingGeo} material={concreteMat} receiveShadow />
      <mesh geometry={steelGeo} material={steelMat} castShadow />
      <mesh geometry={pvGeo} material={pvMat} />
      <mesh geometry={combinerGeo} material={combinerMat} />
      <mesh geometry={bollardGeo} material={bollardMat} />

      {/* Dual Central Inverter & AC Step-Up Kiosks at north gate */}
      {[-3.2, 3.2].map((ix, i) => (
        <group key={i} position={[ix, 1.1, -11.6]}>
          <mesh scale={[2.2, 1.9, 1.8]} geometry={UNIT_BOX_GEO} material={kioskMat} castShadow />
          <mesh position={[0, 0.15, -0.92]} scale={[0.35, 0.32, 0.08]} geometry={UNIT_BOX_GEO} material={redSwitchMat} />
        </group>
      ))}
    </group>
  );
};

// 7. Multi-Container LiFePO4 Battery Storage Yard (bess_container at [-44, 0, +24], 18m x 14m yard)
export const BessFacilityModel: React.FC<{ step: HourlySimulationStep }> = ({ step }) => {
  const containerMat = useMemo(() => getBessContainerMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);
  const socRatio = Math.max(0.05, Math.min(1, step.batterySocPct / 100));
  const isCharging = step.batteryPowerKw > 0.5;
  const isDischarging = step.batteryPowerKw < -0.5;
  const meterColor = isCharging ? '#10B981' : isDischarging ? '#06B6D4' : '#64748B';

  // Two parallel rows of 3 white corrugated ISO battery containers (6 units total)
  const rowOffsetsZ = [-3.3, 3.3];
  const colOffsetsX = [-3.4, 1.4, 6.0];

  return (
    <group>
      {/* Gravel Compound Apron + Concrete Equipment Pad */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[17.4, 0.16, 13.2]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>
      <mesh position={[0.4, 0.22, 0]} receiveShadow>
        <boxGeometry args={[15.8, 0.24, 11.4]} />
        <meshStandardMaterial color="#64748B" roughness={0.92} />
      </mesh>

      {/* Low Perimeter Wire-Mesh Security Fence */}
      {[
        [-8.6, 0, 13.0, 0],
        [8.6, 0, 13.0, 0],
        [0, -6.5, 17.2, Math.PI / 2],
        [0, 6.5, 17.2, Math.PI / 2],
      ].map(([fx, fz, len, ry], i) => (
        <mesh key={i} position={[fx, 0.9, fz]} rotation={[0, ry, 0]}>
          <boxGeometry args={[0.06, 1.6, len]} />
          <meshStandardMaterial color="#64748B" transparent opacity={0.36} metalness={0.6} roughness={0.4} />
        </mesh>
      ))}

      {/* Two Parallel Rows of 3 White Corrugated ISO Battery Containers */}
      {rowOffsetsZ.map((rz, ri) =>
        colOffsetsX.map((cx, ci) => {
          const isCutawayBay = ri === 1 && ci === 1;
          return (
            <group key={`bess_${ri}_${ci}`} position={[cx, 0.34, rz]}>
              {isCutawayBay ? (
                <>
                  {/* Glazed Cutaway Inspection Container exposing live LiFePO4 battery racks */}
                  <mesh position={[0, 1.3, -1.08]} castShadow>
                    <boxGeometry args={[3.9, 2.6, 0.22]} />
                    <primitive object={containerMat} attach="material" />
                  </mesh>
                  <mesh position={[0, 2.48, 0]} castShadow>
                    <boxGeometry args={[3.9, 0.24, 2.4]} />
                    <primitive object={containerMat} attach="material" />
                  </mesh>
                  {[-0.95, 0, 0.95].map((rx, rxi) => (
                    <mesh key={rxi} position={[rx, 1.2, 0.05]} castShadow>
                      <boxGeometry args={[0.55, 2.0, 1.25]} />
                      <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.5} />
                    </mesh>
                  ))}
                  <mesh position={[1.6, 0.9, 0.65]}>
                    <cylinderGeometry args={[0.14, 0.14, 1.35, 10]} />
                    <meshStandardMaterial color="#DC2626" roughness={0.35} />
                  </mesh>
                  <mesh position={[0, 1.3, 1.18]}>
                    <planeGeometry args={[3.5, 2.15]} />
                    <meshStandardMaterial color="#93C5FD" transparent opacity={0.22} roughness={0.1} metalness={0.4} />
                  </mesh>
                </>
              ) : (
                <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
                  <boxGeometry args={[3.9, 2.6, 2.4]} />
                  <primitive object={containerMat} attach="material" />
                </mesh>
              )}
              {/* Side Hazard & Vent Louvres */}
              <mesh position={[0, 1.35, 1.22]}>
                <boxGeometry args={[1.1, 0.48, 0.03]} />
                <meshStandardMaterial color="#334155" roughness={0.55} />
              </mesh>
              {/* Dual Rooftop HVAC Thermal Chiller Units */}
              {[-0.95, 0.95].map((hx, hi) => (
                <mesh key={hi} position={[hx, 2.86, 0]} castShadow>
                  <boxGeometry args={[1.25, 0.48, 1.45]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
              ))}
            </group>
          );
        })
      )}

      {/* Overhead Orange/Steel DC & AC Cable Tray Bridges Linking Rows to PCS */}
      {[-3.4, 1.4].map((tx, ti) => (
        <mesh key={`tray_${ti}`} position={[tx, 3.0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.12, 5.2]} />
          <meshStandardMaterial color="#EA580C" roughness={0.45} metalness={0.35} />
        </mesh>
      ))}
      <mesh position={[-0.6, 2.95, 0]} castShadow>
        <boxGeometry args={[11.4, 0.14, 0.48]} />
        <meshStandardMaterial color="#EA580C" roughness={0.45} metalness={0.35} />
      </mesh>

      {/* West-Edge Bidirectional PCS Inverter & Switchgear Skid (aligns with gen_bess_pcs at [-52.4, 2.8, 24]) */}
      <group position={[-7.2, 0.34, 0]}>
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 2.8, 4.6]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.75, 2.33]}>
          <boxGeometry args={[1.55, 0.4, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.3} />
        </mesh>
        <mesh position={[-(1.4 * (1 - socRatio)) / 2, 1.75, 2.36]}>
          <boxGeometry args={[1.4 * socRatio, 0.22, 0.04]} />
          <meshStandardMaterial color={meterColor} emissive={meterColor} emissiveIntensity={0.95} />
        </mesh>
      </group>

      {/* Corner Yellow Safety Bollards + Copper Ground Rod */}
      {[
        [-8.0, -5.8],
        [8.0, -5.8],
        [-8.0, 5.8],
        [8.0, 5.8],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.65, bz]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.9, 8]} />
          <meshStandardMaterial color="#EAB308" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[7.4, 0.72, 1.3]}>
        <boxGeometry args={[0.06, 1.05, 0.06]} />
        <primitive object={copperMat} attach="material" />
      </mesh>
    </group>
  );
};

// Lightweight parked white fleet SUV / service pickup inside Control Centre courtyard
const ServiceFleetVehicle: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  color?: string;
}> = ({ position, rotationY = 0, color = '#F8FAFC' }) => {
  const bodyMat = useMemo(
    () => getCachedStandardMaterial(`fleet_body_${color}`, { color, roughness: 0.32, metalness: 0.38 }),
    [color]
  );
  const glassMat = useMemo(
    () => getCachedStandardMaterial('veh_glass_1e293b', { color: '#1E293B', roughness: 0.14, metalness: 0.55 }),
    []
  );
  const tireMat = useMemo(
    () => getCachedStandardMaterial('veh_tire_111827', { color: '#111827', roughness: 0.85 }),
    []
  );
  const wheelGeo = useMemo(() => getSharedCylinderGeometry(0.27, 0.27, 0.2, 8), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.48, 0]} scale={[1.7, 0.54, 3.85]} geometry={UNIT_BOX_GEO} material={bodyMat} castShadow />
      <mesh position={[0, 0.96, -0.15]} scale={[1.5, 0.5, 2.15]} geometry={UNIT_BOX_GEO} material={bodyMat} />
      <mesh position={[0, 0.98, -0.15]} scale={[1.54, 0.34, 2.2]} geometry={UNIT_BOX_GEO} material={glassMat} />
      {[
        [-0.78, 0.28, 1.15],
        [0.78, 0.28, 1.15],
        [-0.78, 0.28, -1.15],
        [0.78, 0.28, -1.15],
      ].map(([wx, wy, wz], i) => (
        <mesh key={i} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]} geometry={wheelGeo} material={tireMat} />
      ))}
    </group>
  );
};

// 8. G+1 (2-Storey) Central AI Microgrid Control Station + Service Courtyard (control_centre at [-22, 0, -22], 20m x 16m compound)
export const ControlCentreModel: React.FC<{
  step: HourlySimulationStep;
  isPowered: boolean;
  gridOnline: boolean;
}> = ({ step, isPowered, gridOnline }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#F1F5F9'), []);
  const trimMat = useMemo(() => getStuccoMaterial('#CBD5E1'), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);
  const signTex = useMemo(() => getSafetySignTexture('AI-EMS CONTROL', 'SCADA & DISPATCH HQ'), []);

  const { scadaCanvas, scadaTexture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { scadaCanvas: canvas, scadaTexture: texture };
  }, []);

  const lastScadaSigRef = useRef<string>('');

  useEffect(() => {
    const demandRounded = Math.round(step.totalDemandKw);
    const pvRounded = Math.round(step.pvGenerationKw);
    const windRounded = Math.round(step.windGenerationKw);
    const socRounded = Math.round(step.batterySocPct);
    const gridRounded = Math.round(step.gridImportKw);
    const sig = `${demandRounded}|${pvRounded}|${windRounded}|${socRounded}|${gridRounded}|${
      step.gridConnected ? 1 : 0
    }|${step.networkStatus}|${step.label}`;
    if (sig === lastScadaSigRef.current) return;
    lastScadaSigRef.current = sig;

    drawScadaWallCanvas(scadaCanvas, {
      demandKw: step.totalDemandKw,
      pvKw: step.pvGenerationKw,
      windKw: step.windGenerationKw,
      socPct: step.batterySocPct,
      gridKw: step.gridImportKw,
      gridOnline: step.gridConnected,
      status: step.networkStatus,
      timeLabel: step.label,
    });
    scadaTexture.needsUpdate = true;
  }, [scadaCanvas, scadaTexture, step]);

  useEffect(() => {
    return () => {
      scadaTexture.dispose();
    };
  }, [scadaTexture]);

  return (
    <group>
      {/* Compound Gravel & Paved Courtyard Apron (19.4m x 15.4m inside 20x16 footprint) */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[19.4, 0.14, 15.4]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>
      {/* Front Paved Service Parking Courtyard */}
      <mesh position={[0, 0.15, 4.0]} receiveShadow>
        <boxGeometry args={[18.2, 0.08, 6.4]} />
        <meshStandardMaterial color="#334155" roughness={0.86} />
      </mesh>
      {/* Painted Parking Bay Stripes */}
      {[-5.5, -3.0, -0.5, 2.0].map((px, pi) => (
        <mesh key={pi} position={[px, 0.2, 4.9]}>
          <boxGeometry args={[0.1, 0.01, 3.8]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
        </mesh>
      ))}
      {/* Parked White Utility Service Fleet SUVs */}
      <ServiceFleetVehicle position={[-4.25, 0.2, 5.0]} color="#F8FAFC" />
      <ServiceFleetVehicle position={[-1.75, 0.2, 5.0]} color="#F1F5F9" />
      <ServiceFleetVehicle position={[0.75, 0.2, 5.0]} color="#E2E8F0" />

      {/* Low Concrete Perimeter Compound Wall with Open Front Entrance */}
      <mesh position={[0, 0.8, -7.6]} castShadow receiveShadow>
        <boxGeometry args={[19.4, 1.6, 0.24]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[-9.6, 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 1.6, 15.4]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[9.6, 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 1.6, 15.4]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[-6.4, 0.8, 7.6]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 1.6, 0.24]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[6.4, 0.8, 7.6]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 1.6, 0.24]} />
        <primitive object={trimMat} attach="material" />
      </mesh>

      {/* Main 2-Storey (G+1) Control Building shifted cleanly to north half (z = -2.4) */}
      <group position={[0, 0, -2.4]}>
        {/* Concrete Plinth Foundation */}
        <mesh position={[0, 0.2, 0]} receiveShadow>
          <boxGeometry args={[14.4, 0.32, 8.6]} />
          <meshStandardMaterial color="#64748B" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.4, 0]} receiveShadow>
          <boxGeometry args={[13.2, 0.08, 7.6]} />
          <meshStandardMaterial color="#1E293B" roughness={0.65} />
        </mesh>

        {/* Ground Floor Structural Walls (Cutaway Front Curtain Wall showing SCADA room) */}
        <mesh position={[0, 2.25, -3.75]} castShadow receiveShadow>
          <boxGeometry args={[13.6, 3.7, 0.32]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[-6.65, 2.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 3.7, 7.8]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[6.65, 2.25, -1.9]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 3.7, 4.0]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {[-6.65, -2.2, 2.2, 6.65].map((cx, i) => (
          <mesh key={i} position={[cx, 2.25, 3.75]} castShadow>
            <boxGeometry args={[0.32, 3.7, 0.32]} />
            <meshStandardMaterial color="#475569" roughness={0.55} />
          </mesh>
        ))}
        <mesh position={[0, 0.72, 3.75]} castShadow>
          <boxGeometry args={[13.3, 0.72, 0.28]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>

        {/* Cantilevered Entry Canopy over Ground Lobby */}
        <mesh position={[0, 3.9, 4.55]} castShadow>
          <boxGeometry args={[6.4, 0.22, 1.65]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.38} metalness={0.35} />
        </mesh>

        {/* Live SCADA Wall Screen */}
        <mesh position={[0.2, 2.4, -3.5]}>
          <boxGeometry args={[5.4, 2.45, 0.14]} />
          <meshStandardMaterial color="#0F172A" roughness={0.35} />
        </mesh>
        <mesh position={[0.2, 2.4, -3.4]}>
          <planeGeometry args={[5.1, 2.2]} />
          <meshBasicMaterial map={scadaTexture} />
        </mesh>

        {/* Operator Desks & Monitors */}
        {[-1.5, 1.7].map((dx, i) => (
          <group key={`desk_${i}`} position={[dx, 0.44, -0.65]}>
            <mesh position={[0, 0.75, 0]} castShadow>
              <boxGeometry args={[1.9, 0.08, 0.88]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.45} />
            </mesh>
            {[-0.44, 0.44].map((mx, mi) => (
              <mesh key={mi} position={[mx, 1.08, -0.18]}>
                <boxGeometry args={[0.66, 0.44, 0.05]} />
                <meshStandardMaterial color="#0EA5E9" emissive="#0284C7" emissiveIntensity={0.7} />
              </mesh>
            ))}
          </group>
        ))}

        {/* AI Dispatch Server Racks & Protection Relay Cabinets */}
        {[-4.9, -3.9].map((rx, i) => (
          <group key={`rack_${i}`} position={[rx, 1.52, -2.55]}>
            <mesh castShadow>
              <boxGeometry args={[0.8, 2.25, 0.98]} />
              <meshStandardMaterial color="#0F172A" roughness={0.38} metalness={0.55} />
            </mesh>
            {[-0.6, -0.2, 0.2, 0.6].map((ly, li) => (
              <mesh key={li} position={[0, ly, 0.5]}>
                <boxGeometry args={[0.58, 0.07, 0.03]} />
                <meshStandardMaterial
                  color={li % 2 === 0 ? '#22D3EE' : '#10B981'}
                  emissive={li % 2 === 0 ? '#22D3EE' : '#10B981'}
                  emissiveIntensity={0.85}
                />
              </mesh>
            ))}
          </group>
        ))}
        {[4.2, 5.1].map((px, i) => (
          <group key={`rel_${i}`} position={[px, 1.46, -2.4]}>
            <mesh castShadow>
              <boxGeometry args={[0.7, 2.15, 0.88]} />
              <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.5, 0.45]}>
              <boxGeometry args={[0.4, 0.16, 0.03]} />
              <meshStandardMaterial
                color={gridOnline ? '#10B981' : isPowered ? '#F59E0B' : '#EF4444'}
                emissive={gridOnline ? '#10B981' : isPowered ? '#F59E0B' : '#EF4444'}
                emissiveIntensity={0.95}
              />
            </mesh>
          </group>
        ))}

        {/* Ground-Floor Glazing */}
        <mesh position={[0, 2.45, 3.75]}>
          <planeGeometry args={[12.8, 2.8]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.14} roughness={0.08} metalness={0.35} />
        </mesh>
        <mesh position={[6.65, 2.45, 1.85]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[3.6, 2.8]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.14} roughness={0.08} metalness={0.35} />
        </mesh>

        {/* First-to-Second Floor Concrete Slab Belt */}
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.2, 0.36, 8.4]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.65} />
        </mesh>

        {/* Second Floor (G+1) Modern White Concrete + Blue Curtain-Wall Glazing */}
        <mesh position={[0, 5.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[13.6, 2.85, 7.8]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Front & Side Blue Curtain-Wall Glass Band */}
        <mesh position={[0, 5.75, 3.92]}>
          <boxGeometry args={[11.2, 1.95, 0.08]} />
          <meshStandardMaterial
            color="#0EA5E9"
            emissive={isPowered ? '#38BDF8' : '#000000'}
            emissiveIntensity={isPowered ? 0.18 : 0}
            roughness={0.12}
            metalness={0.62}
          />
        </mesh>
        {[-3.6, 0, 3.6].map((mx, mi) => (
          <mesh key={`ufm_${mi}`} position={[mx, 5.75, 3.97]}>
            <boxGeometry args={[0.16, 2.02, 0.08]} />
            <primitive object={stuccoMat} attach="material" />
          </mesh>
        ))}
        {[-6.82, 6.82].map((sx, si) => (
          <mesh key={`side_g_${si}`} position={[sx, 5.75, 0]}>
            <boxGeometry args={[0.08, 1.85, 5.6]} />
            <meshStandardMaterial
              color="#0EA5E9"
              emissive={isPowered ? '#38BDF8' : '#000000'}
              emissiveIntensity={isPowered ? 0.16 : 0}
              roughness={0.12}
              metalness={0.62}
            />
          </mesh>
        ))}

        {/* Rooftop Parapet Slab + Rooftop SCADA Lattice Comms Mast */}
        <mesh position={[0, 7.32, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.4, 0.38, 8.6]} />
          <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.35} />
        </mesh>
        <mesh position={[0, 7.72, 0]} castShadow>
          <boxGeometry args={[14.2, 0.45, 8.4]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>

        {/* Tall Rooftop SCADA Telemetry Mast + Radar Dish + Beacon */}
        <mesh position={[3.2, 9.25, -1.2]} castShadow>
          <cylinderGeometry args={[0.11, 0.18, 3.8, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        <mesh position={[3.2, 9.8, -0.85]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.68, 0.18, 0.28, 16]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh position={[3.2, 11.2, -1.2]}>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#22D3EE" emissive="#22D3EE" emissiveIntensity={1.1} />
        </mesh>

        {/* Safety Sign & Grounding */}
        <mesh position={[-4.2, 1.5, 3.92]}>
          <planeGeometry args={[1.9, 0.88]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        <mesh position={[6.82, 0.68, 2.6]}>
          <boxGeometry args={[0.06, 1.05, 0.06]} />
          <primitive object={copperMat} attach="material" />
        </mesh>
      </group>
    </group>
  );
};

// 9. Physical Smart Grid Field Sensor Hardware
export const SensorNodeModel: React.FC<{
  sensorKind: SensorKind;
  statusColor: string;
  windSpeedMs?: number;
  isPlaying?: boolean;
  speedMult?: number;
  guidedActive?: boolean;
}> = ({
  sensorKind,
  statusColor,
  windSpeedMs = 4,
  isPlaying = true,
  speedMult = 1,
  guidedActive = false,
}) => {
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const concreteMat = useMemo(() => getSpunConcretePoleMaterial(), []);
  const anemRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!isPlaying || !anemRef.current || windSpeedMs <= 0.2) return;
    const dt = Math.min(delta, 0.12);
    const rate = getVisualSpeedMultiplier(speedMult, guidedActive);
    anemRef.current.rotation.y += dt * (1.2 + windSpeedMs * 0.45) * rate;
  });

  if (sensorKind === 'weather_station') {
    return (
      <group>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <cylinderGeometry args={[0.75, 0.85, 0.12, 12]} />
          <meshStandardMaterial color="#64748B" roughness={0.9} />
        </mesh>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, i) => (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.22, 0.9, Math.sin(ang) * 0.22]}
            rotation={[Math.sin(ang) * 0.16, 0, -Math.cos(ang) * 0.16]}
            castShadow
          >
            <cylinderGeometry args={[0.03, 0.04, 1.85, 6]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 2.0, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 1.5, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        <mesh position={[0.25, 2.15, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.34, 10]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
        </mesh>
        <mesh position={[-0.25, 2.45, 0]}>
          <cylinderGeometry args={[0.12, 0.15, 0.1, 10]} />
          <meshStandardMaterial color="#0284C7" roughness={0.2} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.45, 0.12]} castShadow>
          <boxGeometry args={[0.42, 0.48, 0.24]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.82, 0]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.1} />
        </mesh>
      </group>
    );
  }

  if (sensorKind === 'wind_anemometer') {
    return (
      <group>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <cylinderGeometry args={[0.6, 0.7, 0.16, 10]} />
          <meshStandardMaterial color="#64748B" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.65, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.065, 3.15, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        <group ref={anemRef} position={[0, 3.28, 0]}>
          {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, i) => (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.015, 0.015, 0.34, 6]} />
                <primitive object={steelMat} attach="material" />
              </mesh>
              <mesh position={[0.35, 0, 0]}>
                <sphereGeometry args={[0.06, 8, 8]} />
                <meshStandardMaterial color="#0F172A" roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
        <mesh position={[0, 1.3, 0.12]} castShadow>
          <boxGeometry args={[0.38, 0.44, 0.22]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.75, 0.1]}>
          <sphereGeometry args={[0.085, 8, 8]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.1} />
        </mesh>
      </group>
    );
  }

  if (sensorKind === 'feeder_pq_monitor') {
    return (
      <group>
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.12, 2.8, 8]} />
          <primitive object={concreteMat} attach="material" />
        </mesh>
        <mesh position={[0, 1.6, 0.16]} castShadow>
          <boxGeometry args={[0.52, 0.65, 0.28]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.42} metalness={0.35} />
        </mesh>
        <mesh position={[0, 2.65, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.22, 10]} />
          <meshStandardMaterial color="#0F172A" roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.95, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.2} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[0.85, 0.16, 0.85]} />
        <meshStandardMaterial color="#64748B" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[0.16, 1.15, 0.16]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow>
        <boxGeometry args={[0.56, 0.68, 0.34]} />
        <meshStandardMaterial
          color={sensorKind === 'smart_meter' ? '#F1F5F9' : '#CBD5E1'}
          roughness={0.38}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, 1.54, 0.18]}>
        <planeGeometry args={[0.36, 0.22]} />
        <meshStandardMaterial color="#082F49" emissive="#0EA5E9" emissiveIntensity={0.45} />
      </mesh>
      <mesh position={[0.18, 2.02, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.45, 6]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[-0.16, 1.88, 0.1]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.15} />
      </mesh>
    </group>
  );
};

const spoolRackPorcelainGeoCache = new Map<number, THREE.BufferGeometry>();

function getSpoolRackPorcelainGeo(spacing: number): THREE.BufferGeometry {
  const key = Math.round(spacing * 100);
  const existing = spoolRackPorcelainGeoCache.get(key);
  if (existing) return existing;
  const merged = mergeStaticParts(
    [0, 1, 2, 3].map((idx) => ({
      cylinder: [0.036, 0.036, 0.075, 8],
      position: [0, 0.33 - idx * spacing, 0.045],
      rotation: [0, 0, Math.PI / 2],
    }))
  );
  spoolRackPorcelainGeoCache.set(key, merged);
  return merged;
}

// 10. Realistic Overhead MV (11 kV) & LV (0.4 kV) Utility Poles, Crossarms, Insulators, Multi-Wire Conductors & Service Drops
const SecondarySpoolRack: React.FC<{
  position: [number, number, number];
  steelMat: THREE.Material;
  porcelainMat: THREE.Material;
  spacing?: number;
}> = ({ position, steelMat, porcelainMat, spacing = 0.22 }) => {
  const spoolsGeo = useMemo(() => getSpoolRackPorcelainGeo(spacing), [spacing]);
  return (
    <group position={position}>
      <mesh scale={[0.075, 0.78, 0.1]} geometry={UNIT_BOX_GEO} material={steelMat} />
      <mesh geometry={spoolsGeo} material={porcelainMat} />
    </group>
  );
};

const ClickableConductorSpan: React.FC<{
  segment: DistributionSegment;
  fromNode: DistributionNode;
  toNode: DistributionNode;
  graph: DistributionNetworkGraph;
  isSelected: boolean;
  isUpstream: boolean;
  isDownstream: boolean;
  gridOnline: boolean;
  floodActive: boolean;
  onSelect: (id: string) => void;
}> = React.memo(({
  segment,
  fromNode,
  toNode,
  graph,
  isSelected,
  isUpstream,
  isDownstream,
  gridOnline,
  floodActive,
  onSelect,
}) => {
  const isHighlighted = isSelected || isUpstream || isDownstream;
  const isDeEnergized =
    (segment.voltageKv >= 10 && !gridOnline) ||
    (floodActive && segment.feederId === 'LV-F3');

  const baseRadius =
    segment.circuitKind === 'mv_3phase'
      ? graph.config.mvConductorRadiusM
      : segment.circuitKind === 'lv_3phase_neutral'
      ? graph.config.lvConductorRadiusM
      : graph.config.serviceDropRadiusM;
  const radius = isSelected ? baseRadius * 1.45 : isHighlighted ? baseRadius * 1.25 : baseRadius;

  const { phaseGeo, neutralGeo, hitCurveGeo } = useMemo(() => {
    const fromPins = getConductorAttachmentPoints(fromNode, segment.circuitKind, 'from', graph.config);
    const toPins = getConductorAttachmentPoints(toNode, segment.circuitKind, 'to', graph.config);

    const phaseTubes: THREE.BufferGeometry[] = [];
    const neutralTubes: THREE.BufferGeometry[] = [];
    const splitNeutral = !isHighlighted && segment.circuitKind !== 'mv_3phase';

    fromPins.forEach((start, idx) => {
      const pts = generateCatenaryPoints(start, toPins[idx] ?? toPins[0], segment.sagM, 8);
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const tube = new THREE.TubeGeometry(curve, 10, radius, 4, false);
      if (splitNeutral && idx === 3) {
        neutralTubes.push(tube);
      } else {
        phaseTubes.push(tube);
      }
    });

    const pGeo = phaseTubes.length > 0 ? mergeGeometries(phaseTubes, false) : null;
    for (const g of phaseTubes) g.dispose();
    const nGeo = neutralTubes.length > 0 ? mergeGeometries(neutralTubes, false) : null;
    for (const g of neutralTubes) g.dispose();

    const midStart = fromPins[Math.min(1, fromPins.length - 1)];
    const midEnd = toPins[Math.min(1, toPins.length - 1)];
    const centerPts = generateCatenaryPoints(midStart, midEnd, segment.sagM, 6);
    const curve = new THREE.CatmullRomCurve3(centerPts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const hitGeo = new THREE.TubeGeometry(curve, 6, 0.24, 4, false);

    return { phaseGeo: pGeo, neutralGeo: nGeo, hitCurveGeo: hitGeo };
  }, [fromNode, toNode, segment, graph.config, radius, isHighlighted]);

  useEffect(() => {
    return () => {
      phaseGeo?.dispose();
      neutralGeo?.dispose();
      hitCurveGeo.dispose();
    };
  }, [phaseGeo, neutralGeo, hitCurveGeo]);

  const phaseColor = isSelected
    ? '#F59E0B'
    : isUpstream
    ? '#38BDF8'
    : isDownstream
    ? '#10B981'
    : segment.circuitKind === 'mv_3phase'
    ? isDeEnergized
      ? '#6E7782'
      : '#AEB8C4'
    : segment.circuitKind === 'lv_3phase_neutral'
    ? isDeEnergized
      ? '#3B424D'
      : '#232933'
    : '#1E293B';

  const neutralColor = segment.circuitKind === 'lv_3phase_neutral' ? '#7B8794' : '#64748B';
  const isMetallic = segment.circuitKind === 'mv_3phase';
  const emissiveHex = isHighlighted ? phaseColor : '#000000';
  const emissiveInt = isSelected ? 0.25 : isHighlighted ? 0.12 : 0;

  const phaseMat = useMemo(
    () =>
      getCachedStandardMaterial(
        `span_p_${phaseColor}_${emissiveHex}_${emissiveInt.toFixed(2)}_${isMetallic ? 1 : 0}`,
        {
          color: phaseColor,
          emissive: emissiveHex,
          emissiveIntensity: emissiveInt,
          metalness: isMetallic ? 0.72 : 0.22,
          roughness: isMetallic ? 0.32 : 0.68,
        }
      ),
    [phaseColor, emissiveHex, emissiveInt, isMetallic]
  );

  const neutralMat = useMemo(
    () =>
      getCachedStandardMaterial(`span_n_${neutralColor}`, {
        color: neutralColor,
        metalness: 0.72,
        roughness: 0.32,
      }),
    [neutralColor]
  );

  const hitMat = useMemo(
    () => getCachedBasicMaterial('transparent_hit', { transparent: true, opacity: 0, depthWrite: false }),
    []
  );

  return (
    <group>
      {phaseGeo && <mesh geometry={phaseGeo} material={phaseMat} />}
      {neutralGeo && <mesh geometry={neutralGeo} material={neutralMat} />}

      {/* Invisible wider raycast envelope so thin physical conductors are easy to click */}
      <mesh
        geometry={hitCurveGeo}
        material={hitMat}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(segment.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      />
    </group>
  );
});

export const OverheadDistributionNetwork: React.FC<{
  graph: DistributionNetworkGraph;
  trace: DistributionTraceResult;
  selectedId: string;
  gridOnline: boolean;
  floodActive: boolean;
  visible: boolean;
  onSelectDistributionItem: (id: string) => void;
}> = React.memo(({
  graph,
  trace,
  selectedId,
  gridOnline,
  floodActive,
  visible,
  onSelectDistributionItem,
}) => {
  const concretePoleMat = useMemo(() => getSpunConcretePoleMaterial(), []);
  const woodPoleMat = useMemo(() => getWoodPoleMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const collarMat = useMemo(
    () => getCachedStandardMaterial('pole_collar_64748b', { color: '#64748B', roughness: 0.92 }),
    []
  );
  const mvTagMat = useMemo(
    () => getCachedStandardMaterial('pole_tag_facc15', { color: '#FACC15', roughness: 0.5 }),
    []
  );
  const lvTagMat = useMemo(
    () => getCachedStandardMaterial('pole_tag_e2e8f0', { color: '#E2E8F0', roughness: 0.5 }),
    []
  );
  const hitMat = useMemo(
    () => getCachedBasicMaterial('transparent_hit', { transparent: true, opacity: 0, depthWrite: false }),
    []
  );

  const nodeById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  if (!visible) return null;

  return (
    <group>
      {/* MV 11 kV Spun-Concrete Utility Poles */}
      {graph.nodes
        .filter((n) => n.kind === 'mv_pole')
        .map((p) => {
          const isSelected = selectedId === p.id;
          const isTraced = trace.highlightedNodeIds.has(p.id);
          const isUp = trace.upstreamNodeIds.has(p.id);
          const isDown = trace.downstreamNodeIds.has(p.id);
          const ringColor = isSelected
            ? '#0EA5E9'
            : isUp
            ? '#3B82F6'
            : isDown
            ? '#10B981'
            : '#F59E0B';
          const ringMat = getCachedBasicMaterial(`ring_${ringColor}`, { color: ringColor, side: THREE.DoubleSide });

          return (
            <group
              key={p.id}
              position={p.position}
              rotation={[0, p.rotationY, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectDistributionItem(p.id);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'default';
              }}
            >
              <mesh
                position={[0, 0.12, 0]}
                geometry={getSharedCylinderGeometry(0.25, 0.31, 0.24, 8)}
                material={collarMat}
                receiveShadow
              />
              <mesh
                position={[0, graph.config.mvPoleHeightM / 2, 0]}
                geometry={getSharedCylinderGeometry(0.11, 0.175, graph.config.mvPoleHeightM, 8)}
                material={concretePoleMat}
                castShadow
              />
              <mesh
                position={[0, graph.config.mvCrossarmHeightM, 0]}
                scale={[2.15, 0.13, 0.13]}
                geometry={UNIT_BOX_GEO}
                material={steelMat}
              />
              <LatticeBar
                from={[0, graph.config.mvCrossarmHeightM - 0.58, 0.08]}
                to={[-0.58, graph.config.mvCrossarmHeightM - 0.04, 0.08]}
                thickness={0.04}
                material={steelMat}
              />
              <LatticeBar
                from={[0, graph.config.mvCrossarmHeightM - 0.58, 0.08]}
                to={[0.58, graph.config.mvCrossarmHeightM - 0.04, 0.08]}
                thickness={0.04}
                material={steelMat}
              />
              {graph.config.mvPhaseOffsetsM.map((ix, i) => (
                <PorcelainBushing
                  key={i}
                  position={[ix, graph.config.mvCrossarmHeightM + 0.06, 0]}
                  height={0.26}
                  radius={0.048}
                />
              ))}
              {p.hasDisconnectSwitch && (
                <group position={[0, graph.config.mvCrossarmHeightM - 0.65, 0.2]}>
                  <mesh scale={[1.75, 0.1, 0.12]} geometry={UNIT_BOX_GEO} material={steelMat} />
                  {graph.config.mvPhaseOffsetsM.map((sx, si) => (
                    <mesh
                      key={si}
                      position={[sx * 0.9, -0.18, 0.12]}
                      rotation={[gridOnline ? 0.12 : 0.65, 0, 0]}
                      geometry={getSharedCylinderGeometry(0.02, 0.02, 0.38, 6)}
                      material={copperMat}
                    />
                  ))}
                  <mesh
                    position={[0.2, -2.8, 0]}
                    geometry={getSharedCylinderGeometry(0.014, 0.014, 5.4, 6)}
                    material={steelMat}
                  />
                </group>
              )}
              {p.earthing && (
                <mesh
                  position={[0.19, 3.6, 0]}
                  geometry={getSharedCylinderGeometry(0.012, 0.012, 7.2, 5)}
                  material={copperMat}
                />
              )}
              {p.isAngleStay && (
                <group>
                  <mesh
                    position={[1.45, 3.75, 0]}
                    rotation={[0, 0, 0.37]}
                    geometry={getSharedCylinderGeometry(0.014, 0.014, 7.8, 5)}
                    material={steelMat}
                  />
                  <mesh position={[2.85, 0.14, 0]} scale={[0.38, 0.28, 0.38]} geometry={UNIT_BOX_GEO} material={collarMat} />
                </group>
              )}
              {p.underbuiltLv && (
                <SecondarySpoolRack
                  position={[0, graph.config.lvRackTopHeightM - 0.33, 0.2]}
                  steelMat={steelMat}
                  porcelainMat={porcelainMat}
                  spacing={graph.config.lvSpoolSpacingM}
                />
              )}
              <mesh position={[0, 2.2, 0.18]} scale={[0.28, 0.14, 0.02]} geometry={UNIT_BOX_GEO} material={mvTagMat} />
              {(isSelected || isTraced) && (
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, 0.05, 0]}
                  scale={[isSelected ? 0.78 : 0.65, isSelected ? 0.78 : 0.65, 1]}
                  geometry={UNIT_RING_32_GEO}
                  material={ringMat}
                />
              )}
              <mesh
                position={[0, 4.3, 0]}
                geometry={getSharedCylinderGeometry(0.55, 0.55, 8.6, 6)}
                material={hitMat}
              />
            </group>
          );
        })}

      {/* Standalone 0.4 kV LV Utility Poles */}
      {graph.nodes
        .filter((n) => n.kind === 'lv_pole')
        .map((p) => {
          const isSelected = selectedId === p.id;
          const isTraced = trace.highlightedNodeIds.has(p.id);
          const isUp = trace.upstreamNodeIds.has(p.id);
          const isDown = trace.downstreamNodeIds.has(p.id);
          const ringColor = isSelected
            ? '#0EA5E9'
            : isUp
            ? '#3B82F6'
            : isDown
            ? '#10B981'
            : '#F59E0B';
          const ringMat = getCachedBasicMaterial(`ring_${ringColor}`, { color: ringColor, side: THREE.DoubleSide });

          return (
            <group
              key={p.id}
              position={p.position}
              rotation={[0, p.rotationY, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectDistributionItem(p.id);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'default';
              }}
            >
              <mesh
                position={[0, 0.09, 0]}
                geometry={getSharedCylinderGeometry(0.19, 0.23, 0.18, 8)}
                material={collarMat}
                receiveShadow
              />
              <mesh
                position={[0, graph.config.lvPoleHeightM / 2, 0]}
                geometry={getSharedCylinderGeometry(0.085, 0.125, graph.config.lvPoleHeightM, 7)}
                material={woodPoleMat}
                castShadow
              />
              <SecondarySpoolRack
                position={[0, graph.config.lvRackTopHeightM - 0.33, 0.14]}
                steelMat={steelMat}
                porcelainMat={porcelainMat}
                spacing={graph.config.lvSpoolSpacingM}
              />
              <mesh position={[0, 1.9, 0.12]} scale={[0.22, 0.12, 0.02]} geometry={UNIT_BOX_GEO} material={lvTagMat} />
              {(isSelected || isTraced) && (
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, 0.05, 0]}
                  scale={[isSelected ? 0.68 : 0.56, isSelected ? 0.68 : 0.56, 1]}
                  geometry={UNIT_RING_32_GEO}
                  material={ringMat}
                />
              )}
              <mesh
                position={[0, 3.1, 0]}
                geometry={getSharedCylinderGeometry(0.45, 0.45, 6.2, 6)}
                material={hitMat}
              />
            </group>
          );
        })}

      {/* Individual Multi-Wire 11 kV, 0.4 kV, and Orthogonal Service Drops */}
      {graph.segments.map((seg) => {
        const fromNode = nodeById.get(seg.fromNodeId);
        const toNode = nodeById.get(seg.toNodeId);
        if (!fromNode || !toNode) return null;
        return (
          <ClickableConductorSpan
            key={seg.id}
            segment={seg}
            fromNode={fromNode}
            toNode={toNode}
            graph={graph}
            isSelected={selectedId === seg.id}
            isUpstream={trace.upstreamSegmentIds.has(seg.id)}
            isDownstream={trace.downstreamSegmentIds.has(seg.id)}
            gridOnline={gridOnline}
            floodActive={floodActive}
            onSelect={onSelectDistributionItem}
          />
        );
      })}
    </group>
  );
});
