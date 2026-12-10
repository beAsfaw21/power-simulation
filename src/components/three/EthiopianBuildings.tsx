import React, { useEffect, useMemo } from 'react';
import { RooftopPvSiteTelemetry } from '../../types/microgrid';
import {
  getCachedStandardMaterial,
  getCompoundLawnMaterial,
  getConcreteTrimMaterial,
  getCorrugatedIronMaterial,
  getGalvanizedSteelMaterial,
  getGravelPadMaterial,
  getPaverBlockMaterial,
  getShopSignTexture,
  getStuccoMaterial,
} from './proceduralMaterials';
import {
  getSharedBoxGeometry,
  getSharedCylinderGeometry,
  mergeStaticParts,
} from './sharedPrimitives';
import {
  RooftopPvAssembly,
  RooftopPvWallEquipment,
} from './RooftopPvAssembly';

export interface BuildingRenderProps {
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}

// Microgrid wall-mounted AMI smart meter & gooseneck weatherhead service conduit (ONLY for microgrid buildings)
export const ServiceMeterBox: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  isPowered?: boolean;
}> = React.memo(({ position, rotationY = 0, isPowered = true }) => {
  const boxGeo = getSharedBoxGeometry(0.38, 0.52, 0.16);
  const pipeGeo = getSharedCylinderGeometry(0.026, 0.026, 1.24, 6);
  const headGeo = getSharedCylinderGeometry(0.045, 0.03, 0.16, 6);
  const ledGeo = getSharedBoxGeometry(0.2, 0.14, 0.02);

  const boxMat = getCachedStandardMaterial('meter_ami_box', { color: '#CBD5E1', roughness: 0.45, metalness: 0.35 });
  const pipeMat = getCachedStandardMaterial('meter_ami_pipe', { color: '#64748B', metalness: 0.7, roughness: 0.35 });
  const headMat = getCachedStandardMaterial('meter_ami_head', { color: '#334155', metalness: 0.65, roughness: 0.4 });
  const ledMat = getCachedStandardMaterial(
    isPowered ? 'meter_ami_led_on' : 'meter_ami_led_off',
    {
      color: isPowered ? '#10B981' : '#EF4444',
      emissive: isPowered ? '#10B981' : '#EF4444',
      emissiveIntensity: 0.65,
    }
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={boxGeo} material={boxMat} />
      <mesh position={[0, 0.72, -0.02]} geometry={pipeGeo} material={pipeMat} />
      <mesh position={[0, 1.32, 0.04]} rotation={[Math.PI / 3, 0, 0]} geometry={headGeo} material={headMat} />
      <mesh position={[0, 0.06, 0.085]} geometry={ledGeo} material={ledMat} />
    </group>
  );
});

// Conventional wall-mounted analog electricity meter (NO smart LEDs, NO AMI comms, NO telemetry)
export const ConventionalMeterBox: React.FC<{
  position: [number, number, number];
  rotationY?: number;
}> = React.memo(({ position, rotationY = 0 }) => {
  const boxGeo = getSharedBoxGeometry(0.32, 0.44, 0.14);
  const faceGeo = getSharedBoxGeometry(0.16, 0.12, 0.02);
  const pipeGeo = getSharedCylinderGeometry(0.022, 0.022, 1.05, 6);

  const boxMat = getCachedStandardMaterial('meter_conv_box', { color: '#9CA3AF', roughness: 0.65, metalness: 0.25 });
  const faceMat = getCachedStandardMaterial('meter_conv_face', { color: '#374151', roughness: 0.5 });
  const pipeMat = getCachedStandardMaterial('meter_conv_pipe', { color: '#6B7280', metalness: 0.55, roughness: 0.45 });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={boxGeo} material={boxMat} />
      <mesh position={[0, 0.05, 0.075]} geometry={faceGeo} material={faceMat} />
      <mesh position={[0, 0.64, -0.02]} geometry={pipeGeo} material={pipeMat} />
    </group>
  );
});

// Shared Ethiopian compound perimeter masonry wall with stone coping, pillar caps & steel sliding gate
export const CompoundWallWithGate: React.FC<{
  width: number;
  depth: number;
  wallColor?: string;
  gateWidth?: number;
  wallHeight?: number;
}> = React.memo(({ width, depth, wallColor = '#C4B7A6', gateWidth = 3.2, wallHeight = 1.78 }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(wallColor), [wallColor]);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const copingMat = useMemo(
    () => getCachedStandardMaterial('compound_coping_stone', { color: '#78716C', roughness: 0.86 }),
    []
  );

  const { wallGeo, copingGeo } = useMemo(() => {
    const hw = width / 2;
    const hd = depth / 2;
    const frontSegW = Math.max(1, (width - gateWidth) / 2);

    const walls = mergeStaticParts([
      { box: [width, wallHeight, 0.24], position: [0, wallHeight / 2, -hd] },
      { box: [0.24, wallHeight, depth], position: [-hw, wallHeight / 2, 0] },
      { box: [0.24, wallHeight, depth], position: [hw, wallHeight / 2, 0] },
      { box: [frontSegW, wallHeight, 0.24], position: [-(gateWidth / 2 + frontSegW / 2), wallHeight / 2, hd] },
      { box: [frontSegW, wallHeight, 0.24], position: [gateWidth / 2 + frontSegW / 2, wallHeight / 2, hd] },
      { box: [0.46, wallHeight + 0.34, 0.46], position: [-gateWidth / 2, (wallHeight + 0.34) / 2, hd] },
      { box: [0.46, wallHeight + 0.34, 0.46], position: [gateWidth / 2, (wallHeight + 0.34) / 2, hd] },
    ]);

    const coping = mergeStaticParts([
      { box: [width + 0.1, 0.1, 0.32], position: [0, wallHeight + 0.05, -hd] },
      { box: [0.56, 0.12, 0.56], position: [-gateWidth / 2, wallHeight + 0.4, hd] },
      { box: [0.56, 0.12, 0.56], position: [gateWidth / 2, wallHeight + 0.4, hd] },
    ]);

    return { wallGeo: walls, copingGeo: coping };
  }, [width, depth, gateWidth, wallHeight]);

  useEffect(() => {
    return () => {
      wallGeo.dispose();
      copingGeo.dispose();
    };
  }, [wallGeo, copingGeo]);

  const gateGeo = getSharedBoxGeometry(gateWidth - 0.35, wallHeight * 0.88, 0.08);
  const hd = depth / 2;

  return (
    <group>
      <mesh geometry={wallGeo} material={stuccoMat} castShadow receiveShadow />
      <mesh geometry={copingGeo} material={copingMat} />
      <mesh position={[0, wallHeight * 0.52, hd]} geometry={gateGeo} material={steelMat} />
    </group>
  );
});

// Framed architectural window with aluminum mullions, concrete sill & night/day glass response
export const FramedWindow: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  windowEmissive: string;
  windowIntensity: number;
}> = React.memo(({ position, rotationY = 0, width = 1.6, height = 1.0, windowEmissive, windowIntensity }) => {
  const frameGeo = getSharedBoxGeometry(width + 0.18, height + 0.18, 0.09);
  const sillGeo = getSharedBoxGeometry(width + 0.26, 0.09, 0.15);
  const paneGeo = getSharedBoxGeometry(width, height, 0.04);
  const mullionGeo = getSharedBoxGeometry(0.06, height, 0.02);

  const frameMat = getCachedStandardMaterial('win_frame', { color: '#3F4B5B', roughness: 0.48, metalness: 0.38 });
  const sillMat = getCachedStandardMaterial('win_sill', { color: '#94A3B8', roughness: 0.84 });
  const mullionMat = getCachedStandardMaterial('win_mullion', { color: '#334155', roughness: 0.5 });

  const glassColor = windowIntensity > 0.25 ? '#FDE68A' : windowIntensity > 0.01 ? '#93C5FD' : '#334155';
  const bucketIntensity = Number(windowIntensity.toFixed(2));
  const glassMat = getCachedStandardMaterial(
    `win_glass_${glassColor}_${windowEmissive}_${bucketIntensity}`,
    {
      color: glassColor,
      emissive: windowEmissive,
      emissiveIntensity: bucketIntensity,
      roughness: 0.16,
      metalness: 0.32,
    }
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={frameGeo} material={frameMat} />
      <mesh position={[0, -(height / 2 + 0.09), 0.07]} geometry={sillGeo} material={sillMat} />
      <mesh position={[0, 0, 0.035]} geometry={paneGeo} material={glassMat} />
      <mesh position={[0, 0, 0.06]} geometry={mullionGeo} material={mullionMat} />
    </group>
  );
});

// Architectural glazed door + canopy hood
const EntranceDoorway: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  doorColor?: string;
}> = React.memo(({ position, rotationY = 0, width = 1.4, height = 2.1, doorColor = '#1E293B' }) => {
  const frameGeo = getSharedBoxGeometry(width + 0.18, height + 0.1, 0.1);
  const leafGeo = getSharedBoxGeometry(width, height, 0.06);
  const glassGeo = getSharedBoxGeometry(width * 0.72, height * 0.42, 0.02);

  const frameMat = getCachedStandardMaterial('door_frame', { color: '#94A3B8', roughness: 0.75 });
  const leafMat = getCachedStandardMaterial(`door_leaf_${doorColor}`, { color: doorColor, roughness: 0.42, metalness: 0.35 });
  const glassMat = getCachedStandardMaterial('door_glass', { color: '#60A5FA', roughness: 0.15, metalness: 0.4 });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, height / 2, 0]} geometry={frameGeo} material={frameMat} />
      <mesh position={[0, height / 2, 0.04]} geometry={leafGeo} material={leafMat} />
      <mesh position={[0, height * 0.65, 0.075]} geometry={glassGeo} material={glassMat} />
    </group>
  );
});

// 1. Adama District Health Centre (Architectural multi-bay clinic with portico, clerestory, solar roof & side windows)
export const HealthCentreModel: React.FC<BuildingRenderProps> = React.memo(({
  windowEmissive,
  windowIntensity,
  pvSiteTelemetry,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#EDE8DF'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#0F766E', 0.4), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(5, 4), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const signTex = useMemo(() => getShopSignTexture('ADAMA DISTRICT HEALTH CENTRE', '#0F766E', '#FFFFFF'), []);

  return (
    <group>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[16.2, 0.28, 12.2]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={16.0} depth={12.0} wallColor="#D6CFC2" gateWidth={3.8} />

      {/* Ground Plinth + Main Two-Wing Clinical Building */}
      <mesh position={[0, 0.48, -1.4]} receiveShadow>
        <boxGeometry args={[13.2, 0.4, 7.2]} />
        <meshStandardMaterial color="#64748B" roughness={0.88} />
      </mesh>
      <mesh position={[0, 2.55, -1.4]} castShadow receiveShadow>
        <boxGeometry args={[12.8, 4.1, 6.8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Structural columns & mid-slab architectural fascia */}
      {[-6.38, -2.15, 2.15, 6.38].map((cx, i) => (
        <React.Fragment key={i}>
          <mesh position={[cx, 2.55, 2.02]} castShadow>
            <boxGeometry args={[0.34, 4.12, 0.16]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
          <mesh position={[cx, 2.55, -4.82]} castShadow>
            <boxGeometry args={[0.34, 4.12, 0.16]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
        </React.Fragment>
      ))}
      <mesh position={[0, 2.5, -1.4]}>
        <boxGeometry args={[13.05, 0.22, 7.05]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {/* Rooftop parapet & pitched qorqoro roof */}
      <mesh position={[0, 4.72, -1.4]} castShadow>
        <boxGeometry args={[13.1, 0.34, 7.1]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[0, 4.95, -1.4]} rotation={[0.07, 0, 0]} castShadow>
        <boxGeometry args={[13.6, 0.24, 7.6]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <RooftopPvAssembly
        position={[-1.4, 5.07, -0.95]}
        rotation={[0.07, 0, 0]}
        rows={2}
        cols={4}
        panelWidth={1.75}
        panelDepth={1.15}
        mountType="pitched_flush"
        siteTelemetry={pvSiteTelemetry}
      />
      {/* Sintex Water Tank on steel stand */}
      <mesh position={[5.0, 5.55, -3.2]} castShadow>
        <cylinderGeometry args={[0.75, 0.75, 1.3, 14]} />
        <meshStandardMaterial color="#0284C7" roughness={0.45} />
      </mesh>

      {/* Ambulance Entrance Portico + Clinic Signboard */}
      <mesh position={[0, 2.75, 3.2]} castShadow>
        <boxGeometry args={[5.4, 0.26, 2.7]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.78, 4.58]}>
        <planeGeometry args={[4.4, 0.6]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      {[-2.25, 2.25].map((px, i) => (
        <mesh key={i} position={[px, 1.48, 4.25]} castShadow>
          <cylinderGeometry args={[0.15, 0.15, 2.55, 8]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.45} roughness={0.45} />
        </mesh>
      ))}
      {/* Red Medical Cross */}
      <mesh position={[0, 3.72, 2.04]}>
        <boxGeometry args={[1.3, 0.36, 0.08]} />
        <meshStandardMaterial color="#DC2626" roughness={0.4} />
      </mesh>
      <mesh position={[0, 3.72, 2.04]}>
        <boxGeometry args={[0.36, 1.3, 0.08]} />
        <meshStandardMaterial color="#DC2626" roughness={0.4} />
      </mesh>
      {/* Front & Side Windows */}
      {[-4.2, 4.2].map((wx, i) => (
        <React.Fragment key={i}>
          <FramedWindow position={[wx, 1.55, 2.02]} width={2.3} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[wx, 3.45, 2.02]} width={2.3} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[wx, 1.55, -4.82]} rotationY={Math.PI} width={2.3} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[wx, 3.45, -4.82]} rotationY={Math.PI} width={2.3} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </React.Fragment>
      ))}
      {[-6.42, 6.42].map((sx, si) => (
        <React.Fragment key={si}>
          <FramedWindow position={[sx, 1.55, -1.4]} rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2} width={2.4} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[sx, 3.45, -1.4]} rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2} width={2.4} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </React.Fragment>
      ))}
      <EntranceDoorway position={[0, 0.28, 2.02]} width={1.6} height={2.1} />
      <ServiceMeterBox position={[-6.46, 1.5, 0.8]} />
      <RooftopPvWallEquipment position={[-6.43, 1.55, -3.5]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
    </group>
  );
});

// 2. Municipal Water Pumping Station
export const WaterStationModel: React.FC<{ isPowered: boolean; isFloodIsolated: boolean }> = React.memo(({
  isPowered,
  isFloodIsolated,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#D4D8DD'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#1E3A8A', 0.42), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const gravelMat = useMemo(() => getGravelPadMaterial(), []);

  return (
    <group>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[10.4, 0.28, 9.4]} />
        <primitive object={gravelMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={10.2} depth={9.2} wallColor="#B8BEC6" gateWidth={2.8} />

      <mesh position={[-2.0, 1.65, 1.1]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 2.8, 4.0]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[-2.0, 3.18, 1.1]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[4.8, 0.24, 4.4]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <EntranceDoorway position={[-2.0, 0.28, 3.12]} width={1.3} height={2.0} doorColor="#334155" />
      <FramedWindow position={[-4.22, 1.85, 1.1]} rotationY={-Math.PI / 2} width={1.4} height={0.85} windowEmissive={isPowered ? '#38BDF8' : '#0F172A'} windowIntensity={isPowered ? 0.2 : 0} />

      <mesh position={[0.7, 0.9, -0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 2.2, 10]} />
        <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[2.2, 3.0, -1.4]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 4.8, 10]} />
        <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.35} />
      </mesh>

      {[
        [1.1, -2.6],
        [3.3, -2.6],
        [1.1, -0.4],
        [3.3, -0.4],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 2.9, lz]} castShadow>
          <cylinderGeometry args={[0.13, 0.16, 5.4, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
      ))}
      {[2.0, 3.8].map((by, i) => (
        <mesh key={i} position={[2.2, by, -1.5]}>
          <boxGeometry args={[2.3, 0.12, 2.3]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
      ))}
      <mesh position={[2.2, 6.5, -1.5]} castShadow>
        <cylinderGeometry args={[2.0, 2.0, 2.5, 20]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} metalness={0.35} />
      </mesh>
      <mesh position={[2.2, 7.95, -1.5]} castShadow>
        <coneGeometry args={[2.1, 0.85, 20]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <mesh position={[2.2, 6.5, -1.5]}>
        <cylinderGeometry args={[2.03, 2.03, 0.24, 20]} />
        <meshStandardMaterial
          color={isFloodIsolated ? '#DC2626' : isPowered ? '#0891B2' : '#64748B'}
          emissive={isFloodIsolated ? '#DC2626' : isPowered ? '#0891B2' : '#000000'}
          emissiveIntensity={0.45}
        />
      </mesh>
      <ServiceMeterBox position={[-4.25, 1.4, 1.0]} isPowered={isPowered && !isFloodIsolated} />
    </group>
  );
});

// 3. Emergency Resilience Shelter
export const ShelterModel: React.FC<BuildingRenderProps> = React.memo(({
  windowEmissive,
  windowIntensity,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#DED7CA'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#9A4A1C', 0.42), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(4, 3), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);

  return (
    <group>
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[13.4, 0.3, 10.2]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={13.2} depth={10.0} wallColor="#CEC5B5" gateWidth={3.4} />
      <mesh position={[0, 2.0, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[10.8, 3.4, 7.2]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Concrete corner pilasters */}
      {[-5.35, -1.8, 1.8, 5.35].map((px, i) => (
        <mesh key={i} position={[px, 2.0, 3.32]} castShadow>
          <boxGeometry args={[0.28, 3.42, 0.12]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, 3.85, -0.3]} castShadow>
        <boxGeometry args={[11.6, 0.28, 8.0]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      {/* Ventilated Clerestory Monitor */}
      <mesh position={[0, 4.35, -0.3]} castShadow>
        <boxGeometry args={[6.4, 0.72, 3.2]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[0, 4.82, -0.3]} castShadow>
        <boxGeometry args={[7.0, 0.22, 3.8]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.24, 3.95]} rotation={[-0.14, 0, 0]} receiveShadow>
        <boxGeometry args={[2.8, 0.24, 1.6]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {[-3.2, 3.2].map((wx, i) => (
        <React.Fragment key={i}>
          <FramedWindow position={[wx, 2.05, 3.33]} width={2.0} height={1.0} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[wx, 2.05, -3.93]} rotationY={Math.PI} width={2.0} height={1.0} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </React.Fragment>
      ))}
      {[-5.42, 5.42].map((sx, si) => (
        <FramedWindow key={si} position={[sx, 2.05, -0.3]} rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2} width={2.4} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
      ))}
      <EntranceDoorway position={[0, 0.3, 3.32]} width={1.6} height={2.15} />
      <ServiceMeterBox position={[-5.45, 1.4, 1.2]} />
    </group>
  );
});

// 4. Kebele Community Centre
export const CommunityCentreModel: React.FC<BuildingRenderProps> = React.memo(({
  windowEmissive,
  windowIntensity,
  pvSiteTelemetry,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#D9E0E6'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#334155', 0.45), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(4, 3), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const signTex = useMemo(() => getShopSignTexture('KEBELE COMMUNITY HALL', '#1E3A8A', '#FFFFFF'), []);

  return (
    <group>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[12.8, 0.28, 9.6]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={12.6} depth={9.4} wallColor="#B8C2CC" gateWidth={3.2} />
      <mesh position={[0, 2.0, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[10.4, 3.4, 6.8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <group position={[0, 3.85, -0.3]} rotation={[0.06, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[11.2, 0.28, 7.6]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <RooftopPvAssembly
          position={[0, 0.145, 0.4]}
          rows={2}
          cols={4}
          panelWidth={1.85}
          panelDepth={1.15}
          mountType="pitched_flush"
          siteTelemetry={pvSiteTelemetry}
        />
      </group>
      {/* Front Entrance Veranda Portico */}
      <mesh position={[0, 2.7, 3.7]} castShadow>
        <boxGeometry args={[4.4, 0.22, 1.7]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.75, 4.58]}>
        <planeGeometry args={[3.8, 0.55]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      {[-1.85, 1.85].map((cx, i) => (
        <mesh key={i} position={[cx, 1.45, 4.35]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 2.4, 8]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}
      {[-3.0, 3.0].map((wx, i) => (
        <React.Fragment key={i}>
          <FramedWindow position={[wx, 1.95, 3.13]} width={2.1} height={1.05} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
          <FramedWindow position={[wx, 1.95, -3.73]} rotationY={Math.PI} width={2.1} height={1.05} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </React.Fragment>
      ))}
      <EntranceDoorway position={[0, 0.28, 3.13]} width={1.5} height={2.15} />
      <ServiceMeterBox position={[-5.24, 1.4, 1.0]} />
      <RooftopPvWallEquipment position={[-5.22, 1.5, -1.6]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
    </group>
  );
});

// 5. Neighborhood Primary School
export const PrimarySchoolModel: React.FC<BuildingRenderProps> = React.memo(({
  windowEmissive,
  windowIntensity,
  pvSiteTelemetry,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#E6DFD3'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#8E3B2E', 0.4), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const signTex = useMemo(() => getShopSignTexture('ADAMA PRIMARY SCHOOL', '#8E3B2E', '#FFFFFF'), []);

  return (
    <group>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[18.8, 0.24, 12.8]} />
        <meshStandardMaterial color="#78716C" roughness={0.94} />
      </mesh>
      {/* Green school assembly courtyard */}
      <mesh position={[2.8, 0.25, 2.4]} receiveShadow>
        <boxGeometry args={[9.4, 0.06, 5.4]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={18.6} depth={12.6} wallColor="#CFC5B4" gateWidth={3.6} />

      {/* Main Classroom Wing */}
      <mesh position={[0.4, 1.9, -2.6]} castShadow receiveShadow>
        <boxGeometry args={[15.4, 3.3, 4.8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Shaded classroom veranda overhang + columns */}
      <mesh position={[0.4, 2.65, 0.25]} castShadow>
        <boxGeometry args={[15.4, 0.16, 1.1]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {[-6.6, -2.2, 2.2, 6.6].map((cx, i) => (
        <mesh key={i} position={[cx, 1.4, 0.72]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 2.45, 8]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}
      <group position={[0.4, 3.7, -2.6]} rotation={[0.1, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[16.2, 0.26, 5.6]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <RooftopPvAssembly
          position={[0, 0.135, 0.1]}
          rows={2}
          cols={5}
          panelWidth={1.85}
          panelDepth={1.12}
          mountType="pitched_flush"
          siteTelemetry={pvSiteTelemetry}
        />
      </group>
      <mesh position={[0.4, 3.05, -0.15]}>
        <planeGeometry args={[5.2, 0.56]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Side Admin Wing */}
      <mesh position={[-5.0, 1.9, 2.4]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 3.3, 4.8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[-5.0, 3.7, 2.4]} rotation={[0.06, 0, 0]} castShadow>
        <boxGeometry args={[5.8, 0.26, 5.4]} />
        <primitive object={roofMat} attach="material" />
      </mesh>

      {[-4.2, -0.4, 3.4, 6.4].map((wx, i) => (
        <FramedWindow key={i} position={[wx, 1.85, -0.17]} width={2.1} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
      ))}
      <FramedWindow position={[-2.37, 1.85, 2.4]} rotationY={Math.PI / 2} width={2.1} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />

      <mesh position={[3.2, 2.9, 2.4]} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 5.6, 8]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[3.75, 5.3, 2.4]}>
        <boxGeometry args={[1.05, 0.6, 0.03]} />
        <meshStandardMaterial color="#15803D" roughness={0.7} />
      </mesh>
      <ServiceMeterBox position={[-7.35, 1.4, -1.6]} />
      <RooftopPvWallEquipment position={[-7.34, 1.5, -3.7]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
    </group>
  );
});

// 6. Marketplace & Micro-Enterprises
export const MarketplaceModel: React.FC<BuildingRenderProps> = React.memo(({
  windowEmissive,
  windowIntensity,
  pvSiteTelemetry,
}) => {
  const stuccoMat = useMemo(() => getStuccoMaterial('#D9CEBF'), []);
  const roofMat = useMemo(() => getCorrugatedIronMaterial('#475569', 0.45), []);
  const awningBlue = useMemo(() => getCorrugatedIronMaterial('#0369A1', 0.35), []);
  const awningAmber = useMemo(() => getCorrugatedIronMaterial('#B45309', 0.35), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(5, 4), []);
  const signTex = useMemo(() => getShopSignTexture('KEBELE MARKET & GRAIN MILL', '#334155', '#FDE68A'), []);

  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[16.6, 0.2, 12.6]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.5, -3.0]} castShadow receiveShadow>
        <boxGeometry args={[14.2, 4.6, 4.4]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.4, -0.74]}>
        <boxGeometry args={[14.4, 0.24, 0.42]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.46, -0.51]}>
        <planeGeometry args={[6.4, 0.54]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      <group position={[0, 4.95, -3.0]} rotation={[0.06, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[14.8, 0.24, 5.2]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <RooftopPvAssembly
          position={[0, 0.125, 0]}
          rows={2}
          cols={5}
          panelWidth={1.85}
          panelDepth={1.15}
          mountType="pitched_flush"
          siteTelemetry={pvSiteTelemetry}
        />
      </group>
      {[-4.6, 0, 4.6].map((sx, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[sx, 1.18, -0.77]}>
            <boxGeometry args={[3.1, 2.05, 0.08]} />
            <meshStandardMaterial color={idx === 1 ? '#0F766E' : '#334155'} roughness={0.45} metalness={0.5} />
          </mesh>
          <FramedWindow position={[sx, 3.45, -0.77]} width={2.2} height={0.95} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </React.Fragment>
      ))}
      {[-4.5, 0, 4.5].map((sx, idx) => (
        <group key={idx} position={[sx, 0.2, 2.7]}>
          <mesh position={[0, 1.05, 0]} castShadow>
            <boxGeometry args={[3.3, 1.9, 3.0]} />
            <meshStandardMaterial color="#A8A29E" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.25, 0.2]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[3.7, 0.14, 3.6]} />
            <primitive object={idx === 1 ? awningAmber : awningBlue} attach="material" />
          </mesh>
          <FramedWindow position={[0, 1.25, 1.53]} width={1.5} height={0.65} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
        </group>
      ))}
      <ServiceMeterBox position={[-7.16, 1.4, -1.6]} />
      <RooftopPvWallEquipment position={[-7.13, 1.5, -3.8]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
    </group>
  );
});

// 7. Ethiopian Urban Residential Compound Cluster (G+0, G+1 & G+2 Townhouse Mix)
export const ResidentialClusterModel: React.FC<{
  windowEmissive: string;
  windowIntensity: number;
  variant: string;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = React.memo(({ windowEmissive, windowIntensity, variant, pvSiteTelemetry }) => {
  const isEast = variant === 'bldg_res_east';
  const offsets: { x: number; z: number; floors: 1 | 2 | 3 }[] = isEast
    ? [
        { x: -3.2, z: -5.2, floors: 1 },
        { x: 3.2, z: -5.2, floors: 2 },
        { x: -3.2, z: 5.2, floors: 1 },
        { x: 3.2, z: 5.2, floors: 1 },
      ]
    : [
        { x: -5.8, z: -2.6, floors: variant === 'bldg_res_north' ? 3 : 2 },
        { x: 5.8, z: -2.6, floors: 1 },
        { x: -5.8, z: 2.6, floors: 1 },
        { x: 5.8, z: 2.6, floors: variant === 'bldg_res_south' ? 2 : 1 },
      ];

  const stuccoVariants = useMemo(
    () => [
      getStuccoMaterial('#DFD3C3'),
      getStuccoMaterial('#D4C3AD'),
      getStuccoMaterial('#CBD5E1'),
      getStuccoMaterial('#DFCBB4'),
    ],
    []
  );
  const roofVariants = useMemo(
    () => [
      getCorrugatedIronMaterial('#7C2D12', 0.42),
      getCorrugatedIronMaterial('#475569', 0.48),
      getCorrugatedIronMaterial('#9A3412', 0.4),
      getCorrugatedIronMaterial('#334155', 0.48),
    ],
    []
  );
  const paverMat = useMemo(() => getPaverBlockMaterial(4, 3), []);

  const compW = isEast ? 13.6 : 19.6;
  const compD = isEast ? 17.6 : 11.6;

  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[compW, 0.16, compD]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={compW} depth={compD} wallColor="#C6B9A8" gateWidth={2.8} />

      {offsets.map((h, idx) => {
        const wallH = h.floors === 3 ? 6.8 : h.floors === 2 ? 4.7 : 2.7;
        return (
          <group key={idx} position={[h.x, 0.16, h.z]}>
            <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[5.2, wallH, 4.0]} />
              <primitive object={stuccoVariants[idx % stuccoVariants.length]} attach="material" />
            </mesh>
            {h.floors >= 2 && (
              <mesh position={[0, 2.55, 0]}>
                <boxGeometry args={[5.34, 0.16, 4.14]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.82} />
              </mesh>
            )}
            {h.floors === 3 && (
              <mesh position={[0, 4.8, 0]}>
                <boxGeometry args={[5.34, 0.16, 4.14]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.82} />
              </mesh>
            )}
            {variant === 'bldg_res_north' && (idx === 0 || idx === 1) ? (
              <>
                <mesh position={[0, wallH + 0.42, -1.08]} rotation={[-0.28, 0, 0]} castShadow>
                  <boxGeometry args={[5.8, 0.16, 2.45]} />
                  <primitive object={roofVariants[idx % roofVariants.length]} attach="material" />
                </mesh>
                <mesh position={[0, wallH + 0.74, 0]}>
                  <boxGeometry args={[5.85, 0.12, 0.24]} />
                  <primitive object={roofVariants[idx % roofVariants.length]} attach="material" />
                </mesh>
                <group position={[0, wallH + 0.42, 1.08]} rotation={[0.28, 0, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[5.8, 0.16, 2.45]} />
                    <primitive object={roofVariants[idx % roofVariants.length]} attach="material" />
                  </mesh>
                  <RooftopPvAssembly
                    position={[0, 0.085, 0.05]}
                    rows={1}
                    cols={3}
                    panelWidth={1.55}
                    panelDepth={1.15}
                    mountType="pitched_flush"
                    siteTelemetry={pvSiteTelemetry}
                    showCombinerBox={idx === 0}
                  />
                </group>
                <RooftopPvWallEquipment
                  position={[-2.62, 1.35, -0.7]}
                  rotationY={-Math.PI / 2}
                  siteTelemetry={pvSiteTelemetry}
                />
              </>
            ) : (
              <mesh position={[0, wallH + 0.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[3.95, 1.0, 4]} />
                <primitive object={roofVariants[idx % roofVariants.length]} attach="material" />
              </mesh>
            )}
            <FramedWindow position={[-1.0, 1.35, 2.02]} width={1.3} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            <FramedWindow position={[-1.0, 1.35, -2.02]} rotationY={Math.PI} width={1.3} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            <EntranceDoorway position={[1.1, 0, 2.02]} width={0.9} height={1.9} doorColor="#5C4033" />
            {h.floors >= 2 && (
              <>
                <FramedWindow position={[-1.0, 3.55, 2.02]} width={1.3} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                <FramedWindow position={[1.1, 3.55, 2.02]} width={1.2} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                {/* Balcony slab + steel railing */}
                <mesh position={[0, 2.62, 2.34]} castShadow>
                  <boxGeometry args={[3.4, 0.12, 0.65]} />
                  <meshStandardMaterial color="#94A3B8" roughness={0.6} />
                </mesh>
                <mesh position={[0, 3.05, 2.63]}>
                  <boxGeometry args={[3.4, 0.72, 0.05]} />
                  <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} transparent opacity={0.72} />
                </mesh>
              </>
            )}
            {h.floors === 3 && (
              <>
                <FramedWindow position={[-1.0, 5.75, 2.02]} width={1.3} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
                <FramedWindow position={[1.1, 5.75, 2.02]} width={1.2} height={0.85} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
              </>
            )}
            {h.floors >= 2 && (
              <mesh position={[1.6, wallH + 0.72, -1.0]} castShadow>
                <cylinderGeometry args={[0.45, 0.45, 0.9, 12]} />
                <meshStandardMaterial color="#0369A1" roughness={0.45} />
              </mesh>
            )}
            <ServiceMeterBox position={[-2.65, 1.25, 1.0]} />
          </group>
        );
      })}
      {variant === 'bldg_res_north' && <ServiceMeterBox position={[0, 1.3, 5.82]} />}
      {variant === 'bldg_res_south' && <ServiceMeterBox position={[0, 1.3, -5.82]} rotationY={Math.PI} />}
      {variant === 'bldg_res_east' && <ServiceMeterBox position={[-6.82, 1.3, 0]} rotationY={-Math.PI / 2} />}
    </group>
  );
});
