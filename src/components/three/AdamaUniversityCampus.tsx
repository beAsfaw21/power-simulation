import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RooftopPvSiteTelemetry } from '../../types/microgrid';
import { UrbanBuildingSpec } from '../../engine/urbanCityLayout';
import {
  getCachedStandardMaterial,
  getCompoundLawnMaterial,
  getConcreteTrimMaterial,
  getCorrugatedIronMaterial,
  getGalvanizedSteelMaterial,
  getPaverBlockMaterial,
  getShopSignTexture,
  getStuccoMaterial,
} from './proceduralMaterials';
import {
  GeometryPart,
  UNIT_SPHERE_8_GEO,
  getSharedBoxGeometry,
  getSharedCylinderGeometry,
  mergeStaticParts,
} from './sharedPrimitives';
import { FramedWindow, ConventionalMeterBox } from './EthiopianBuildings';
import { CompositeParkedCar } from './EthiopianUrbanDistricts';
import {
  RooftopPvAssembly,
  RooftopPvWallEquipment,
} from './RooftopPvAssembly';

const SHARED_TREE_CANOPY_GEO = new THREE.DodecahedronGeometry(1.65, 1);

const CampusWaterTank: React.FC<{
  position: [number, number, number];
  capacityLiters?: number;
}> = React.memo(({ position, capacityLiters = 5000 }) => {
  const r = capacityLiters >= 5000 ? 0.85 : 0.68;
  const h = capacityLiters >= 5000 ? 1.55 : 1.25;
  const baseGeo = getSharedBoxGeometry(r * 2.1, 0.5, r * 2.1);
  const tankGeo = getSharedCylinderGeometry(r, r, h, 12);
  const capGeo = getSharedCylinderGeometry(r * 0.45, r * 0.5, 0.14, 10);

  const baseMat = getCachedStandardMaterial('campus_tank_base', { color: '#475569', roughness: 0.65, metalness: 0.45 });
  const tankMat = getCachedStandardMaterial('campus_tank_body', { color: '#0284C7', roughness: 0.42 });
  const capMat = getCachedStandardMaterial('campus_tank_cap', { color: '#0369A1', roughness: 0.4 });

  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} geometry={baseGeo} material={baseMat} castShadow />
      <mesh position={[0, 0.5 + h / 2, 0]} geometry={tankGeo} material={tankMat} castShadow />
      <mesh position={[0, 0.5 + h + 0.08, 0]} geometry={capGeo} material={capMat} />
    </group>
  );
});

const CampusShuttleBus: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  bodyColor?: string;
}> = React.memo(({ position, rotationY = 0, bodyColor = '#1E40AF' }) => {
  const lowerGeo = getSharedBoxGeometry(8.6, 1.45, 2.25);
  const upperGeo = getSharedBoxGeometry(8.4, 0.72, 2.18);
  const glassGeo = getSharedBoxGeometry(8.46, 0.64, 2.27);
  const wheelGeo = getSharedCylinderGeometry(0.42, 0.42, 0.24, 10);

  const bodyMat = getCachedStandardMaterial(`shuttle_body_${bodyColor}`, { color: bodyColor, roughness: 0.38, metalness: 0.25 });
  const roofMat = getCachedStandardMaterial('shuttle_roof', { color: '#F8FAFC', roughness: 0.35 });
  const glassMat = getCachedStandardMaterial('shuttle_glass', { color: '#0F172A', roughness: 0.14, metalness: 0.55 });
  const wheelMat = getCachedStandardMaterial('shuttle_wheel', { color: '#111827', roughness: 0.88 });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 1.05, 0]} geometry={lowerGeo} material={bodyMat} castShadow />
      <mesh position={[0, 2.05, 0]} geometry={upperGeo} material={roofMat} />
      <mesh position={[0, 1.88, 0]} geometry={glassGeo} material={glassMat} />
      {[-2.8, 2.6].map((wx, i) => (
        <React.Fragment key={i}>
          <mesh position={[wx, 0.42, 1.08]} rotation={[Math.PI / 2, 0, 0]} geometry={wheelGeo} material={wheelMat} />
          <mesh position={[wx, 0.42, -1.08]} rotation={[Math.PI / 2, 0, 0]} geometry={wheelGeo} material={wheelMat} />
        </React.Fragment>
      ))}
    </group>
  );
});

const CampusStudentFigure: React.FC<{
  position: [number, number, number];
  shirtColor: string;
  rotationY?: number;
}> = React.memo(({ position, shirtColor, rotationY = 0 }) => {
  const legGeo = getSharedCylinderGeometry(0.06, 0.055, 0.84, 6);
  const torsoGeo = getSharedBoxGeometry(0.36, 0.58, 0.2);
  const packGeo = getSharedBoxGeometry(0.26, 0.36, 0.12);

  const pantsMat = getCachedStandardMaterial('student_pants', { color: '#1E293B', roughness: 0.85 });
  const shirtMat = getCachedStandardMaterial(`student_shirt_${shirtColor}`, { color: shirtColor, roughness: 0.78 });
  const packMat = getCachedStandardMaterial('student_pack', { color: '#334155', roughness: 0.8 });
  const headMat = getCachedStandardMaterial('student_head', { color: '#5C3A21', roughness: 0.75 });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-0.1, 0.42, 0]} geometry={legGeo} material={pantsMat} />
      <mesh position={[0.1, 0.42, 0]} geometry={legGeo} material={pantsMat} />
      <mesh position={[0, 1.12, 0]} geometry={torsoGeo} material={shirtMat} castShadow />
      <mesh position={[0, 1.15, -0.14]} geometry={packGeo} material={packMat} />
      <mesh position={[0, 1.56, 0]} scale={[0.14, 0.14, 0.14]} geometry={UNIT_SPHERE_8_GEO} material={headMat} />
    </group>
  );
});

const CampusShadeTree: React.FC<{
  position: [number, number, number];
  scale?: number;
  foliageColor?: string;
}> = React.memo(({ position, scale = 1, foliageColor = '#2F6B35' }) => {
  const trunkGeo = getSharedCylinderGeometry(0.16, 0.24, 3.2, 7);
  const trunkMat = getCachedStandardMaterial('campus_tree_trunk', { color: '#5A4231', roughness: 0.92 });
  const foliageMat = getCachedStandardMaterial(`campus_tree_leaf_${foliageColor}`, { color: foliageColor, roughness: 0.86 });

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.6, 0]} geometry={trunkGeo} material={trunkMat} castShadow />
      <mesh position={[0, 3.35, 0]} scale={[1.45, 0.65, 1.4]} geometry={SHARED_TREE_CANOPY_GEO} material={foliageMat} castShadow />
    </group>
  );
});

const CampusFenceRun: React.FC<{
  start: [number, number];
  end: [number, number];
}> = React.memo(({ start, end }) => {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const len = Math.hypot(dx, dz);
  const midX = (start[0] + end[0]) / 2;
  const midZ = (start[1] + end[1]) / 2;
  const rotY = Math.atan2(dx, dz);

  const wallMat = useMemo(
    () => getCachedStandardMaterial('campus_fence_wall', { color: '#D6CEC0', roughness: 0.86 }),
    []
  );
  const railMat = useMemo(
    () => getCachedStandardMaterial('campus_fence_rail', { color: '#1E293B', metalness: 0.55, roughness: 0.4 }),
    []
  );
  const postMat = useMemo(
    () => getCachedStandardMaterial('campus_fence_post', { color: '#94A3B8', roughness: 0.78 }),
    []
  );

  const { railGeo, postGeo } = useMemo(() => {
    const postCount = Math.max(2, Math.floor(len / 5.5) + 1);
    const rails = mergeStaticParts([
      { box: [0.1, 0.08, len], position: [0, 1.65, 0] },
      { box: [0.08, 0.06, len], position: [0, 1.28, 0] },
    ]);
    const postParts: GeometryPart[] = [];
    for (let i = 0; i < postCount; i++) {
      const pz = -len / 2 + (i / (postCount - 1)) * len;
      postParts.push({ box: [0.38, 1.84, 0.38], position: [0, 0.92, pz] });
    }
    const posts = mergeStaticParts(postParts);
    return { railGeo: rails, postGeo: posts };
  }, [len]);

  useEffect(() => {
    return () => {
      railGeo.dispose();
      postGeo.dispose();
    };
  }, [railGeo, postGeo]);

  const wallGeo = getSharedBoxGeometry(0.26, 0.9, len);

  return (
    <group position={[midX, 0, midZ]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.45, 0]} geometry={wallGeo} material={wallMat} castShadow receiveShadow />
      <mesh geometry={railGeo} material={railMat} />
      <mesh geometry={postGeo} material={postMat} castShadow />
    </group>
  );
});

// Coordinated University Campus Grounds, Archway, Quad, Walkways, Skybridge, Vehicles & Students
export const AdamaUniversityCampusGrounds: React.FC<{
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = React.memo(({ windowEmissive, windowIntensity, cityPowered }) => {
  const paverMat = useMemo(() => getPaverBlockMaterial(14, 10), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const mainSignTex = useMemo(
    () => getShopSignTexture('ADAMA UNIVERSITY · MODEL CAMPUS', '#0F172A', '#F8FAFC'),
    []
  );

  return (
    <group>
      {/* 1. WEST CAMPUS GROUNDS (x: 136.5..198.5, z: -237..-163) */}
      <mesh position={[167.5, 0.04, -200]} receiveShadow>
        <boxGeometry args={[62, 0.08, 74]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      {/* West Campus Central Green Quad between Lecture Halls & Faculty Block */}
      <mesh position={[167, 0.09, -198]} receiveShadow>
        <boxGeometry args={[48, 0.04, 11]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      {/* Paved cross-walkway across West Quad */}
      <mesh position={[167, 0.115, -198]} receiveShadow>
        <boxGeometry args={[4.6, 0.02, 12.2]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {/* West Quad Student Pergola Gazebo */}
      <group position={[154, 0.11, -198]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[6.4, 0.16, 4.4]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        {[
          [-2.8, -1.8],
          [2.8, -1.8],
          [-2.8, 1.8],
          [2.8, 1.8],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 1.45, pz]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 2.7, 8]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 2.85, 0]} castShadow>
          <boxGeometry args={[6.8, 0.16, 4.8]} />
          <meshStandardMaterial color="#B45309" roughness={0.62} />
        </mesh>
      </group>

      {/* West Campus Perimeter Fence (clear of road_outer_east at x=200 & south poles at z=-162) */}
      <CampusFenceRun start={[136.8, -236.8]} end={[198.2, -236.8]} />
      <CampusFenceRun start={[136.8, -236.8]} end={[136.8, -163.5]} />
      <CampusFenceRun start={[136.8, -163.5]} end={[160, -163.5]} />
      <CampusFenceRun start={[168, -163.5]} end={[198.2, -163.5]} />
      <CampusFenceRun start={[198.2, -236.8]} end={[198.2, -203]} />
      <CampusFenceRun start={[198.2, -193]} end={[198.2, -163.5]} />

      {/* 2. EAST CAMPUS GROUNDS (x: 209..307, z: -237..-163) */}
      <mesh position={[258, 0.04, -200]} receiveShadow>
        <boxGeometry args={[98, 0.08, 74]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      {/* Main East Campus Central Green Quad & Monument Fountain */}
      <mesh position={[256, 0.09, -198]} receiveShadow>
        <boxGeometry args={[40, 0.04, 15]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      {/* East-West & North-South Axial Promenade Walkways */}
      <mesh position={[258, 0.115, -198]} receiveShadow>
        <boxGeometry args={[92, 0.02, 4.6]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[256, 0.115, -192]} receiveShadow>
        <boxGeometry args={[6.2, 0.02, 56]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {/* Central Campus Fountain / Monument Plaza */}
      <group position={[256, 0.12, -198]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <cylinderGeometry args={[5.4, 5.6, 0.16, 24]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[3.2, 3.4, 0.48, 24]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[2.8, 2.8, 0.12, 24]} />
          <meshStandardMaterial color="#0284C7" roughness={0.14} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.95, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.65, 2.8, 6]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.45} />
        </mesh>
      </group>

      {/* Campus Multi-Sport Basketball / Volleyball Court (Northeast Quad behind Labs) */}
      <group position={[292, 0.11, -221]}>
        <mesh receiveShadow>
          <boxGeometry args={[18, 0.06, 24]} />
          <meshStandardMaterial color="#0284C7" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.035, 0]}>
          <boxGeometry args={[16, 0.01, 0.16]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
        {[-10.8, 10.8].map((bz, bi) => (
          <group key={bi} position={[0, 1.6, bz]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.07, 0.09, 3.2, 8]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
            <mesh position={[0, 1.3, bz > 0 ? -0.45 : 0.45]}>
              <boxGeometry args={[1.6, 1.0, 0.08]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
            </mesh>
          </group>
        ))}
      </group>

      {/* East Campus Perimeter Fence with Main Gate Opening at x=249..263 */}
      <CampusFenceRun start={[209.2, -236.8]} end={[306.8, -236.8]} />
      <CampusFenceRun start={[306.8, -236.8]} end={[306.8, -163.5]} />
      <CampusFenceRun start={[209.2, -236.8]} end={[209.2, -203]} />
      <CampusFenceRun start={[209.2, -193]} end={[209.2, -163.5]} />
      <CampusFenceRun start={[209.2, -163.5]} end={[249, -163.5]} />
      <CampusFenceRun start={[263, -163.5]} end={[306.8, -163.5]} />

      {/* 3. GRAND SOUTH UNIVERSITY ENTRANCE ARCHWAY & GATEHOUSE (x = 256, z = -163.5) */}
      <group position={[256, 0, -163.5]}>
        {[-6.2, 6.2].map((gx, gi) => (
          <group key={gi} position={[gx, 0, 0]}>
            <mesh position={[0, 3.1, 0]} castShadow>
              <boxGeometry args={[1.8, 6.2, 1.8]} />
              <meshStandardMaterial color="#EAE3D5" roughness={0.78} />
            </mesh>
            <mesh position={[0, 6.35, 0]} castShadow>
              <boxGeometry args={[2.15, 0.35, 2.15]} />
              <meshStandardMaterial color="#1E3A8A" roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* Security Gatehouse Booth */}
        <mesh position={[-8.6, 1.45, -1.6]} castShadow>
          <boxGeometry args={[2.8, 2.9, 2.6]} />
          <meshStandardMaterial color="#EAE3D5" roughness={0.8} />
        </mesh>
        <mesh position={[-8.6, 3.0, -1.6]} castShadow>
          <boxGeometry args={[3.2, 0.24, 3.0]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.5} />
        </mesh>
        {/* Overhead Archway Portal Beam + Double-Sided Illuminated Campus Sign */}
        <mesh position={[0, 5.45, 0]} castShadow>
          <boxGeometry args={[14.4, 1.45, 1.3]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.45} />
        </mesh>
        <mesh position={[0, 5.45, 0.68]}>
          <planeGeometry args={[11.6, 1.15]} />
          <meshBasicMaterial map={mainSignTex} />
        </mesh>
        <mesh position={[0, 5.45, -0.68]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[11.6, 1.15]} />
          <meshBasicMaterial map={mainSignTex} />
        </mesh>
        {/* Ceremonial Campus Flagpole */}
        <mesh position={[9.4, 4.5, -1.2]} castShadow>
          <cylinderGeometry args={[0.06, 0.09, 9.0, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
        <mesh position={[10.35, 8.25, -1.2]}>
          <boxGeometry args={[1.8, 1.0, 0.04]} />
          <meshStandardMaterial color="#15803D" roughness={0.65} />
        </mesh>
        <mesh position={[10.35, 8.25, -1.17]}>
          <boxGeometry args={[1.8, 0.34, 0.02]} />
          <meshStandardMaterial color="#FACC15" roughness={0.65} />
        </mesh>
      </group>

      {/* 4. PEDESTRIAN SKYBRIDGE OVERPASS LINKING WEST & EAST CAMPUS (spanning road_outer_east at x=204, z=-198) */}
      <group position={[203.7, 0, -198]}>
        {/* West & East Structural Support Towers (strictly clear of x=200..208 roadway) */}
        {[-6.2, 6.2].map((sx, si) => (
          <group key={si} position={[sx, 0, 0]}>
            <mesh position={[0, 3.2, -1.5]} castShadow>
              <boxGeometry args={[1.1, 6.4, 0.9]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            <mesh position={[0, 3.2, 1.5]} castShadow>
              <boxGeometry args={[1.1, 6.4, 0.9]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
          </group>
        ))}
        {/* Elevated Bridge Deck (y = 6.2m, clear >= 5.8m above asphalt road) */}
        <mesh position={[0, 6.1, 0]} castShadow>
          <boxGeometry args={[14.2, 0.42, 3.6]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        {/* Bridge Canopy Roof & Glazed Guardrails */}
        <mesh position={[0, 8.5, 0]} castShadow>
          <boxGeometry args={[14.4, 0.24, 3.9]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.42} metalness={0.3} />
        </mesh>
        {[-1.72, 1.72].map((gz, gi) => (
          <mesh key={gi} position={[0, 6.95, gz]}>
            <boxGeometry args={[13.8, 1.15, 0.08]} />
            <meshStandardMaterial color="#38BDF8" transparent opacity={0.48} metalness={0.5} roughness={0.18} />
          </mesh>
        ))}
      </group>

      {/* 5. CAMPUS PARKING BAY, SHUTTLE BUSES & STAFF VEHICLES (clear of gates & quads) */}
      <CampusShuttleBus position={[247, 0.08, -172]} rotationY={Math.PI / 2} bodyColor="#1E3A8A" />
      <CampusShuttleBus position={[265, 0.08, -172]} rotationY={-Math.PI / 2} bodyColor="#0369A1" />
      <CompositeParkedCar position={[244, 0.08, -183]} rotationY={0} color="#E2E8F0" />
      <CompositeParkedCar position={[268, 0.08, -183]} rotationY={0} color="#1E293B" isPickup />
      <CompositeParkedCar position={[189, 0.08, -182]} rotationY={Math.PI / 2} color="#3B82F6" />

      {/* 6. CAMPUS SHADE TREES & SOLAR PATHWAY LAMPS */}
      {[
        [141, -198],
        [189, -198],
        [216, -198],
        [236, -196],
        [276, -196],
        [244, -168],
        [268, -168],
        [301, -198],
      ].map(([tx, tz], i) => (
        <CampusShadeTree
          key={`utree_${i}`}
          position={[tx, 0.08, tz]}
          scale={0.9 + (i % 3) * 0.14}
          foliageColor={i % 2 === 0 ? '#2F6B35' : '#3E7A3B'}
        />
      ))}

      {[
        [176, -194],
        [232, -195],
        [249, -185],
        [263, -185],
        [279, -195],
        [249, -170],
        [263, -170],
      ].map(([lx, lz], i) => (
        <group key={`ulamp_${i}`} position={[lx, 0.08, lz]}>
          <mesh position={[0, 2.1, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 4.2, 8]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
          <mesh position={[0, 4.25, 0]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial
              color={cityPowered && windowIntensity > 0.1 ? '#FEF08A' : '#CBD5E1'}
              emissive={windowEmissive}
              emissiveIntensity={cityPowered ? windowIntensity * 1.4 : 0}
            />
          </mesh>
        </group>
      ))}

      {/* 7. UNIVERSITY STUDENTS WALKING ON QUADS & ENTRANCE PROMENADE */}
      {[
        { pos: [167, 0.12, -196] as [number, number, number], col: '#EF4444', ry: 0.4 },
        { pos: [168.4, 0.12, -195.4] as [number, number, number], col: '#3B82F6', ry: -0.3 },
        { pos: [252, 0.12, -194] as [number, number, number], col: '#10B981', ry: 1.2 },
        { pos: [254, 0.12, -193.5] as [number, number, number], col: '#F59E0B', ry: 0.9 },
        { pos: [259, 0.12, -191] as [number, number, number], col: '#E11D48', ry: -1.4 },
        { pos: [255, 0.12, -176] as [number, number, number], col: '#0284C7', ry: 0.1 },
        { pos: [257, 0.12, -175] as [number, number, number], col: '#F8FAFC', ry: -0.2 },
        { pos: [268, 0.12, -198] as [number, number, number], col: '#8B5CF6', ry: 1.5 },
        { pos: [204, 6.32, -198] as [number, number, number], col: '#F59E0B', ry: Math.PI / 2 },
        { pos: [202, 6.32, -198.4] as [number, number, number], col: '#06B6D4', ry: Math.PI / 2 },
      ].map((st, idx) => (
        <CampusStudentFigure key={`ust_${idx}`} position={st.pos} shirtColor={st.col} rotationY={st.ry} />
      ))}
    </group>
  );
});

// Differentiated 6-Building University Campus Router
export const AdamaUniversityBuildingModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = React.memo(({ spec, windowEmissive, windowIntensity, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor, 0.38), [spec.roofColor]);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA UNIVERSITY', spec.accentColor, '#F8FAFC'),
    [spec.shopSignText, spec.accentColor]
  );

  const [w, , d] = spec.footprint;
  const bodyW = w - 4.0;
  const bodyD = d - 4.5;

  // A. Engineering Lecture Halls (Stepped Auditorium + South-Sloped Shed Roof with 36 kWp PV)
  if (spec.id === 'edu_university_halls_w') {
    const wallH = 8.4;
    return (
      <group>
        {/* Concrete Plinth & Front Colonnade Apron */}
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[bodyW + 1.8, 0.5, bodyD + 2.4]} />
          <meshStandardMaterial color="#64748B" roughness={0.86} />
        </mesh>
        {/* Lower Front Hall + Stepped Upper Auditorium Tier */}
        <mesh position={[0, 0.5 + wallH / 2, 1.2]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, wallH, bodyD * 0.65]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[0, 0.5 + (wallH + 1.6) / 2, -bodyD * 0.2]} castShadow receiveShadow>
          <boxGeometry args={[bodyW - 2.0, wallH + 1.6, bodyD * 0.55]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        {/* Colonnade Vertical Fins across South Facade */}
        {[-18, -12, -6, 6, 12, 18].map((fx, i) => (
          <mesh key={i} position={[fx, 0.5 + wallH / 2, bodyD * 0.325 + 1.45]} castShadow>
            <boxGeometry args={[0.45, wallH, 0.65]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
        ))}
        {/* Glazed Entrance Portico & Sign */}
        <mesh position={[0, 2.4, bodyD * 0.325 + 2.1]} castShadow>
          <boxGeometry args={[10.5, 0.38, 2.8]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        <mesh position={[0, 4.0, bodyD * 0.325 + 2.1]}>
          <planeGeometry args={[10.2, 0.95]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        {[-14, -7, 7, 14].map((wx, wi) => (
          <React.Fragment key={wi}>
            <FramedWindow position={[wx, 2.8, bodyD * 0.325 + 1.23]} width={3.6} height={1.5} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            <FramedWindow position={[wx, 6.2, bodyD * 0.325 + 1.23]} width={3.6} height={1.5} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          </React.Fragment>
        ))}
        {/* Sloped South-Facing Shed Roof Slab + 2 Large Pitched-Flush PV Banks (36 kWp) */}
        <group position={[0, 10.6, -0.4]} rotation={[0.16, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[bodyW + 1.2, 0.28, bodyD + 1.8]} />
            <primitive object={roofMat} attach="material" />
          </mesh>
          {[-9.8, 9.8].map((px, pi) => (
            <RooftopPvAssembly
              key={`uni_hall_pv_${pi}`}
              position={[px, 0.145, 0.6]}
              rows={2}
              cols={5}
              panelWidth={1.85}
              panelDepth={1.24}
              mountType="pitched_flush"
              siteTelemetry={pvSiteTelemetry}
              showCombinerBox={pi === 0}
            />
          ))}
        </group>
        <RooftopPvWallEquipment position={[-bodyW / 2 - 0.04, 1.5, 1.2]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
        <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, 1.2]} rotationY={Math.PI / 2} />
      </group>
    );
  }

  // B. Central Library & Knowledge Rotunda (Cylindrical Glazed Reading Drum + 36 kWp Flat-Rack PV)
  if (spec.id === 'edu_university_library') {
    const wallH = 13.6;
    return (
      <group>
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[bodyW + 1.4, 0.5, bodyD + 2.0]} />
          <meshStandardMaterial color="#64748B" roughness={0.86} />
        </mesh>
        {/* Main G+4 Library Archive Wing */}
        <mesh position={[0, 0.5 + wallH / 2, -1.6]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, wallH, bodyD - 4.0]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Iconic Glazed Cylindrical Reading Rotunda on South Plaza */}
        <mesh position={[0, 0.5 + (wallH - 1.2) / 2, bodyD / 2 - 2.6]} castShadow>
          <cylinderGeometry args={[6.2, 6.2, wallH - 1.2, 24]} />
          <meshStandardMaterial
            color={windowIntensity > 0.25 ? '#FDE68A' : '#1E3A8A'}
            emissive={windowEmissive}
            emissiveIntensity={windowIntensity * 0.72}
            roughness={0.14}
            metalness={0.55}
          />
        </mesh>
        {/* Vertical Rotunda Mullion Fins & Ring Cornices */}
        {[0, 1, 2, 3].map((fl) => (
          <mesh key={`rot_ring_${fl}`} position={[0, 0.5 + (fl + 1) * 3.1, bodyD / 2 - 2.6]}>
            <cylinderGeometry args={[6.42, 6.42, 0.22, 24]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 0.5 + wallH - 0.65, bodyD / 2 - 2.6]} castShadow>
          <cylinderGeometry args={[6.7, 6.5, 0.5, 24]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        <mesh position={[0, 3.85, bodyD / 2 + 3.85]}>
          <planeGeometry args={[10.5, 1.0]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        {/* Flanking Floor Bands & Ribbon Windows */}
        {[0, 1, 2, 3].map((fl) => {
          const wy = 0.5 + fl * 3.25 + 1.65;
          return (
            <group key={`lib_fl_${fl}`}>
              <mesh position={[0, 0.5 + (fl + 1) * 3.25, -1.6]}>
                <boxGeometry args={[bodyW + 0.45, 0.22, bodyD - 3.55]} />
                <primitive object={trimMat} attach="material" />
              </mesh>
              {[-12.5, 12.5].map((wx, wi) => (
                <React.Fragment key={wi}>
                  <FramedWindow position={[wx, wy, bodyD / 2 - 3.58]} width={4.6} height={1.45} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                  <FramedWindow position={[wx, wy, -bodyD / 2 + 0.38]} rotationY={Math.PI} width={4.6} height={1.45} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                </React.Fragment>
              ))}
            </group>
          );
        })}
        {/* Roof Parapet & Mechanical Penthouse + 2 Large Flat-Rack PV Arrays (36 kWp) */}
        <mesh position={[0, 0.5 + wallH + 0.42, -1.6]} castShadow>
          <boxGeometry args={[bodyW + 0.3, 0.84, bodyD - 3.7]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        <mesh position={[0, 0.5 + wallH + 1.5, -4.6]} castShadow>
          <boxGeometry args={[7.0, 1.6, 4.4]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        <CampusWaterTank position={[-11.5, 0.5 + wallH + 0.84, -6.2]} capacityLiters={5000} />
        <CampusWaterTank position={[11.5, 0.5 + wallH + 0.84, -6.2]} capacityLiters={5000} />
        {[-9.2, 9.2].map((px, pi) => (
          <RooftopPvAssembly
            key={`uni_lib_pv_${pi}`}
            position={[px, 0.5 + wallH + 0.86, 2.2]}
            rows={2}
            cols={5}
            panelWidth={1.82}
            panelDepth={1.2}
            mountType="flat_rack"
            rackTiltDeg={16}
            siteTelemetry={pvSiteTelemetry}
            showCombinerBox={pi === 0}
          />
        ))}
        <RooftopPvWallEquipment position={[-bodyW / 2 - 0.04, 1.5, -1.6]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
        <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, -1.6]} rotationY={Math.PI / 2} />
      </group>
    );
  }

  // C. Administration & Senate Building (Formal Portico, Clock Tower & 24 kWp Flat-Rack PV)
  if (spec.id === 'edu_university_admin') {
    const wallH = 10.6;
    return (
      <group>
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[bodyW + 1.4, 0.5, bodyD + 1.8]} />
          <meshStandardMaterial color="#64748B" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.5 + wallH / 2, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, wallH, bodyD]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Grand 4-Column Ceremonial Portico + Steps */}
        <mesh position={[0, 0.35, bodyD / 2 + 1.1]} receiveShadow>
          <boxGeometry args={[9.4, 0.7, 2.8]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        {[-3.4, -1.2, 1.2, 3.4].map((cx, ci) => (
          <mesh key={ci} position={[cx, 3.8, bodyD / 2 + 1.8]} castShadow>
            <cylinderGeometry args={[0.26, 0.32, 6.2, 10]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 7.15, bodyD / 2 + 1.0]} castShadow>
          <boxGeometry args={[8.8, 0.65, 3.0]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        <mesh position={[0, 7.22, bodyD / 2 + 2.55]}>
          <planeGeometry args={[8.2, 0.88]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        {/* Windows */}
        {[0, 1, 2].map((fl) => {
          const wy = 0.5 + fl * 3.3 + 1.65;
          return (
            <React.Fragment key={fl}>
              <mesh position={[0, 0.5 + (fl + 1) * 3.3, -0.4]}>
                <boxGeometry args={[bodyW + 0.4, 0.2, bodyD + 0.4]} />
                <primitive object={trimMat} attach="material" />
              </mesh>
              {[-7.2, 7.2].map((wx, wi) => (
                <React.Fragment key={wi}>
                  <FramedWindow position={[wx, wy, bodyD / 2 - 0.38]} width={3.2} height={1.35} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                  <FramedWindow position={[wx, wy, -bodyD / 2 - 0.42]} rotationY={Math.PI} width={3.2} height={1.35} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        })}
        {/* Rooftop Parapet + Central Senate Clock / Emblem Tower + 2 Flat-Rack PV Arrays (24 kWp) */}
        <mesh position={[0, 0.5 + wallH + 0.4, -0.4]} castShadow>
          <boxGeometry args={[bodyW + 0.3, 0.8, bodyD + 0.3]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        <group position={[0, 0.5 + wallH + 0.8, -3.5]}>
          <mesh position={[0, 1.9, 0]} castShadow>
            <boxGeometry args={[4.4, 3.8, 4.4]} />
            <primitive object={accentMat} attach="material" />
          </mesh>
          <mesh position={[0, 2.5, 2.25]}>
            <cylinderGeometry args={[0.95, 0.95, 0.12, 18]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
          </mesh>
          <mesh position={[0, 4.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[3.4, 1.4, 4]} />
            <meshStandardMaterial color="#B45309" roughness={0.45} metalness={0.3} />
          </mesh>
        </group>
        {[-5.8, 5.8].map((px, pi) => (
          <RooftopPvAssembly
            key={`uni_adm_pv_${pi}`}
            position={[px, 0.5 + wallH + 0.82, 2.8]}
            rows={2}
            cols={4}
            panelWidth={1.7}
            panelDepth={1.15}
            mountType="flat_rack"
            rackTiltDeg={16}
            siteTelemetry={pvSiteTelemetry}
            showCombinerBox={pi === 0}
          />
        ))}
        <RooftopPvWallEquipment position={[-bodyW / 2 - 0.04, 1.5, -0.4]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
        <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, -0.4]} rotationY={Math.PI / 2} />
      </group>
    );
  }

  // D. Engineering & Science Laboratories (Clerestory Monitors, HVAC Chillers & 28 kWp Flat-Rack PV)
  if (spec.id === 'edu_university_labs_e') {
    const wallH = 7.8;
    return (
      <group>
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[bodyW + 1.2, 0.5, bodyD + 1.6]} />
          <meshStandardMaterial color="#64748B" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.5 + wallH / 2, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, wallH, bodyD]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Exposed Structural Steel Frame Pilasters */}
        {[-11.5, -4, 4, 11.5].map((px, i) => (
          <mesh key={i} position={[px, 0.5 + wallH / 2, bodyD / 2 - 0.34]} castShadow>
            <boxGeometry args={[0.45, wallH + 0.2, 0.36]} />
            <primitive object={accentMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 4.35, bodyD / 2 - 0.22]}>
          <planeGeometry args={[10.5, 0.9]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        {[0, 1].map((fl) => {
          const wy = 0.5 + fl * 3.7 + 1.8;
          return [-8.0, 0, 8.0].map((wx, wi) => (
            <React.Fragment key={`lab_w_${fl}_${wi}`}>
              <FramedWindow position={[wx, wy, bodyD / 2 - 0.38]} width={4.2} height={1.45} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
              <FramedWindow position={[wx, wy, -bodyD / 2 - 0.42]} rotationY={Math.PI} width={4.2} height={1.45} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            </React.Fragment>
          ));
        })}
        {/* Roof Parapet + Lab Exhaust Stacks & HVAC Chillers + 2 Flat-Rack PV Arrays (28 kWp) */}
        <mesh position={[0, 0.5 + wallH + 0.38, -0.4]} castShadow>
          <boxGeometry args={[bodyW + 0.3, 0.76, bodyD + 0.3]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        {[-8.5, -4.5].map((hx, i) => (
          <mesh key={i} position={[hx, 0.5 + wallH + 1.2, -5.2]} castShadow>
            <boxGeometry args={[2.6, 1.1, 2.0]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        {[6.5, 9.2].map((sx, i) => (
          <mesh key={i} position={[sx, 0.5 + wallH + 1.65, -5.6]} castShadow>
            <cylinderGeometry args={[0.28, 0.32, 2.2, 10]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        {[-6.5, 6.5].map((px, pi) => (
          <RooftopPvAssembly
            key={`uni_lab_pv_${pi}`}
            position={[px, 0.5 + wallH + 0.78, 2.4]}
            rows={2}
            cols={4}
            panelWidth={1.75}
            panelDepth={1.18}
            mountType="flat_rack"
            rackTiltDeg={16}
            siteTelemetry={pvSiteTelemetry}
            showCombinerBox={pi === 0}
          />
        ))}
        <RooftopPvWallEquipment position={[-bodyW / 2 - 0.04, 1.5, -0.4]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
        <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, -0.4]} rotationY={Math.PI / 2} />
      </group>
    );
  }

  // E. Student Commons & Cafeteria Pavilion (G+1 Glazed Dining Hall + Pergola Patio — Non-PV)
  if (spec.id === 'edu_university_cafeteria') {
    const wallH = 5.4;
    return (
      <group>
        <mesh position={[0, 0.2, 0]} receiveShadow>
          <boxGeometry args={[bodyW + 1.8, 0.4, bodyD + 2.4]} />
          <meshStandardMaterial color="#78716C" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.4 + wallH / 2, -1.4]} castShadow receiveShadow>
          <boxGeometry args={[bodyW, wallH, bodyD - 4.0]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Tall Dining Hall Curtain Wall Windows */}
        {[-5.2, 0, 5.2].map((wx, wi) => (
          <FramedWindow key={wi} position={[wx, 2.7, bodyD / 2 - 3.38]} width={3.6} height={2.8} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        ))}
        {/* Cantilevered Timber-Tone Outdoor Dining Pergola */}
        <mesh position={[0, 3.6, bodyD / 2 - 0.5]} castShadow>
          <boxGeometry args={[bodyW - 1.2, 0.22, 5.2]} />
          <meshStandardMaterial color="#9A4A1C" roughness={0.68} />
        </mesh>
        {[-7.5, 0, 7.5].map((px, pi) => (
          <mesh key={pi} position={[px, 2.0, bodyD / 2 + 1.8]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 3.2, 8]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 4.15, bodyD / 2 + 2.1]}>
          <planeGeometry args={[9.6, 0.85]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        <mesh position={[0, 0.4 + wallH + 0.24, -1.4]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[bodyW + 1.2, 0.26, bodyD - 2.8]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, -1.4]} rotationY={Math.PI / 2} />
      </group>
    );
  }

  // F. Faculty & Computing Block (G+4 Louvered Academic Building + Corner Stairwell — Non-PV)
  const wallH = 13.4;
  return (
    <group>
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[bodyW + 1.4, 0.5, bodyD + 1.8]} />
        <meshStandardMaterial color="#64748B" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.5 + wallH / 2, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, wallH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Glazed Staircase Tower Accent Core */}
      <mesh position={[-bodyW / 2 + 2.4, 0.5 + wallH / 2 + 0.6, bodyD / 2 - 0.1]} castShadow>
        <boxGeometry args={[4.8, wallH + 1.2, 1.5]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[-bodyW / 2 + 2.4, 0.5 + wallH / 2 + 0.3, bodyD / 2 + 0.68]}>
        <boxGeometry args={[2.6, wallH - 1.2, 0.08]} />
        <meshStandardMaterial
          color={windowIntensity > 0.25 ? '#FDE68A' : '#1E3A8A'}
          emissive={windowEmissive}
          emissiveIntensity={windowIntensity * 0.8}
          roughness={0.14}
          metalness={0.55}
        />
      </mesh>
      <mesh position={[3.2, 4.15, bodyD / 2 - 0.32]}>
        <planeGeometry args={[10.2, 0.92]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      {[0, 1, 2, 3].map((fl) => {
        const wy = 0.5 + fl * 3.25 + 1.65;
        return (
          <group key={`fac_fl_${fl}`}>
            <mesh position={[0, 0.5 + (fl + 1) * 3.25, -0.4]}>
              <boxGeometry args={[bodyW + 0.45, 0.22, bodyD + 0.45]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            {[-2.5, 4.5, 11.0].map((wx, wi) => (
              <React.Fragment key={wi}>
                <FramedWindow position={[wx, wy, bodyD / 2 - 0.38]} width={3.6} height={1.35} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                <FramedWindow position={[wx, wy, -bodyD / 2 - 0.42]} rotationY={Math.PI} width={3.6} height={1.35} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
              </React.Fragment>
            ))}
          </group>
        );
      })}
      <mesh position={[0, 0.5 + wallH + 0.42, -0.4]} castShadow>
        <boxGeometry args={[bodyW + 0.3, 0.84, bodyD + 0.3]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <CampusWaterTank position={[6.5, 0.5 + wallH + 0.84, -3.5]} capacityLiters={5000} />
      <CampusWaterTank position={[9.2, 0.5 + wallH + 0.84, -3.5]} capacityLiters={5000} />
      <ConventionalMeterBox position={[bodyW / 2 + 0.06, 1.4, -0.4]} rotationY={Math.PI / 2} />
    </group>
  );
});
