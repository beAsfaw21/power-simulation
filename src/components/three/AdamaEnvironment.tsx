import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { ImportedGeoFeature } from '../../types/microgrid';
import {
  SITE_DIMENSIONS,
  UNDERGROUND_CABLE_TRENCHES,
  terrainHeightAt,
} from '../../engine/spatialLayout';
import { URBAN_ROUNDABOUTS } from '../../engine/urbanCityLayout';
import {
  getAsphaltMaterial,
  getCachedBasicMaterial,
  getCachedStandardMaterial,
  getCobblestoneRoadMaterial,
  getCompoundLawnMaterial,
  getConcreteSidewalkMaterial,
  getCopperMaterial,
  getLateriteSoilMaterial,
  getUnpavedLateriteMaterial,
} from './proceduralMaterials';
import { OuterAdamaNeighborhood } from './OuterAdamaNeighborhood';
import {
  GRAPHICS_QUALITY_PRESETS,
  GraphicsQualityConfig,
} from '../../utils/graphicsQuality';
import { getVisualSpeedMultiplier } from '../../utils/playbackTiming';
import { GeometryPart, mergeStaticParts } from './sharedPrimitives';

export { terrainHeightAt };

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface AdamaEnvironmentProps {
  floodActive: boolean;
  importedFeatures: ImportedGeoFeature[];
  showActualGisLayer: boolean;
  isNight: boolean;
  lightDimFactor?: number;
  windSpeedMs?: number;
  windDirectionDeg?: number;
  rainfallMmPerHr?: number;
  gridOnline: boolean;
  streetLightsPowered: boolean;
  isPlaying: boolean;
  speedMult: number;
  guidedActive?: boolean;
  undergroundView: boolean;
  showBuildings: boolean;
  showTerrain: boolean;
  qualityConfig?: GraphicsQualityConfig;
}

export const AdamaEnvironment: React.FC<AdamaEnvironmentProps> = React.memo(({
  floodActive,
  importedFeatures,
  showActualGisLayer,
  isNight,
  lightDimFactor,
  windSpeedMs = 5,
  windDirectionDeg = 115,
  rainfallMmPerHr = 0,
  gridOnline,
  streetLightsPowered,
  isPlaying,
  speedMult,
  guidedActive = false,
  undergroundView,
  showBuildings,
  showTerrain,
  qualityConfig = GRAPHICS_QUALITY_PRESETS.balanced,
}) => {
  const lateriteMat = useMemo(() => {
    const base = getLateriteSoilMaterial().clone();
    base.vertexColors = true;
    return base;
  }, []);
  const asphaltMainEW = useMemo(() => getAsphaltMaterial(64, 2), []);
  const asphaltMainNS = useMemo(() => getAsphaltMaterial(54, 2), []);
  const asphaltRing = useMemo(() => getAsphaltMaterial(52, 2), []);
  const cobbleEW = useMemo(() => getCobblestoneRoadMaterial(28, 1), []);
  const cobbleNS = useMemo(() => getCobblestoneRoadMaterial(30, 1), []);
  const cobbleLane = useMemo(() => getCobblestoneRoadMaterial(10, 1), []);
  const unpavedMat = useMemo(() => getUnpavedLateriteMaterial(), []);
  const sidewalkMat = useMemo(() => getConcreteSidewalkMaterial(), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);

  const terrainSegs = qualityConfig.terrainSegments;

  // Expanded 760m x 760m Rift-Valley terrain geometry with graded urban basin & foothills
  const terrainGeo = useMemo(() => {
    const span = SITE_DIMENSIONS.terrainSpanM;
    const geo = new THREE.PlaneGeometry(span, span, terrainSegs, terrainSegs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = terrainHeightAt(vx, vz);
      pos.setY(i, vy);

      const hFactor = Math.min(1, Math.max(0, vy / 42));
      const ridgeMist = Math.max(0, Math.min(1, (vy - 24) / 20));
      const scrubPatch =
        (Math.sin(vx * 0.045 + 1.1) * Math.cos(vz * 0.048 - 0.5) + 1) * 0.5;
      const greenMix = vy > 0.2 ? scrubPatch * 0.22 : scrubPatch * 0.11;
      const r = 0.82 - hFactor * 0.24 - greenMix * 1.05 + ridgeMist * 0.12;
      const g = 0.81 - hFactor * 0.12 + greenMix * 0.28 + ridgeMist * 0.1;
      const b = 0.70 - hFactor * 0.20 - greenMix * 0.92 + ridgeMist * 0.16;
      _color.setRGB(
        Math.min(1, Math.max(0.15, r)),
        Math.min(1, Math.max(0.18, g)),
        Math.min(1, Math.max(0.15, b))
      );
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [terrainSegs]);

  useEffect(() => {
    lateriteMat.transparent = undergroundView;
    lateriteMat.opacity = undergroundView ? 0.2 : 1;
    lateriteMat.depthWrite = !undergroundView;
    lateriteMat.needsUpdate = true;
  }, [lateriteMat, undergroundView]);

  // Wet road surface sheen when rain is active
  useEffect(() => {
    const wetness = Math.min(1, rainfallMmPerHr / 14);
    const asphaltRough = 0.88 - wetness * 0.64; // drops down to 0.24 wet reflective sheen
    const cobbleRough = 0.9 - wetness * 0.56;
    [asphaltMainEW, asphaltMainNS, asphaltRing].forEach((m) => {
      m.roughness = asphaltRough;
      m.metalness = wetness * 0.28;
    });
    [cobbleEW, cobbleNS, cobbleLane].forEach((m) => {
      m.roughness = cobbleRough;
      m.metalness = wetness * 0.2;
    });
  }, [rainfallMmPerHr, asphaltMainEW, asphaltMainNS, asphaltRing, cobbleEW, cobbleNS, cobbleLane]);

  const staticMerged = useMemo(() => {
    const sidewalkParts: GeometryPart[] = [];
    const sidewalkRects: [number, number, number, number][] = [
      [-172, 5.9, 44, 1.8], [-118, 5.9, 46, 1.8], [-35, 5.9, 60, 1.8], [31, 5.9, 52, 1.8], [84, 5.9, 34, 1.8], [160, 5.9, 62, 1.8],
      [-172, -5.9, 44, 1.8], [-118, -5.9, 46, 1.8], [-35, -5.9, 60, 1.8], [31, -5.9, 52, 1.8], [84, -5.9, 34, 1.8], [160, -5.9, 62, 1.8],
      [5.4, -138, 1.8, 42], [-5.4, -138, 1.8, 42],
      [5.4, -80, 1.8, 54], [-5.4, -80, 1.8, 54],
      [5.4, -24, 1.8, 38], [-5.4, -24, 1.8, 38],
      [5.4, 24, 1.8, 38], [-5.4, 24, 1.8, 38],
      [5.4, 72, 1.8, 38], [-5.4, 72, 1.8, 38],
      [5.4, 134, 1.8, 40], [-5.4, 134, 1.8, 40],
      [18, -116.8, 336, 1.6], [18, -107.2, 336, 1.6],
      [-74, 108.8, 126, 1.6], [68, 108.8, 108, 1.6],
      [-74, 99.2, 126, 1.6], [68, 99.2, 108, 1.6],
      [-150.8, 0, 1.6, 290], [-141.2, 0, 1.6, 290],
      [119.2, -78, 1.6, 136], [119.2, 78, 1.6, 136],
      [128.8, -78, 1.6, 136], [128.8, 78, 1.6, 136],
    ];
    for (const [sx, sz, sw, sd] of sidewalkRects) {
      sidewalkParts.push({ box: [sw, 0.16, sd], position: [sx, 0.1, sz] });
    }
    const medians: [number, number, number][] = [
      [-175.5, 0, 45], [-107.5, 0, 63], [-36, 0, 56], [32, 0, 48], [90, 0, 44], [167, 0, 62],
      [-107.5, 104, 63], [-38.5, 104, 51], [34.5, 104, 43], [92.5, 104, 49], [160.5, 104, 59],
    ];
    for (const [mx, mz, mw] of medians) {
      sidewalkParts.push({ box: [mw, 0.14, 0.88], position: [mx, 0.08, mz] });
    }
    const chX = SITE_DIMENSIONS.drainageChannelX;
    for (const bz of [0, -112, 104]) {
      sidewalkParts.push({ box: [8.4, 0.18, 10.4], position: [chX, 0.07, bz] });
    }
    for (const rb of URBAN_ROUNDABOUTS) {
      sidewalkParts.push({
        cylinder: [rb.innerRadius + 0.45, rb.innerRadius + 0.55, 0.16, 24],
        position: [rb.x, 0.13, rb.z],
      });
    }

    const lawnParts: GeometryPart[] = [];
    const verges: [number, number, number, number][] = [
      [-46, -121, 90, 2.8], [48, -121, 88, 2.8], [-46, 113.2, 74, 2.8], [56, 113.2, 84, 2.8],
      [-34, -8.8, 56, 2.2], [32, -8.8, 46, 2.2], [-34, 8.8, 56, 2.2], [32, 8.8, 46, 2.2],
    ];
    for (const [gx, gz, gw, gd] of verges) {
      lawnParts.push({ box: [gw, 0.06, gd], position: [gx, 0.03, gz] });
    }
    for (const [mx, mz, mw] of medians) {
      lawnParts.push({ box: [mw - 0.5, 0.06, 0.54], position: [mx, 0.16, mz] });
    }
    for (const rb of URBAN_ROUNDABOUTS) {
      lawnParts.push({
        cylinder: [rb.innerRadius, rb.innerRadius, 0.1, 24],
        position: [rb.x, 0.23, rb.z],
      });
    }

    const markingParts: GeometryPart[] = [];
    for (let idx = 0; idx < 32; idx++) {
      const mz = -152 + idx * 9.8;
      if (Math.abs(mz) < 7 || Math.abs(mz + 48) < 6 || Math.abs(mz - 48) < 6 || Math.abs(mz + 112) < 6 || Math.abs(mz - 104) < 13) continue;
      markingParts.push({ box: [0.2, 0.01, 4.2], position: [0, 0.075, mz] });
    }
    for (const o of [-2.8, -1.4, 0, 1.4, 2.8]) {
      markingParts.push({ box: [0.6, 0.01, 2.2], position: [o, 0.078, 6.4] });
      markingParts.push({ box: [0.6, 0.01, 2.2], position: [o, 0.078, -6.4] });
    }
    for (const oz of [-2.6, -1.3, 0, 1.3, 2.6]) {
      markingParts.push({ box: [2.1, 0.01, 0.55], position: [-13.2, 0.078, 104 + oz] });
      markingParts.push({ box: [2.1, 0.01, 0.55], position: [13.2, 0.078, 104 + oz] });
      markingParts.push({ box: [2.1, 0.01, 0.55], position: [-64.5, 0.078, 104 + oz] });
    }

    const drainageWallGeo = mergeStaticParts([
      { box: [0.55, 0.5, 230], position: [chX - 3.4, -0.04, 0] },
      { box: [0.55, 0.5, 230], position: [chX + 3.4, -0.04, 0] },
    ]);

    const roadSignCoords: [number, number][] = [
      [-6.4, 6.6], [6.4, -6.6], [-64.5, 6.6], [67.2, -6.6], [-141.0, 6.6], [119.0, -106.5],
    ];
    const signPoleGeo = mergeStaticParts(
      roadSignCoords.map(([sx, sz]) => ({ cylinder: [0.045, 0.045, 2.6, 6], position: [sx, 1.3, sz] }))
    );
    const signPlateGeo = mergeStaticParts(
      roadSignCoords.map(([sx, sz]) => ({ box: [0.62, 0.62, 0.045], position: [sx, 2.45, sz] }))
    );

    const busStops: [number, number, number][] = [
      [198.8, -48, Math.PI / 2],
      [-200.8, -32, -Math.PI / 2],
      [-38, 153.4, Math.PI],
    ];
    const busBackGeo = mergeStaticParts(
      busStops.map(([bx, bz, brot]) => ({
        box: [4.2, 2.3, 0.14],
        position: [bx - Math.sin(brot) * 0.7, 1.39, bz - Math.cos(brot) * 0.7],
        rotation: [0, brot, 0],
      }))
    );
    const busRoofGeo = mergeStaticParts(
      busStops.map(([bx, bz, brot]) => ({
        box: [4.5, 0.12, 1.8],
        position: [bx, 2.62, bz],
        rotation: [0.1, brot, 0],
      }))
    );
    const busBenchGeo = mergeStaticParts(
      busStops.map(([bx, bz, brot]) => ({
        box: [3.2, 0.12, 0.52],
        position: [bx - Math.sin(brot) * 0.3, 0.59, bz - Math.cos(brot) * 0.3],
        rotation: [0, brot, 0],
      }))
    );

    return {
      sidewalkGeo: mergeStaticParts(sidewalkParts),
      lawnGeo: mergeStaticParts(lawnParts),
      markingGeo: mergeStaticParts(markingParts),
      drainageWallGeo,
      signPoleGeo,
      signPlateGeo,
      busBackGeo,
      busRoofGeo,
      busBenchGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      lateriteMat.dispose();
      Object.values(staticMerged).forEach((g) => g.dispose());
    };
  }, [terrainGeo, lateriteMat, staticMerged]);

  // 1. Instanced Acacia & Eucalyptus Trees + Roadside Shrubs + Basalt Rocks
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyLowerRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);

  const treeCoords = useMemo<[number, number, number][]>(
    () => [
      // Core Avenue shade trees
      [-56, 0, -9.5], [-34, 0, -9.5], [-16, 0, -9.5], [16, 0, -9.5], [38, 0, -9.5], [52, 0, -9.5],
      [-56, 0, 9.5], [-34, 0, 9.5], [-16, 0, 9.5], [40, 0, 9.5], [52, 0, 9.5],
      [-9.5, 0, -34], [9.5, 0, -34], [-9.5, 0, 26], [9.5, 0, 26], [-9.5, 0, 62], [9.5, 0, 62],
      // Microgrid Campus Perimeter Green Buffers (PV, BESS, Control Centre)
      [-64, 0, 86], [-64, 0, 62], [-16, 0, 86], [-16, 0, 62],
      [-64, 0, 14], [-15, 0, 22], [-15, 0, 38],
      [-42, 0, -24], [-58, 0, -24], [-58, 0, -38], [-15, 0, -40],
      // North Ring & Zone A Apartment Boulevard Trees
      [-80, 0, -120], [-46, 0, -120], [-10, 0, -120], [42, 0, -120], [78, 0, -120], [112, 0, -120],
      [-50, 0, -104], [-18, 0, -104], [24, 0, -104], [54, 0, -104], [92, 0, -104],
      [-86, 0, -138], [-4, 0, -138], [42, 0, -138], [114, 0, -138],
      // South Ring & Zone B Real-Estate Landscaping
      [-114, 0, 114], [-96, 0, 114], [-70, 0, 114], [-44, 0, 114], [14, 0, 114], [44, 0, 114], [70, 0, 114], [96, 0, 114],
      [-118, 0, 96], [-86, 0, 96], [-54, 0, 96], [-18, 0, 96], [24, 0, 96], [52, 0, 96], [88, 0, 96],
      [-104, 0, 134], [-12, 0, 134], [16, 0, 134], [116, 0, 134],
      // West Commercial & Ordinary Neighborhood Trees
      [-154, 0, -44], [-154, 0, 44], [-154, 0, -102], [-154, 0, 102],
      [-172, 0, -104], [-172, 0, 104], [-138, 0, -40], [-138, 0, 38],
      [-194, 0, -64], [-194, 0, 0], [-194, 0, 64], [-194, 0, 112],
      // East Collector, Real-Estate & Cultural Dome Compound Groves
      [134, 0, -98], [134, 0, -52], [134, 0, 34], [134, 0, 82], [164, 0, 48], [184, 0, 48],
      [138, 0, -148], [174, 0, -148], [176, 0, -132], [138, 0, -126], [174, 0, -122], [156, 0, -163],
      [186, 0, -122], [192, 0, -148], [192, 0, 18], [192, 0, 92],
      // Green belts, Eastern Drainage Channel & Rift-Valley foothill groves (clear of HV corridor)
      [24, 0, -38], [46, 0, -24], [46, 0, 24], [116, 0, -40], [116, 0, 18], [116, 0, 68],
      [98, 0, -74], [98, 0, -28], [98, 0, 28], [98, 0, 74], [114, 0, -76], [114, 0, 88],
      [-146, 0, -162.5], [14, 0, -162.5], [82, 0, -162.5], [-44, 0, 156], [48, 0, 156], [142, 0, 156],
      [-198, 0, -168], [-164, 0, -182], [-76, 0, -176], [-32, 0, -182], [18, 0, -178], [64, 0, -182], [118, 0, -176], [172, 0, -180],
      [-212, 0, -122], [-214, 0, -68], [-212, 0, -18], [-214, 0, 34], [-212, 0, 92], [-210, 0, 146],
      [212, 0, -136], [216, 0, -88], [214, 0, -28], [212, 0, 24], [214, 0, 76], [210, 0, 132],
      [-168, 0, 172], [-112, 0, 174], [-58, 0, 174], [16, 0, 174], [84, 0, 174], [154, 0, 172],
      // Outer Stadium Boulevard, University Quad, North School & West Civic Groves
      [226, 0, -7], [254, 0, -7], [284, 0, -7], [226, 0, 7], [254, 0, 7], [284, 0, 7],
      [198, 0, -182], [198, 0, -220], [210, 0, -182], [210, 0, -220],
      [142, 0, -168], [268, 0, -168], [168, 0, -234], [240, 0, -234],
      [-64, 0, -162], [6, 0, -162], [68, 0, -162],
      [-218, 0, -86], [-218, 0, 12], [-218, 0, 86],
      [-126, 0, 187], [-14, 0, 187], [78, 0, 187], [136, 0, 187],
    ],
    []
  );

  const shrubCoords = useMemo<[number, number][]>(
    () => [
      [-32, -8.5], [-14, -8.5], [14, -8.5], [36, -8.5],
      [-32, 8.5], [18, 8.5], [42, 8.5],
      [-8.5, -20], [8.5, -20], [-8.5, 20], [8.5, 20],
      [-46, -122], [10, -122], [44, -122], [74, -122],
      [-114, 115.5], [-44, 115.5], [16, 115.5], [42, 115.5], [68, 115.5],
      [-152, -12], [-152, 12], [132, -10], [132, 10],
      [0, 100.5], [0, 107.5], [120.8, 0], [127.2, 0],
      // Raised median ornamental shrubs along Main Avenue (Z=0) & South Boulevard (Z=104)
      [-118, 0], [-92, 0], [-48, 0], [-22, 0], [22, 0], [44, 0], [84, 0], [102, 0],
      [-120, 104], [-92, 104], [-48, 104], [-26, 104], [26, 104], [46, 104], [84, 104], [104, 104],
    ],
    []
  );

  const rockCoords = useMemo<[number, number, number][]>(
    () => [
      [-212, 0, -142], [-216, 0, 74], [-208, 0, 148], [208, 0, -128],
      [214, 0, -34], [212, 0, 48], [204, 0, 142], [42, 0, -182],
      [-48, 0, -184], [-42, 0, 178], [74, 0, 182], [156, 0, -178],
    ],
    []
  );

  useEffect(() => {
    const foliageShades = ['#3B5E33', '#496E3D', '#3F6638', '#527844', '#365830'];
    if (trunkRef.current && canopyLowerRef.current && canopyTopRef.current) {
      treeCoords.forEach(([tx, , tz], i) => {
        const ty = terrainHeightAt(tx, tz);
        const s = 0.88 + ((i * 17) % 11) * 0.04;
        _dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
        _dummy.position.set(tx, ty + 1.65 * s, tz);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(tx, ty + 3.45 * s, tz);
        _dummy.scale.set(1.55 * s, 0.58 * s, 1.45 * s);
        _dummy.updateMatrix();
        canopyLowerRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(foliageShades[i % foliageShades.length]);
        canopyLowerRef.current!.setColorAt(i, _color);

        _dummy.position.set(tx + 0.35 * s, ty + 4.05 * s, tz - 0.25 * s);
        _dummy.scale.set(1.12 * s, 0.46 * s, 1.06 * s);
        _dummy.updateMatrix();
        canopyTopRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(foliageShades[(i + 2) % foliageShades.length]);
        canopyTopRef.current!.setColorAt(i, _color);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyLowerRef.current.instanceMatrix.needsUpdate = true;
      canopyTopRef.current.instanceMatrix.needsUpdate = true;
      if (canopyLowerRef.current.instanceColor) canopyLowerRef.current.instanceColor.needsUpdate = true;
      if (canopyTopRef.current.instanceColor) canopyTopRef.current.instanceColor.needsUpdate = true;
    }

    if (shrubRef.current) {
      shrubCoords.forEach(([sx, sz], i) => {
        const sy = terrainHeightAt(sx, sz);
        const sc = 0.8 + (i % 4) * 0.16;
        _dummy.rotation.set(0, i * 0.8, 0);
        _dummy.position.set(sx, sy + 0.44 * sc, sz);
        _dummy.scale.set(sc * 1.28, sc * 0.85, sc);
        _dummy.updateMatrix();
        shrubRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      shrubRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rockRef.current) {
      rockCoords.forEach(([rx, , rz], i) => {
        const ry = terrainHeightAt(rx, rz);
        const sc = 1.1 + (i % 3) * 0.65;
        _dummy.rotation.set(0.2 * i, i * 1.2, 0.1 * i);
        _dummy.position.set(rx, ry + 0.36 * sc, rz);
        _dummy.scale.set(sc * 1.5, sc * 0.8, sc * 1.2);
        _dummy.updateMatrix();
        rockRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      rockRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeCoords, shrubCoords, rockCoords]);

  // 2. Streetlights separated cleanly: Microgrid Core vs. Conventional City Streets
  const microgridLightCoords = useMemo<[number, number, number][]>(
    () => [
      [-62, -5.8, 0], [-40, -5.8, 0], [-18, -5.8, 0],
      [18, -5.8, 0], [40, -5.8, 0], [74, -5.8, 0], [96, -5.8, 0],
      [-5.5, -66, Math.PI / 2], [-5.5, -24, Math.PI / 2],
      [-5.5, 24, Math.PI / 2], [-5.5, 66, Math.PI / 2],
    ],
    []
  );
  const conventionalLightCoords = useMemo<[number, number, number][]>(
    () => [
      [-172, -5.8, 0], [-156, -5.8, 0], [148, -5.8, 0], [178, -5.8, 0],
      [-74, -107.2, 0], [-36, -107.2, 0], [20, -107.2, 0], [64, -107.2, 0], [104, -107.2, 0],
      [-74, 99.2, 0], [-36, 99.2, 0], [28, 99.2, 0], [66, 99.2, 0], [104, 99.2, 0],
      [-141.2, -74, Math.PI / 2], [-141.2, -26, Math.PI / 2], [-141.2, 26, Math.PI / 2], [-141.2, 74, Math.PI / 2],
      [119.2, -74, Math.PI / 2], [119.2, -26, Math.PI / 2], [119.2, 26, Math.PI / 2], [119.2, 74, Math.PI / 2],
      // Outer Stadium, University, West Civic & South Transit Conventional Streetlights
      [199.5, -196, Math.PI / 2], [199.5, -110, Math.PI / 2], [199.5, -45, Math.PI / 2], [199.5, 45, Math.PI / 2], [199.5, 118, Math.PI / 2],
      [226, -5.2, 0], [268, -5.2, 0], [-226, -5.8, 0], [-258, -5.8, 0],
      [-201.5, -108, Math.PI / 2], [-201.5, -36, Math.PI / 2], [-201.5, 48, Math.PI / 2], [-201.5, 114, Math.PI / 2],
      [-142, 190.2, 0], [-68, 190.2, 0], [18, 190.2, 0], [96, 190.2, 0], [164, 190.2, 0],
      [158, -240.2, 0], [238, -240.2, 0], [286, -240.2, 0],
      [-36, -210.2, 0], [36, -210.2, 0], [94, -210.2, 0],
    ],
    []
  );

  const mgPoleRef = useRef<THREE.InstancedMesh>(null);
  const mgArmRef = useRef<THREE.InstancedMesh>(null);
  const mgHeadRef = useRef<THREE.InstancedMesh>(null);
  const mgPoolRef = useRef<THREE.InstancedMesh>(null);
  const convPoleRef = useRef<THREE.InstancedMesh>(null);
  const convArmRef = useRef<THREE.InstancedMesh>(null);
  const convHeadRef = useRef<THREE.InstancedMesh>(null);
  const convPoolRef = useRef<THREE.InstancedMesh>(null);

  const puddleCoords = useMemo<[number, number, number, number][]>(
    () => [
      [-58, 3.2, 4.6, 2.2],
      [-22, -2.9, 5.2, 2.4],
      [26, 2.6, 5.8, 2.5],
      [78, -2.5, 6.2, 2.6],
      [-2.8, 42, 3.0, 5.4],
      [2.6, -42, 3.1, 5.2],
      [54, -47, 5.5, 2.4],
      [-48, 47.5, 4.8, 2.2],
      [102, 16, 4.2, 7.0],
      [102, -36, 4.4, 7.6],
    ],
    []
  );

  useEffect(() => {
    const populateLights = (
      coords: [number, number, number][],
      pole: THREE.InstancedMesh | null,
      arm: THREE.InstancedMesh | null,
      head: THREE.InstancedMesh | null,
      pool: THREE.InstancedMesh | null
    ) => {
      if (!pole || !arm || !head) return;
      coords.forEach(([lx, lz, rotY], i) => {
        _dummy.rotation.set(0, rotY, 0);
        _dummy.position.set(lx, 3.1, lz);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        pole.setMatrixAt(i, _dummy.matrix);

        const armOffX = Math.sin(rotY) * 0.7;
        const armOffZ = Math.cos(rotY) * 0.7;
        _dummy.position.set(lx + armOffX, 6.05, lz + armOffZ);
        _dummy.updateMatrix();
        arm.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(lx + armOffX * 1.7, 5.95, lz + armOffZ * 1.7);
        _dummy.updateMatrix();
        head.setMatrixAt(i, _dummy.matrix);

        if (pool) {
          _dummy.rotation.set(-Math.PI / 2, 0, 0);
          _dummy.position.set(lx + armOffX * 2.1, 0.095, lz + armOffZ * 2.1);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          pool.setMatrixAt(i, _dummy.matrix);
        }
      });
      pole.instanceMatrix.needsUpdate = true;
      arm.instanceMatrix.needsUpdate = true;
      head.instanceMatrix.needsUpdate = true;
      if (pool) pool.instanceMatrix.needsUpdate = true;
    };

    populateLights(microgridLightCoords, mgPoleRef.current, mgArmRef.current, mgHeadRef.current, mgPoolRef.current);
    populateLights(conventionalLightCoords, convPoleRef.current, convArmRef.current, convHeadRef.current, convPoolRef.current);
  }, [microgridLightCoords, conventionalLightCoords]);

  // 3. Composite Animated Ethiopian Vehicles (Anbessa/Sheger Buses, Minibus Taxis, Bajajs, Sedans, Pickups) & Articulated Pedestrians
  const vehicleBodyRef = useRef<THREE.InstancedMesh>(null);
  const vehicleCabinRef = useRef<THREE.InstancedMesh>(null);
  const vehicleGlassRef = useRef<THREE.InstancedMesh>(null);
  const vehicleWheelsRef = useRef<THREE.InstancedMesh>(null);
  const pedBodyRef = useRef<THREE.InstancedMesh>(null);
  const pedLegsRef = useRef<THREE.InstancedMesh>(null);
  const pedHeadRef = useRef<THREE.InstancedMesh>(null);

  const vehicles = useMemo(
    () => [
      // Divided Main Avenue (Z = 0) — harmonized per-lane speeds & spacing prevent overtaking/clipping
      { axis: 'x' as const, laneOffset: -2.4, roadCoord: 0, center: 0, span: 360, speed: 7.0, phase: 0, color: '#1D4ED8', length: 4.5 }, // Blue-white minibus taxi
      { axis: 'x' as const, laneOffset: 2.4, roadCoord: 0, center: 0, span: 360, speed: -6.0, phase: 110, color: '#0284C7', length: 2.5 }, // Bajaj
      { axis: 'x' as const, laneOffset: -2.4, roadCoord: 0, center: 0, span: 360, speed: 7.0, phase: 120, color: '#E2E8F0', length: 4.6 }, // White pickup
      { axis: 'x' as const, laneOffset: 2.4, roadCoord: 0, center: 0, span: 360, speed: -6.0, phase: 290, color: '#1E40AF', length: 8.6 }, // City Bus EW
      { axis: 'x' as const, laneOffset: -2.4, roadCoord: 0, center: 0, span: 360, speed: 7.0, phase: 240, color: '#CA8A04', length: 4.3 }, // Yellow-trim taxi
      // Main North-South Collector (X = 0)
      { axis: 'z' as const, laneOffset: -2.1, roadCoord: 0, center: 0, span: 290, speed: 6.0, phase: 24, color: '#1D4ED8', length: 4.3 },
      { axis: 'z' as const, laneOffset: 2.1, roadCoord: 0, center: 0, span: 290, speed: -5.5, phase: 150, color: '#0284C7', length: 2.5 },
      { axis: 'z' as const, laneOffset: -2.1, roadCoord: 0, center: 0, span: 290, speed: 6.0, phase: 170, color: '#E2E8F0', length: 4.4 },
      // North Ring Avenue (Z = -112)
      { axis: 'x' as const, laneOffset: -1.9, roadCoord: -112, center: 18, span: 300, speed: 6.0, phase: 40, color: '#1D4ED8', length: 4.4 },
      { axis: 'x' as const, laneOffset: 1.9, roadCoord: -112, center: 18, span: 300, speed: -5.8, phase: 180, color: '#475569', length: 4.1 },
      { axis: 'x' as const, laneOffset: -1.9, roadCoord: -112, center: 18, span: 300, speed: 6.0, phase: 195, color: '#1D4ED8', length: 8.4 }, // North Ring City Bus
      // South Divided Foreground Boulevard (Z = 104)
      { axis: 'x' as const, laneOffset: -2.1, roadCoord: 104, center: 18, span: 310, speed: 6.3, phase: 18, color: '#1D4ED8', length: 8.8 }, // Foreground Blue-White City Bus
      { axis: 'x' as const, laneOffset: 2.1, roadCoord: 104, center: 18, span: 310, speed: -5.6, phase: 85, color: '#CA8A04', length: 4.5 }, // Yellow-green Minibus
      { axis: 'x' as const, laneOffset: -2.1, roadCoord: 104, center: 18, span: 310, speed: 6.3, phase: 175, color: '#E2E8F0', length: 4.3 }, // White Sedan/SUV
      { axis: 'x' as const, laneOffset: 2.1, roadCoord: 104, center: 18, span: 310, speed: -5.6, phase: 190, color: '#0284C7', length: 2.5 }, // South Bajaj
      { axis: 'x' as const, laneOffset: 2.1, roadCoord: 104, center: 18, span: 310, speed: -5.6, phase: 290, color: '#0F766E', length: 4.2 }, // Green Sedan
      // West & East District Collectors & Community Streets
      { axis: 'z' as const, laneOffset: -1.8, roadCoord: -146, center: 0, span: 260, speed: 5.4, phase: 55, color: '#B45309', length: 4.0 },
      { axis: 'z' as const, laneOffset: 1.8, roadCoord: -146, center: 0, span: 260, speed: -5.1, phase: 185, color: '#E2E8F0', length: 4.4 },
      { axis: 'z' as const, laneOffset: 1.8, roadCoord: 124, center: 0, span: 260, speed: -5.6, phase: 95, color: '#1E40AF', length: 4.4 },
      { axis: 'z' as const, laneOffset: -1.8, roadCoord: 124, center: 0, span: 260, speed: 5.0, phase: 220, color: '#0284C7', length: 2.5 },
      { axis: 'x' as const, laneOffset: -1.4, roadCoord: -48, center: 15, span: 150, speed: 4.5, phase: 35, color: '#0F766E', length: 4.0 },
      { axis: 'x' as const, laneOffset: 1.4, roadCoord: 48, center: 15, span: 150, speed: -4.2, phase: 95, color: '#E2E8F0', length: 4.3 },
      // Outer East Stadium & University Boulevard + Outer West & South Transit Corridor
      { axis: 'z' as const, laneOffset: -2.0, roadCoord: 204, center: -20, span: 390, speed: 6.8, phase: 40, color: '#1D4ED8', length: 8.6 },
      { axis: 'z' as const, laneOffset: 2.0, roadCoord: 204, center: -20, span: 390, speed: -6.1, phase: 190, color: '#E2E8F0', length: 4.4 },
      { axis: 'z' as const, laneOffset: -1.8, roadCoord: -206, center: 0, span: 280, speed: 5.5, phase: 80, color: '#0284C7', length: 2.5 },
      { axis: 'x' as const, laneOffset: -1.8, roadCoord: 194, center: 0, span: 360, speed: 6.4, phase: 110, color: '#1E40AF', length: 8.4 },
      { axis: 'x' as const, laneOffset: 1.8, roadCoord: 194, center: 0, span: 360, speed: -5.6, phase: 220, color: '#CA8A04', length: 4.4 },
    ],
    []
  );

  const pedestrians = useMemo(
    () => [
      { axis: 'x' as const, side: 5.9, lineCoord: 0, speed: 1.25, phase: 18, shirt: '#B45309' },
      { axis: 'x' as const, side: -5.9, lineCoord: 0, speed: -1.1, phase: 72, shirt: '#0F766E' },
      { axis: 'x' as const, side: 6.1, lineCoord: 0, speed: 1.05, phase: 148, shirt: '#E2E8F0' },
      { axis: 'z' as const, side: 5.4, lineCoord: 0, speed: 1.15, phase: 32, shirt: '#9A3412' },
      { axis: 'z' as const, side: -5.4, lineCoord: 0, speed: -1.05, phase: 88, shirt: '#1E40AF' },
      { axis: 'x' as const, side: 4.8, lineCoord: -112, speed: 1.1, phase: 45, shirt: '#CA8A04' },
      { axis: 'x' as const, side: -4.8, lineCoord: 104, speed: -1.08, phase: 112, shirt: '#047857' },
      { axis: 'z' as const, side: -4.8, lineCoord: -146, speed: 1.12, phase: 60, shirt: '#7C2D12' },
      { axis: 'z' as const, side: 4.8, lineCoord: 124, speed: -1.02, phase: 134, shirt: '#1D4ED8' },
    ],
    []
  );

  const animTimeRef = useRef(0);

  useEffect(() => {
    if (vehicleBodyRef.current) {
      vehicles.forEach((v, i) => {
        _color.set(v.color);
        vehicleBodyRef.current!.setColorAt(i, _color);
      });
      if (vehicleBodyRef.current.instanceColor) vehicleBodyRef.current.instanceColor.needsUpdate = true;
    }
    if (pedBodyRef.current) {
      pedestrians.forEach((p, i) => {
        _color.set(p.shirt);
        pedBodyRef.current!.setColorAt(i, _color);
      });
      if (pedBodyRef.current.instanceColor) pedBodyRef.current.instanceColor.needsUpdate = true;
    }
  }, [vehicles, pedestrians]);

  const updateActors = (t: number) => {
    if (vehicleBodyRef.current && vehicleCabinRef.current && vehicleGlassRef.current && vehicleWheelsRef.current) {
      vehicles.forEach((v, i) => {
        const raw = ((v.phase + t * v.speed) % v.span + v.span) % v.span - v.span / 2;
        const vx = v.axis === 'x' ? raw + v.center : v.roadCoord + v.laneOffset;
        const vz = v.axis === 'z' ? raw + v.center : v.roadCoord + v.laneOffset;
        const rot = v.axis === 'x' ? (v.speed > 0 ? 0 : Math.PI) : v.speed > 0 ? -Math.PI / 2 : Math.PI / 2;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);

        const isBus = v.length > 7.0;
        const bodyW = isBus ? 1.82 : 1.56;
        const bodyH = isBus ? 0.85 : 0.62;
        _dummy.rotation.set(0, rot, 0);
        _dummy.position.set(vx, isBus ? 0.72 : 0.56, vz);
        _dummy.scale.set(v.length, bodyH, bodyW);
        _dummy.updateMatrix();
        vehicleBodyRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(vx, isBus ? 1.54 : 1.08, vz);
        _dummy.scale.set(isBus ? v.length * 0.94 : v.length * 0.68, isBus ? 0.86 : 0.52, isBus ? 1.76 : 1.42);
        _dummy.updateMatrix();
        vehicleCabinRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(vx, isBus ? 1.56 : 1.08, vz);
        _dummy.scale.set(isBus ? v.length * 0.95 : v.length * 0.71, isBus ? 0.52 : 0.36, isBus ? 1.79 : 1.46);
        _dummy.updateMatrix();
        vehicleGlassRef.current!.setMatrixAt(i, _dummy.matrix);

        // Front & Rear Axle Tire Pairs (2 instances per vehicle)
        const axleOff = v.length * (isBus ? 0.34 : 0.31);
        const wheelSize = isBus ? 0.74 : 0.56;
        [-axleOff, axleOff].forEach((ax, ai) => {
          const wx = vx + ax * cosR;
          const wz = vz - ax * sinR;
          _dummy.rotation.set(0, rot, 0);
          _dummy.position.set(wx, wheelSize * 0.5, wz);
          _dummy.scale.set(wheelSize, wheelSize, bodyW + 0.1);
          _dummy.updateMatrix();
          vehicleWheelsRef.current!.setMatrixAt(i * 2 + ai, _dummy.matrix);
        });
      });
      vehicleBodyRef.current.instanceMatrix.needsUpdate = true;
      vehicleCabinRef.current.instanceMatrix.needsUpdate = true;
      vehicleGlassRef.current.instanceMatrix.needsUpdate = true;
      vehicleWheelsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (pedBodyRef.current && pedLegsRef.current && pedHeadRef.current) {
      pedestrians.forEach((p, i) => {
        const span = 220;
        const raw = ((p.phase + t * p.speed) % span + span) % span - span / 2;
        const px = p.axis === 'x' ? raw : p.lineCoord + p.side;
        const pz = p.axis === 'z' ? raw : p.lineCoord + p.side;
        const bob = Math.abs(Math.sin(t * 5 + i)) * 0.04;

        _dummy.rotation.set(0, 0, 0);
        _dummy.position.set(px, 0.4 + bob * 0.4, pz);
        _dummy.scale.set(0.28, 0.72, 0.22);
        _dummy.updateMatrix();
        pedLegsRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(px, 1.04 + bob, pz);
        _dummy.scale.set(0.38, 0.62, 0.25);
        _dummy.updateMatrix();
        pedBodyRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(px, 1.54 + bob, pz);
        _dummy.scale.set(0.24, 0.24, 0.24);
        _dummy.updateMatrix();
        pedHeadRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      pedLegsRef.current.instanceMatrix.needsUpdate = true;
      pedBodyRef.current.instanceMatrix.needsUpdate = true;
      pedHeadRef.current.instanceMatrix.needsUpdate = true;
    }
  };

  const updateWindVegetation = (t: number) => {
    if (!canopyLowerRef.current || !canopyTopRef.current) return;
    const windStrength = Math.min(1.8, windSpeedMs / 10);
    if (windStrength < 0.05) return;
    const wRad = (windDirectionDeg * Math.PI) / 180;
    const dirX = -Math.sin(wRad);
    const dirZ = Math.cos(wRad);

    treeCoords.forEach(([tx, , tz], i) => {
      const ty = terrainHeightAt(tx, tz);
      const s = 0.88 + ((i * 17) % 11) * 0.04;
      const sway = (Math.sin(t * (1.8 + windStrength * 1.4) + i * 0.73) * 0.16 + 0.12) * windStrength;
      _dummy.rotation.set(dirZ * sway * 0.25, (i * 1.1) % Math.PI, -dirX * sway * 0.25);
      _dummy.position.set(tx + dirX * sway * 0.55, ty + 3.45 * s, tz + dirZ * sway * 0.55);
      _dummy.scale.set(1.55 * s, 0.58 * s, 1.45 * s);
      _dummy.updateMatrix();
      canopyLowerRef.current!.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(tx + 0.35 * s + dirX * sway * 0.82, ty + 4.05 * s, tz - 0.25 * s + dirZ * sway * 0.82);
      _dummy.scale.set(1.12 * s, 0.46 * s, 1.06 * s);
      _dummy.updateMatrix();
      canopyTopRef.current!.setMatrixAt(i, _dummy.matrix);
    });
    canopyLowerRef.current.instanceMatrix.needsUpdate = true;
    canopyTopRef.current.instanceMatrix.needsUpdate = true;

    if (shrubRef.current) {
      shrubCoords.forEach(([sx, sz], i) => {
        const sy = terrainHeightAt(sx, sz);
        const sc = 0.8 + (i % 4) * 0.16;
        const sway = Math.sin(t * 2.4 + i * 0.9) * 0.06 * windStrength;
        _dummy.rotation.set(dirZ * sway, i * 0.8, -dirX * sway);
        _dummy.position.set(sx + dirX * sway * 0.4, sy + 0.44 * sc, sz + dirZ * sway * 0.4);
        _dummy.scale.set(sc * 1.28, sc * 0.85, sc);
        _dummy.updateMatrix();
        shrubRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      shrubRef.current.instanceMatrix.needsUpdate = true;
    }
  };

  useEffect(() => {
    updateActors(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const windTimeRef = useRef(0);
  const windThrottleRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.12);
    if (!isPlaying) return;

    const visualMult = getVisualSpeedMultiplier(speedMult, guidedActive);
    animTimeRef.current += dt * visualMult;
    updateActors(animTimeRef.current);

    if (qualityConfig.enableDynamicWindSway && windSpeedMs > 1.5) {
      windThrottleRef.current += dt;
      if (windThrottleRef.current >= 0.05) {
        const stepDt = windThrottleRef.current;
        windThrottleRef.current = 0;
        windTimeRef.current += stepDt * visualMult;
        updateWindVegetation(windTimeRef.current);
      }
    }
  });

  return (
    <group>
      {/* Rift-Valley Natural Terrain */}
      {showTerrain && !undergroundView && (
        <mesh geometry={terrainGeo} receiveShadow>
          <primitive object={lateriteMat} attach="material" />
        </mesh>
      )}
      {undergroundView && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
            <planeGeometry args={[420, 360]} />
            <meshBasicMaterial color="#0F172A" transparent opacity={0.34} depthWrite={false} />
          </mesh>
          <gridHelper args={[420, 52, '#334155', '#1E293B']} position={[0, 0.02, 0]} />
        </>
      )}
      {!showTerrain && !undergroundView && (
        <gridHelper args={[420, 52, '#334155', '#1E293B']} position={[0, -0.01, 0]} />
      )}

      {/* Expanded Connected Street Grid, Sidewalks, Roundabouts, Drainage & District Roads */}
      <group visible={showTerrain && !undergroundView}>
        {/* Main East-West Arterial Asphalt Avenue (396m x 10m) */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[396, 0.06, 10.0]} />
          <primitive object={asphaltMainEW} attach="material" />
        </mesh>
        {/* Main North-South Collector Asphalt Boulevard (9m x 309m, capped by perimeter streets) */}
        <mesh position={[0, 0.035, -3.5]} receiveShadow>
          <boxGeometry args={[9.0, 0.06, 309]} />
          <primitive object={asphaltMainNS} attach="material" />
        </mesh>

        {/* North & South Urban Ring Avenues + West & East District Collectors */}
        <mesh position={[18, 0.032, -112]} receiveShadow>
          <boxGeometry args={[344, 0.06, 8.0]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[18, 0.032, 104]} receiveShadow>
          <boxGeometry args={[344, 0.06, 8.0]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[-146, 0.033, -3.5]} receiveShadow>
          <boxGeometry args={[8.0, 0.06, 309]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[124, 0.033, -3.5]} receiveShadow>
          <boxGeometry args={[8.0, 0.06, 309]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>

        {/* North & South Perimeter Collector Streets (extended across outer city districts) */}
        <mesh position={[16, 0.028, -156]} receiveShadow>
          <boxGeometry args={[592, 0.056, 6.5]} />
          <primitive object={cobbleEW} attach="material" />
        </mesh>
        <mesh position={[0, 0.028, 149]} receiveShadow>
          <boxGeometry args={[546, 0.056, 6.5]} />
          <primitive object={cobbleEW} attach="material" />
        </mesh>

        {/* Outer Adama Arterial Extensions: Stadium, University, Schools, West Civic & South Transit */}
        <mesh position={[-236, 0.03, 0]} receiveShadow>
          <boxGeometry args={[80, 0.06, 10.0]} />
          <primitive object={asphaltMainEW} attach="material" />
        </mesh>
        <mesh position={[252, 0.03, 0]} receiveShadow>
          <boxGeometry args={[112, 0.06, 9.0]} />
          <primitive object={asphaltMainEW} attach="material" />
        </mesh>
        <mesh position={[-206, 0.032, 18]} receiveShadow>
          <boxGeometry args={[7.5, 0.06, 358]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[-270, 0.026, -3.5]} receiveShadow>
          <boxGeometry args={[6.5, 0.052, 315]} />
          <primitive object={cobbleNS} attach="material" />
        </mesh>
        <mesh position={[204, 0.032, -21]} receiveShadow>
          <boxGeometry args={[8.0, 0.06, 438]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[308, 0.026, -2]} receiveShadow>
          <boxGeometry args={[6.5, 0.052, 314]} />
          <primitive object={cobbleNS} attach="material" />
        </mesh>
        <mesh position={[0, 0.031, 194]} receiveShadow>
          <boxGeometry args={[416, 0.06, 6.5]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[18, 0.027, -214]} receiveShadow>
          <boxGeometry args={[216, 0.054, 6.5]} />
          <primitive object={cobbleEW} attach="material" />
        </mesh>
        <mesh position={[-86, 0.026, -185]} receiveShadow>
          <boxGeometry args={[6.5, 0.052, 64]} />
          <primitive object={cobbleLane} attach="material" />
        </mesh>
        <mesh position={[124, 0.031, -185]} receiveShadow>
          <boxGeometry args={[8.0, 0.06, 64]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[222, 0.031, -244]} receiveShadow>
          <boxGeometry args={[186, 0.06, 6.5]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[132, 0.031, -200]} receiveShadow>
          <boxGeometry args={[6.5, 0.06, 94]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>
        <mesh position={[312, 0.031, -200]} receiveShadow>
          <boxGeometry args={[6.5, 0.06, 94]} />
          <primitive object={asphaltRing} attach="material" />
        </mesh>

        {/* Merged Concrete Sidewalks, Culvert Bridges, Boulevard Medians & Roundabout Curbs (1 draw call) */}
        <mesh geometry={staticMerged.sidewalkGeo} material={sidewalkMat} receiveShadow />

        {/* Merged Roadside Verges, Median Lawns & Roundabout Greens (1 draw call) */}
        <mesh geometry={staticMerged.lawnGeo} material={lawnMat} receiveShadow />

        {/* Merged Road Dashes & Crosswalk Markings (1 draw call) */}
        <mesh
          geometry={staticMerged.markingGeo}
          material={getCachedBasicMaterial('env_road_markings', {
            color: '#F1F5F9',
            polygonOffset: true,
            polygonOffsetFactor: -2,
          })}
        />

        {/* Merged Roadside Bus Stop Shelters & Junction Safety Signs (5 draw calls total) */}
        <mesh
          geometry={staticMerged.busBackGeo}
          material={getCachedStandardMaterial('env_bus_back', { color: '#0369A1', roughness: 0.45 })}
        />
        <mesh
          geometry={staticMerged.busRoofGeo}
          material={getCachedStandardMaterial('env_bus_roof', { color: '#1E293B', roughness: 0.45, metalness: 0.35 })}
        />
        <mesh
          geometry={staticMerged.busBenchGeo}
          material={getCachedStandardMaterial('env_bus_bench', { color: '#B45309', roughness: 0.75 })}
        />
        <mesh
          geometry={staticMerged.signPoleGeo}
          material={getCachedStandardMaterial('env_sign_pole', { color: '#94A3B8', metalness: 0.7, roughness: 0.3 })}
        />
        <mesh
          geometry={staticMerged.signPlateGeo}
          material={getCachedStandardMaterial('env_sign_plate', { color: '#DC2626', roughness: 0.4 })}
        />

        {/* Landscaped Ethiopian Urban Roundabouts (Asphalt apron + Landmark Obelisk) */}
        {URBAN_ROUNDABOUTS.map((rb) => (
          <group key={rb.id} position={[rb.x, 0.04, rb.z]}>
            <mesh receiveShadow>
              <cylinderGeometry args={[rb.outerRadius, rb.outerRadius + 0.3, 0.06, 24]} />
              <primitive object={asphaltRing} attach="material" />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <cylinderGeometry args={[0.35, 0.55, 2.6, 8]} />
              <primitive object={getCachedStandardMaterial('env_rb_pillar', { color: '#CBD5E1', roughness: 0.75 })} attach="material" />
            </mesh>
            <mesh position={[0, 2.95, 0]}>
              <sphereGeometry args={[0.42, 8, 8]} />
              <primitive object={getCachedStandardMaterial('env_rb_orb', { color: '#F59E0B', metalness: 0.65, roughness: 0.28 })} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Secondary Ethiopian Basalt Cobblestone Community Streets */}
        <mesh position={[15, 0.025, -48]} receiveShadow>
          <boxGeometry args={[174, 0.05, 7.0]} />
          <primitive object={cobbleEW} attach="material" />
        </mesh>
        <mesh position={[15, 0.025, 48]} receiveShadow>
          <boxGeometry args={[174, 0.05, 7.0]} />
          <primitive object={cobbleEW} attach="material" />
        </mesh>
        <mesh position={[-70, 0.025, 0]} receiveShadow>
          <boxGeometry args={[7.0, 0.05, 190]} />
          <primitive object={cobbleNS} attach="material" />
        </mesh>
        <mesh position={[62, 0.025, 0]} receiveShadow>
          <boxGeometry args={[7.0, 0.05, 196]} />
          <primitive object={cobbleNS} attach="material" />
        </mesh>

        {/* Residential & Real-Estate Sub-Lanes */}
        <mesh position={[-170, 0.024, -56]} receiveShadow>
          <boxGeometry args={[42, 0.048, 6.0]} />
          <primitive object={cobbleLane} attach="material" />
        </mesh>
        <mesh position={[-170, 0.024, 56]} receiveShadow>
          <boxGeometry args={[42, 0.048, 6.0]} />
          <primitive object={cobbleLane} attach="material" />
        </mesh>
        <mesh position={[158, 0.024, 54]} receiveShadow>
          <boxGeometry args={[62, 0.048, 6.5]} />
          <primitive object={cobbleLane} attach="material" />
        </mesh>
        <mesh position={[158, 0.02, -56]} receiveShadow>
          <boxGeometry args={[62, 0.04, 6.0]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>

        {/* Unpaved Laterite Substation, PV, BESS, Control & Wind Service Access Tracks */}
        <mesh position={[-85, 0.02, 46]} receiveShadow>
          <boxGeometry args={[28, 0.04, 4.2]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>
        <mesh position={[-44, 0.02, 56]} receiveShadow>
          <boxGeometry args={[4.2, 0.04, 14]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>
        <mesh position={[-57, 0.02, 24]} receiveShadow>
          <boxGeometry args={[22, 0.04, 3.8]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>
        <mesh position={[-11, 0.02, -22]} receiveShadow>
          <boxGeometry args={[14, 0.04, 3.8]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>
        <mesh position={[72, 0.02, -96]} receiveShadow>
          <boxGeometry args={[20, 0.04, 4.0]} />
          <primitive object={unpavedMat} attach="material" />
        </mesh>

        {/* Eastern Stormwater Drainage Channel (X = 106) */}
        <mesh position={[SITE_DIMENSIONS.drainageChannelX, -0.25, 0]} receiveShadow>
          <boxGeometry args={[6.4, 0.1, 230]} />
          <primitive object={getCachedStandardMaterial('env_drain_bed', { color: '#374151', roughness: 0.92 })} attach="material" />
        </mesh>
        <mesh
          geometry={staticMerged.drainageWallGeo}
          material={getCachedStandardMaterial('env_drain_wall', { color: '#9CA3AF', roughness: 0.85 })}
          receiveShadow
        />
      </group>

      {/* Rain Puddles along Urban Arterials & Drainage Shoulders */}
      {rainfallMmPerHr > 0.4 && showTerrain && !undergroundView && (
        <group>
          {puddleCoords.map(([px, pz, sx, sz], pi) => (
            <mesh
              key={`puddle_${pi}`}
              position={[px, 0.088, pz]}
              rotation={[-Math.PI / 2, 0, pi * 0.4]}
              scale={[sx * 0.5, sz * 0.5, 1]}
            >
              <circleGeometry args={[1, 14]} />
              <meshStandardMaterial
                color="#1E3A5F"
                roughness={0.08}
                metalness={0.65}
                transparent
                opacity={Math.min(0.68, 0.25 + (rainfallMmPerHr / 24) * 0.42)}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Rising Channel Water during Heavy Rain + Full Scenario G Flood Sheet */}
      {rainfallMmPerHr >= 10 && !floodActive && showTerrain && !undergroundView && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[SITE_DIMENSIONS.drainageChannelX, -0.08, 0]}>
          <planeGeometry args={[5.8, 224]} />
          <meshStandardMaterial color="#0369A1" roughness={0.12} metalness={0.45} transparent opacity={0.65} />
        </mesh>
      )}

      {/* Scenario G: Floodwater Inundation Sheet over Eastern Drainage Corridor */}
      {floodActive && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[88, 0.34, -20]}>
          <planeGeometry args={[48, 124]} />
          <meshStandardMaterial
            color="#0284C7"
            emissive="#075985"
            emissiveIntensity={0.22}
            transparent
            opacity={0.52}
            roughness={0.12}
            metalness={0.35}
          />
        </mesh>
      )}

      {/* Underground View: Buried XLPE Armored Cable Trenches & Copper Earthing Grids */}
      <group visible={undergroundView}>
        {UNDERGROUND_CABLE_TRENCHES.map((cable) => (
          <React.Fragment key={cable.id}>
            <Line points={cable.points} color={cable.color} lineWidth={5.5} />
            {cable.points.map((pt, pi) => (
              <mesh key={pi} position={[pt[0], -0.45, pt[2]]}>
                <cylinderGeometry args={[0.28, 0.28, 0.9, 10]} />
                <meshStandardMaterial color={cable.color} emissive={cable.color} emissiveIntensity={0.45} />
              </mesh>
            ))}
          </React.Fragment>
        ))}
        {[
          [-112, -0.45, 46, 22, 22],
          [-80, -0.45, 38, 6.4, 6.4],
          [-44, -0.45, 24, 11, 6.0],
          [86, -0.45, -96, 8.5, 8.5],
          [-22, -0.45, -22, 10, 8.4],
        ].map(([ex, ey, ez, ew, ed], idx) => (
          <mesh key={idx} position={[ex, ey, ez]}>
            <boxGeometry args={[ew, 0.14, ed]} />
            <primitive object={copperMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[SITE_DIMENSIONS.drainageChannelX, -0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 226, 12]} />
          <meshStandardMaterial color="#64748B" roughness={0.85} />
        </mesh>
      </group>

      {/* Instanced Ethiopian Acacia & Eucalyptus Trees + Roadside Shrubs + Basalt Rocks */}
      <group visible={showTerrain && showBuildings && !undergroundView}>
        <instancedMesh ref={trunkRef} args={[undefined, undefined, treeCoords.length]} castShadow={qualityConfig.id !== 'performance'} frustumCulled={false}>
          <cylinderGeometry args={[0.15, 0.25, 3.3, 6]} />
          <meshStandardMaterial color="#5A4231" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={canopyLowerRef} args={[undefined, undefined, treeCoords.length]} castShadow={qualityConfig.id !== 'performance'} frustumCulled={false}>
          <dodecahedronGeometry args={[1.7, 0]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.86} />
        </instancedMesh>
        <instancedMesh ref={canopyTopRef} args={[undefined, undefined, treeCoords.length]} castShadow={qualityConfig.id !== 'performance'} frustumCulled={false}>
          <dodecahedronGeometry args={[1.38, 0]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.84} />
        </instancedMesh>
        <instancedMesh ref={shrubRef} args={[undefined, undefined, shrubCoords.length]} frustumCulled={false}>
          <dodecahedronGeometry args={[0.78, 0]} />
          <meshStandardMaterial color="#4B723E" roughness={0.88} />
        </instancedMesh>
        <instancedMesh ref={rockRef} args={[undefined, undefined, rockCoords.length]} receiveShadow frustumCulled={false}>
          <dodecahedronGeometry args={[0.98, 0]} />
          <meshStandardMaterial color="#57534E" roughness={0.94} />
        </instancedMesh>
      </group>

      {/* Instanced Streetlights: Microgrid Core vs. Conventional City Streets */}
      <group visible={showTerrain && !undergroundView}>
        {(() => {
          const effDim = lightDimFactor ?? (isNight ? 1 : 0);
          const mgOn = effDim > 0.05 && streetLightsPowered;
          const convOn = effDim > 0.05 && gridOnline;
          return (
            <>
              <instancedMesh ref={mgPoleRef} args={[undefined, undefined, microgridLightCoords.length]} frustumCulled={false}>
                <cylinderGeometry args={[0.075, 0.115, 6.2, 6]} />
                <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.35} />
              </instancedMesh>
              <instancedMesh ref={mgArmRef} args={[undefined, undefined, microgridLightCoords.length]} frustumCulled={false}>
                <boxGeometry args={[0.08, 0.08, 1.4]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
              </instancedMesh>
              <instancedMesh ref={mgHeadRef} args={[undefined, undefined, microgridLightCoords.length]} frustumCulled={false}>
                <boxGeometry args={[0.34, 0.12, 0.48]} />
                <meshStandardMaterial
                  color={mgOn ? '#FEF08A' : '#CBD5E1'}
                  emissive={mgOn ? '#FBBF24' : '#000000'}
                  emissiveIntensity={mgOn ? effDim * 1.95 : 0}
                  roughness={0.3}
                />
              </instancedMesh>
              <instancedMesh
                ref={mgPoolRef}
                args={[undefined, undefined, microgridLightCoords.length]}
                visible={mgOn && effDim > 0.12}
                frustumCulled={false}
              >
                <circleGeometry args={[5.8, 12]} />
                <meshBasicMaterial
                  color="#FDE68A"
                  transparent
                  opacity={effDim * 0.22}
                  depthWrite={false}
                />
              </instancedMesh>

              {/* Conventional City Streetlights (lose power on utility outage!) */}
              <instancedMesh ref={convPoleRef} args={[undefined, undefined, conventionalLightCoords.length]} frustumCulled={false}>
                <cylinderGeometry args={[0.075, 0.115, 6.2, 6]} />
                <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.35} />
              </instancedMesh>
              <instancedMesh ref={convArmRef} args={[undefined, undefined, conventionalLightCoords.length]} frustumCulled={false}>
                <boxGeometry args={[0.08, 0.08, 1.4]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
              </instancedMesh>
              <instancedMesh ref={convHeadRef} args={[undefined, undefined, conventionalLightCoords.length]} frustumCulled={false}>
                <boxGeometry args={[0.34, 0.12, 0.48]} />
                <meshStandardMaterial
                  color={convOn ? '#FEF08A' : '#94A3B8'}
                  emissive={convOn ? '#FBBF24' : '#000000'}
                  emissiveIntensity={convOn ? effDim * 1.75 : 0}
                  roughness={0.3}
                />
              </instancedMesh>
              <instancedMesh
                ref={convPoolRef}
                args={[undefined, undefined, conventionalLightCoords.length]}
                visible={convOn && effDim > 0.12}
                frustumCulled={false}
              >
                <circleGeometry args={[5.4, 12]} />
                <meshBasicMaterial
                  color="#FDE68A"
                  transparent
                  opacity={effDim * 0.18}
                  depthWrite={false}
                />
              </instancedMesh>
            </>
          );
        })()}
      </group>

      {/* Multi-Part Architectural Outer Adama Neighborhoods */}
      <OuterAdamaNeighborhood
        visible={showTerrain && showBuildings && !undergroundView}
        cityPowered={gridOnline}
        lightDimFactor={lightDimFactor ?? (isNight ? 1 : 0)}
        enableShadows={qualityConfig.id !== 'performance'}
      />

      {/* Composite Animated Ethiopian Vehicles & Articulated Pedestrians */}
      <group visible={showTerrain && showBuildings && !undergroundView}>
        <instancedMesh ref={vehicleBodyRef} args={[undefined, undefined, vehicles.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.38} metalness={0.38} />
        </instancedMesh>
        <instancedMesh ref={vehicleCabinRef} args={[undefined, undefined, vehicles.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.32} metalness={0.28} />
        </instancedMesh>
        <instancedMesh ref={vehicleGlassRef} args={[undefined, undefined, vehicles.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#1E293B" roughness={0.14} metalness={0.55} />
        </instancedMesh>
        <instancedMesh ref={vehicleWheelsRef} args={[undefined, undefined, vehicles.length * 2]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#111827" roughness={0.85} />
        </instancedMesh>

        <instancedMesh ref={pedLegsRef} args={[undefined, undefined, pedestrians.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#1E293B" roughness={0.85} />
        </instancedMesh>
        <instancedMesh ref={pedBodyRef} args={[undefined, undefined, pedestrians.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
        </instancedMesh>
        <instancedMesh ref={pedHeadRef} args={[undefined, undefined, pedestrians.length]} frustumCulled={false}>
          <sphereGeometry args={[0.5, 6, 6]} />
          <meshStandardMaterial color="#5C3A28" roughness={0.8} />
        </instancedMesh>
      </group>

      {/* Imported QGIS / Actual GeoJSON Overlay */}
      {showActualGisLayer &&
        importedFeatures.map((feat) => {
          if (feat.polygonCoords.length < 2) return null;
          if (feat.featureType === 'road' || feat.featureType === 'boundary') {
            const pts = feat.polygonCoords.map(([px, pz]) => [px, 0.18, pz] as [number, number, number]);
            return (
              <Line
                key={feat.id}
                points={pts}
                color={feat.featureType === 'boundary' ? '#10B981' : '#34D399'}
                lineWidth={feat.featureType === 'boundary' ? 2.5 : 3.5}
                dashed={feat.featureType === 'boundary'}
              />
            );
          }
          const xs = feat.polygonCoords.map((p) => p[0]);
          const zs = feat.polygonCoords.map((p) => p[1]);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
          const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
          const bw = Math.max(2, Math.max(...xs) - Math.min(...xs));
          const bd = Math.max(2, Math.max(...zs) - Math.min(...zs));
          return (
            <mesh key={feat.id} position={[cx, feat.heightM / 2 + 0.05, cz]}>
              <boxGeometry args={[bw, feat.heightM, bd]} />
              <meshStandardMaterial color="#10B981" transparent opacity={0.38} roughness={0.4} />
            </mesh>
          );
        })}
    </group>
  );
});
