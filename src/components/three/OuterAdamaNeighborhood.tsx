import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SITE_DIMENSIONS, SITE_ROADS, terrainHeightAt } from '../../engine/spatialLayout';
import { URBAN_BUILDINGS } from '../../engine/urbanCityLayout';

type OuterHomeArchetype =
  | 'detached_compound'
  | 'modern_villa'
  | 'traditional_2storey'
  | 'townhouse_pair'
  | 'outer_apartment';

interface OuterHomeSpec {
  x: number;
  z: number;
  y: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  archetype: OuterHomeArchetype;
  wallColor: string;
  accentColor: string;
  roofColor: string;
  gateColor: string;
  tankColor: string;
  hasCompound: boolean;
  hasWaterTank: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function hashUnit(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function overlaps2D(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  margin: number
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + margin &&
    Math.abs(az - bz) < (ad + bd) / 2 + margin
  );
}

export const OuterAdamaNeighborhood: React.FC<{
  visible: boolean;
  cityPowered: boolean;
  lightDimFactor: number;
}> = ({ visible, cityPowered, lightDimFactor }) => {
  const homes = useMemo<OuterHomeSpec[]>(() => {
    const result: OuterHomeSpec[] = [];
    const wallPalette = [
      '#EAE2D6',
      '#DDD3C4',
      '#D6C4AD',
      '#E8DFD1',
      '#DFD2C0',
      '#DCE2E6',
      '#F1EBE1',
      '#D4C3AD',
    ];
    const accentPalette = ['#9A3412', '#0F766E', '#475569', '#B45309', '#1E3A8A', '#78350F'];
    const roofPalette = ['#8B4513', '#9A3412', '#475569', '#0F766E', '#7C2D12', '#334155', '#64748B'];
    const gatePalette = ['#1E3A8A', '#0F766E', '#7C2D12', '#374151', '#B45309'];

    const rowMin = SITE_DIMENSIONS.hvCorridorCenterX - SITE_DIMENSIONS.hvRowHalfWidthM - 4;
    const rowMax = SITE_DIMENSIONS.hvCorridorCenterX + SITE_DIMENSIONS.hvRowHalfWidthM + 4;

    // Structured outer grid blocks + semi-organic Rift-Valley hillside residential terraces
    const candidates: { x: number; z: number; rot: number; zoneBias: 'urban' | 'suburban' }[] = [];

    // 1. Far West Outer Residential Sector (X in [-365 .. -282], Z in [-190 .. +185])
    for (let gx = -360; gx <= -284; gx += 22) {
      for (let gz = -182; gz <= 182; gz += 20) {
        if (Math.abs(gz) < 12 || Math.abs(gz + 156) < 10 || Math.abs(gz - 149) < 10) continue;
        candidates.push({ x: gx, z: gz, rot: Math.PI / 2, zoneBias: gx > -320 ? 'urban' : 'suburban' });
      }
    }

    // 2. South Outer Transit & Residential Belt (X in [-270 .. +290], Z in [208 .. 284])
    for (let gz = 208; gz <= 282; gz += 22) {
      for (let gx = -265; gx <= 285; gx += 22) {
        candidates.push({ x: gx, z: gz, rot: gz < 235 ? Math.PI : 0, zoneBias: gz < 238 ? 'urban' : 'suburban' });
      }
    }

    // 3. North Outer Kebele & Foothill Terrace Homes (X in [-270 .. +330], Z in [-292 .. -226])
    for (let gz = -288; gz <= -228; gz += 22) {
      for (let gx = -265; gx <= 325; gx += 23) {
        candidates.push({ x: gx, z: gz, rot: 0, zoneBias: gz > -256 ? 'urban' : 'suburban' });
      }
    }

    // 4. Far East Beyond Stadium & Park (X in [322 .. 392], Z in [-220 .. +185])
    for (let gx = 324; gx <= 390; gx += 22) {
      for (let gz = -215; gz <= 180; gz += 21) {
        if (Math.abs(gz) < 12 || Math.abs(gz + 156) < 10 || Math.abs(gz - 149) < 10) continue;
        candidates.push({ x: gx, z: gz, rot: -Math.PI / 2, zoneBias: gx < 355 ? 'urban' : 'suburban' });
      }
    }

    // 5. Mid-North & West infill blocks (clear of schools, stadium, university, clinic, market, church)
    for (let gx = -196; gx <= -142; gx += 22) {
      for (let gz = -205; gz <= -168; gz += 20) {
        candidates.push({ x: gx, z: gz, rot: 0, zoneBias: 'suburban' });
      }
    }
    for (let gx = 224; gx <= 294; gx += 22) {
      for (let gz = 86; gz <= 136; gz += 24) {
        candidates.push({ x: gx, z: gz, rot: Math.PI, zoneBias: 'urban' });
      }
    }

    candidates.forEach((cand, idx) => {
      const r1 = hashUnit(idx * 3.1 + 1);
      const r2 = hashUnit(idx * 5.7 + 2);
      const r3 = hashUnit(idx * 7.3 + 3);
      const r4 = hashUnit(idx * 11.9 + 4);

      const x = cand.x + (r1 - 0.5) * 4.5;
      const z = cand.z + (r2 - 0.5) * 4.0;

      // Skip inner core microgrid + inner urban zone A-D
      if (Math.abs(x) < 200 && Math.abs(z) < 163) return;
      // Keep HV corridor ROW clear
      if (x > rowMin && x < rowMax) return;

      const y = terrainHeightAt(x, z);
      if (y > 13.5) return;

      // Check local terrain flatness across footprint so homes don't float on steep cliffs
      const yMax = Math.max(
        terrainHeightAt(x - 5, z - 5),
        terrainHeightAt(x + 5, z - 5),
        terrainHeightAt(x - 5, z + 5),
        terrainHeightAt(x + 5, z + 5)
      );
      const yMin = Math.min(
        terrainHeightAt(x - 5, z - 5),
        terrainHeightAt(x + 5, z - 5),
        terrainHeightAt(x - 5, z + 5),
        terrainHeightAt(x + 5, z + 5)
      );
      if (yMax - yMin > 2.2) return;

      // Select architectural archetype based on location & deterministic variation
      let archetype: OuterHomeArchetype;
      if (cand.zoneBias === 'urban' && y < 1.2 && r3 > 0.78) {
        archetype = 'outer_apartment';
      } else if (r3 > 0.56) {
        archetype = 'modern_villa';
      } else if (r3 > 0.36) {
        archetype = 'townhouse_pair';
      } else if (r3 > 0.18) {
        archetype = 'traditional_2storey';
      } else {
        archetype = 'detached_compound';
      }

      const w =
        archetype === 'outer_apartment'
          ? 14.5 + r4 * 3.5
          : archetype === 'townhouse_pair'
          ? 13.5 + r1 * 2.5
          : archetype === 'modern_villa'
          ? 11.0 + r2 * 2.5
          : 9.0 + r4 * 2.5;
      const d =
        archetype === 'outer_apartment'
          ? 11.0 + r2 * 2.0
          : archetype === 'townhouse_pair'
          ? 9.5 + r4 * 1.8
          : archetype === 'modern_villa'
          ? 9.5 + r1 * 2.0
          : 8.0 + r2 * 2.0;
      const h =
        archetype === 'outer_apartment'
          ? 11.2 + Math.floor(r1 * 3) * 2.9 // G+3 to G+5
          : archetype === 'modern_villa'
          ? 6.4 + (r4 > 0.5 ? 2.8 : 0) // 2 or 3 storeys
          : archetype === 'townhouse_pair'
          ? 6.2 + (r2 > 0.6 ? 2.6 : 0)
          : archetype === 'traditional_2storey'
          ? 6.0
          : 3.4 + r1 * 0.6;

      const rotStep = Math.round(cand.rot / (Math.PI / 2)) * (Math.PI / 2) + (r4 - 0.5) * 0.16;
      const checkW = w + (archetype !== 'outer_apartment' ? 3.5 : 1.0);
      const checkD = d + (archetype !== 'outer_apartment' ? 3.5 : 1.0);

      // Clear of all SITE_ROADS
      for (const road of SITE_ROADS) {
        if (overlaps2D(x, z, checkW, checkD, road.x, road.z, road.width, road.length, 2.2)) {
          return;
        }
      }

      // Clear of all named URBAN_BUILDINGS
      for (const b of URBAN_BUILDINGS) {
        if (overlaps2D(x, z, checkW, checkD, b.position[0], b.position[2], b.footprint[0], b.footprint[2], 3.2)) {
          return;
        }
      }

      // Clear of previously placed outer homes
      for (const prev of result) {
        if (overlaps2D(x, z, checkW, checkD, prev.x, prev.z, prev.w + 2.5, prev.d + 2.5, 2.0)) {
          return;
        }
      }

      result.push({
        x,
        z,
        y: yMin,
        w,
        h,
        d,
        rotY: rotStep,
        archetype,
        wallColor: wallPalette[Math.floor(r1 * wallPalette.length) % wallPalette.length],
        accentColor: accentPalette[Math.floor(r2 * accentPalette.length) % accentPalette.length],
        roofColor: roofPalette[Math.floor(r3 * roofPalette.length) % roofPalette.length],
        gateColor: gatePalette[Math.floor(r4 * gatePalette.length) % gatePalette.length],
        tankColor: r2 > 0.35 ? '#0284C7' : '#1E293B',
        hasCompound: archetype === 'detached_compound' || archetype === 'modern_villa' || archetype === 'traditional_2storey',
        hasWaterTank: archetype === 'outer_apartment' || archetype === 'modern_villa' || (archetype === 'townhouse_pair' && r1 > 0.45),
      });
    });

    return result;
  }, []);

  const wallRef = useRef<THREE.InstancedMesh>(null);
  const plinthRef = useRef<THREE.InstancedMesh>(null);
  const wingRef = useRef<THREE.InstancedMesh>(null);
  const hipRoofRef = useRef<THREE.InstancedMesh>(null);
  const gableRoofRef = useRef<THREE.InstancedMesh>(null);
  const parapetRef = useRef<THREE.InstancedMesh>(null);
  const windowRef = useRef<THREE.InstancedMesh>(null);
  const compoundRef = useRef<THREE.InstancedMesh>(null);
  const courtyardPadRef = useRef<THREE.InstancedMesh>(null);
  const gateRef = useRef<THREE.InstancedMesh>(null);
  const tankRef = useRef<THREE.InstancedMesh>(null);

  const counts = useMemo(() => {
    const hipList = homes.filter((h) => h.archetype === 'detached_compound' || h.archetype === 'traditional_2storey');
    const gableList = homes.filter((h) => h.archetype === 'townhouse_pair');
    const parapetList = homes.filter((h) => h.archetype === 'outer_apartment' || h.archetype === 'modern_villa');
    const compoundList = homes.filter((h) => h.hasCompound);
    const tankList = homes.filter((h) => h.hasWaterTank);
    const totalWindows = homes.reduce((acc, h) => {
      const floors = Math.max(1, Math.round(h.h / 3.0));
      return acc + floors * 2;
    }, 0);
    return {
      hipList,
      gableList,
      parapetList,
      compoundList,
      tankList,
      totalWindows,
    };
  }, [homes]);

  useEffect(() => {
    if (
      !wallRef.current ||
      !plinthRef.current ||
      !wingRef.current ||
      !hipRoofRef.current ||
      !gableRoofRef.current ||
      !parapetRef.current ||
      !windowRef.current ||
      !compoundRef.current ||
      !courtyardPadRef.current ||
      !gateRef.current ||
      !tankRef.current
    ) {
      return;
    }

    let hipIdx = 0;
    let gableIdx = 0;
    let parapetIdx = 0;
    let compIdx = 0;
    let winIdx = 0;
    let tankIdx = 0;

    homes.forEach((b, i) => {
      const cosR = Math.cos(b.rotY);
      const sinR = Math.sin(b.rotY);

      // 1. Stone Masonry Plinth
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.position.set(b.x, b.y + 0.22, b.z);
      _dummy.scale.set(b.w + 0.35, 0.44, b.d + 0.35);
      _dummy.updateMatrix();
      plinthRef.current!.setMatrixAt(i, _dummy.matrix);

      // 2. Main Structural Stucco Body
      _dummy.position.set(b.x, b.y + 0.44 + b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      wallRef.current!.setMatrixAt(i, _dummy.matrix);
      _color.set(b.wallColor);
      wallRef.current!.setColorAt(i, _color);

      // 3. Projecting Porch / Balcony Accent Core
      const wingOffZ = b.d * 0.5 + 0.35;
      _dummy.position.set(b.x + sinR * wingOffZ, b.y + 0.44 + b.h * 0.48, b.z + cosR * wingOffZ);
      _dummy.scale.set(b.w * 0.34, b.h * 0.94, 1.05);
      _dummy.updateMatrix();
      wingRef.current!.setMatrixAt(i, _dummy.matrix);
      _color.set(b.accentColor);
      wingRef.current!.setColorAt(i, _color);

      // 4. Roof Variants
      if (b.archetype === 'detached_compound' || b.archetype === 'traditional_2storey') {
        const roofH = 1.65;
        _dummy.rotation.set(0, b.rotY + Math.PI / 4, 0);
        _dummy.position.set(b.x, b.y + 0.44 + b.h + roofH * 0.44, b.z);
        _dummy.scale.set(b.w * 1.12, roofH, b.d * 1.12);
        _dummy.updateMatrix();
        hipRoofRef.current!.setMatrixAt(hipIdx, _dummy.matrix);
        _color.set(b.roofColor);
        hipRoofRef.current!.setColorAt(hipIdx, _color);
        hipIdx++;
      } else if (b.archetype === 'townhouse_pair') {
        const roofH = 1.45;
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.position.set(b.x, b.y + 0.44 + b.h + roofH * 0.45, b.z);
        _dummy.scale.set(b.w * 1.06, roofH, b.d * 1.06);
        _dummy.updateMatrix();
        gableRoofRef.current!.setMatrixAt(gableIdx, _dummy.matrix);
        _color.set(b.roofColor);
        gableRoofRef.current!.setColorAt(gableIdx, _color);
        gableIdx++;
      } else {
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.position.set(b.x, b.y + 0.44 + b.h + 0.36, b.z);
        _dummy.scale.set(b.w + 0.3, 0.72, b.d + 0.3);
        _dummy.updateMatrix();
        parapetRef.current!.setMatrixAt(parapetIdx, _dummy.matrix);
        _color.set(b.roofColor);
        parapetRef.current!.setColorAt(parapetIdx, _color);
        parapetIdx++;
      }

      // 5. Framed Windows per floor (front & rear facade)
      const floors = Math.max(1, Math.round(b.h / 3.0));
      const fStep = b.h / floors;
      for (let fl = 0; fl < floors; fl++) {
        const wy = b.y + 0.44 + fl * fStep + fStep * 0.52;
        [-b.w * 0.3, b.w * 0.3].forEach((wxOff) => {
          const wzOff = b.d * 0.5 + 0.04;
          _dummy.rotation.set(0, b.rotY, 0);
          _dummy.position.set(
            b.x + cosR * wxOff + sinR * wzOff,
            wy,
            b.z - sinR * wxOff + cosR * wzOff
          );
          _dummy.scale.set(Math.min(2.4, b.w * 0.22), 1.15, 0.14);
          _dummy.updateMatrix();
          windowRef.current!.setMatrixAt(winIdx++, _dummy.matrix);
        });
      }

      // 6. Compound Boundary Walls (4 opaque wall segments around open yard) & Metal Gates
      if (b.hasCompound) {
        const cw = b.w + 3.2;
        const cd = b.d + 3.4;
        const wallH = 1.48;
        const wallT = 0.24;

        // Paved Courtyard Yard Floor
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.position.set(b.x, b.y + 0.06, b.z);
        _dummy.scale.set(cw, 0.12, cd);
        _dummy.updateMatrix();
        courtyardPadRef.current!.setMatrixAt(compIdx, _dummy.matrix);

        // Front wall (with gate opening center -> split or offset behind gate) & Back, Left, Right walls
        const wallSegs: [number, number, number, number][] = [
          [0, -cd * 0.5, cw, wallT], // Back wall
          [-cw * 0.5, 0, wallT, cd], // Left wall
          [cw * 0.5, 0, wallT, cd],  // Right wall
          [-cw * 0.3, cd * 0.5, cw * 0.4, wallT], // Front left wall segment
        ];
        wallSegs.forEach(([lx, lz, sw, sd], si) => {
          _dummy.rotation.set(0, b.rotY, 0);
          _dummy.position.set(
            b.x + cosR * lx + sinR * lz,
            b.y + wallH / 2,
            b.z - sinR * lx + cosR * lz
          );
          _dummy.scale.set(sw, wallH, sd);
          _dummy.updateMatrix();
          compoundRef.current!.setMatrixAt(compIdx * 4 + si, _dummy.matrix);
        });

        const gateDist = cd * 0.5 + 0.04;
        const gateOffX = cw * 0.16;
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.position.set(
          b.x + cosR * gateOffX + sinR * gateDist,
          b.y + 0.88,
          b.z - sinR * gateOffX + cosR * gateDist
        );
        _dummy.scale.set(3.2, 1.76, 0.18);
        _dummy.updateMatrix();
        gateRef.current!.setMatrixAt(compIdx, _dummy.matrix);
        _color.set(b.gateColor);
        gateRef.current!.setColorAt(compIdx, _color);
        compIdx++;
      }

      // 7. Rooftop Water Tank (Ethiopian Blue/Black Roto Tank)
      if (b.hasWaterTank) {
        _dummy.rotation.set(0, b.rotY, 0);
        const txOff = b.w * 0.24;
        const tzOff = -b.d * 0.22;
        _dummy.position.set(
          b.x + cosR * txOff + sinR * tzOff,
          b.y + 0.44 + b.h + 1.25,
          b.z - sinR * txOff + cosR * tzOff
        );
        _dummy.scale.set(1.3, 1.4, 1.3);
        _dummy.updateMatrix();
        tankRef.current!.setMatrixAt(tankIdx, _dummy.matrix);
        _color.set(b.tankColor);
        tankRef.current!.setColorAt(tankIdx, _color);
        tankIdx++;
      }
    });

    wallRef.current.instanceMatrix.needsUpdate = true;
    if (wallRef.current.instanceColor) wallRef.current.instanceColor.needsUpdate = true;
    plinthRef.current.instanceMatrix.needsUpdate = true;
    wingRef.current.instanceMatrix.needsUpdate = true;
    if (wingRef.current.instanceColor) wingRef.current.instanceColor.needsUpdate = true;
    hipRoofRef.current.instanceMatrix.needsUpdate = true;
    if (hipRoofRef.current.instanceColor) hipRoofRef.current.instanceColor.needsUpdate = true;
    gableRoofRef.current.instanceMatrix.needsUpdate = true;
    if (gableRoofRef.current.instanceColor) gableRoofRef.current.instanceColor.needsUpdate = true;
    parapetRef.current.instanceMatrix.needsUpdate = true;
    if (parapetRef.current.instanceColor) parapetRef.current.instanceColor.needsUpdate = true;
    windowRef.current.instanceMatrix.needsUpdate = true;
    compoundRef.current.instanceMatrix.needsUpdate = true;
    courtyardPadRef.current.instanceMatrix.needsUpdate = true;
    gateRef.current.instanceMatrix.needsUpdate = true;
    if (gateRef.current.instanceColor) gateRef.current.instanceColor.needsUpdate = true;
    tankRef.current.instanceMatrix.needsUpdate = true;
    if (tankRef.current.instanceColor) tankRef.current.instanceColor.needsUpdate = true;
  }, [homes]);

  if (!visible || homes.length === 0) return null;

  const winIntensity = cityPowered ? Math.max(0, lightDimFactor) * 0.9 : 0;

  return (
    <group>
      {/* Stone Masonry Plinths */}
      <instancedMesh ref={plinthRef} args={[undefined, undefined, homes.length]} receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#6B7280" roughness={0.92} />
      </instancedMesh>

      {/* Main Stucco Building Volumes */}
      <instancedMesh ref={wallRef} args={[undefined, undefined, homes.length]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.86} />
      </instancedMesh>

      {/* Secondary Projecting Stair / Porch Accent Cores */}
      <instancedMesh ref={wingRef} args={[undefined, undefined, homes.length]} castShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
      </instancedMesh>

      {/* Hipped Qorqoro Corrugated Roofs */}
      <instancedMesh ref={hipRoofRef} args={[undefined, undefined, Math.max(1, counts.hipList.length)]} castShadow frustumCulled={false}>
        <coneGeometry args={[0.74, 0.9, 4]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.68} metalness={0.22} />
      </instancedMesh>

      {/* Gable / Pitched Roofs for Townhouses */}
      <instancedMesh ref={gableRoofRef} args={[undefined, undefined, Math.max(1, counts.gableList.length)]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.02, 0.72, 0.95, 4]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.66} metalness={0.24} />
      </instancedMesh>

      {/* Parapet Concrete Roof Rims for Villas & Apartments */}
      <instancedMesh ref={parapetRef} args={[undefined, undefined, Math.max(1, counts.parapetList.length)]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.78} />
      </instancedMesh>

      {/* Glazed Windows (Night-lit ONLY when conventional city grid is energized) */}
      <instancedMesh ref={windowRef} args={[undefined, undefined, Math.max(1, counts.totalWindows)]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={winIntensity > 0.22 ? '#FDE68A' : '#0F172A'}
          emissive={cityPowered && lightDimFactor > 0.08 ? '#F59E0B' : '#000000'}
          emissiveIntensity={winIntensity}
          roughness={0.18}
          metalness={0.45}
        />
      </instancedMesh>

      {/* Paved Residential Courtyard Pads */}
      <instancedMesh ref={courtyardPadRef} args={[undefined, undefined, Math.max(1, counts.compoundList.length)]} receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#8A857C" roughness={0.94} />
      </instancedMesh>

      {/* Opaque Compound Perimeter Walls */}
      <instancedMesh ref={compoundRef} args={[undefined, undefined, Math.max(1, counts.compoundList.length * 4)]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#DED6C8" roughness={0.9} />
      </instancedMesh>

      {/* Compound Metal Gates */}
      <instancedMesh ref={gateRef} args={[undefined, undefined, Math.max(1, counts.compoundList.length)]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.5} metalness={0.45} />
      </instancedMesh>

      {/* Rooftop Water Tanks */}
      <instancedMesh ref={tankRef} args={[undefined, undefined, Math.max(1, counts.tankList.length)]} frustumCulled={false}>
        <cylinderGeometry args={[0.45, 0.45, 0.9, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.45} />
      </instancedMesh>
    </group>
  );
};
