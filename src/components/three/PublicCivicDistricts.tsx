import React, { useMemo } from 'react';
import { RooftopPvSiteTelemetry } from '../../types/microgrid';
import { UrbanBuildingSpec } from '../../engine/urbanCityLayout';
import {
  getCompoundLawnMaterial,
  getConcreteTrimMaterial,
  getCorrugatedIronMaterial,
  getGalvanizedSteelMaterial,
  getPaverBlockMaterial,
  getShopSignTexture,
  getStuccoMaterial,
} from './proceduralMaterials';
import {
  CompoundWallWithGate,
  ConventionalMeterBox,
  FramedWindow,
} from './EthiopianBuildings';
import { CompositeParkedCar } from './EthiopianUrbanDistricts';
import {
  RooftopPvAssembly,
  RooftopPvWallEquipment,
} from './RooftopPvAssembly';

const RooftopWaterTank: React.FC<{
  position: [number, number, number];
  capacityLiters?: number;
}> = ({ position, capacityLiters = 3000 }) => {
  const r = capacityLiters >= 5000 ? 0.85 : 0.68;
  const h = capacityLiters >= 5000 ? 1.55 : 1.25;
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[r * 2.1, 0.5, r * 2.1]} />
        <meshStandardMaterial color="#475569" roughness={0.65} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.5 + h / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r, h, 14]} />
        <meshStandardMaterial color="#0284C7" roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.5 + h + 0.08, 0]}>
        <cylinderGeometry args={[r * 0.45, r * 0.5, 0.14, 12]} />
        <meshStandardMaterial color="#0369A1" roughness={0.4} />
      </mesh>
    </group>
  );
};

// Mini City Bus / Coach helper for Bus Terminal & Stadium Parking
const ParkedCityCoach: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  bodyColor?: string;
  stripeColor?: string;
}> = ({ position, rotationY = 0, bodyColor = '#1D4ED8', stripeColor = '#F8FAFC' }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 1.05, 0]} castShadow>
      <boxGeometry args={[8.4, 1.45, 2.25]} />
      <meshStandardMaterial color={bodyColor} roughness={0.38} metalness={0.25} />
    </mesh>
    <mesh position={[0, 2.05, 0]} castShadow>
      <boxGeometry args={[8.25, 0.72, 2.18]} />
      <meshStandardMaterial color={stripeColor} roughness={0.35} />
    </mesh>
    <mesh position={[0, 1.88, 0]}>
      <boxGeometry args={[8.3, 0.64, 2.27]} />
      <meshStandardMaterial color="#0F172A" roughness={0.14} metalness={0.55} />
    </mesh>
    {[-2.8, 2.6].map((wx, i) => (
      <React.Fragment key={i}>
        <mesh position={[wx, 0.42, 1.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.24, 10]} />
          <meshStandardMaterial color="#111827" roughness={0.88} />
        </mesh>
        <mesh position={[wx, 0.42, -1.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.24, 10]} />
          <meshStandardMaterial color="#111827" roughness={0.88} />
        </mesh>
      </React.Fragment>
    ))}
  </group>
);

// 1. Adama Municipal Football Stadium
export const AdamaStadiumModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered, pvSiteTelemetry }) => {
  const paverMat = useMemo(() => getPaverBlockMaterial(14, 11), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA MUNICIPAL STADIUM', '#047857', '#F8FAFC'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [86, 17, 68]
  const floodLightsOn = cityPowered && windowIntensity > 0.12;

  return (
    <group>
      {/* Stadium Concrete Forecourt & Perimeter Concourse */}
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[w, 0.18, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>

      {/* Lush Football Pitch (50m x 32m) */}
      <mesh position={[2, 0.21, 0]} receiveShadow>
        <boxGeometry args={[50, 0.08, 32]} />
        <meshStandardMaterial color="#2E7D32" roughness={0.9} />
      </mesh>
      {/* Mowed Turf Stripes */}
      {[-18, -10, -2, 6, 14, 22].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.255, 0]} receiveShadow>
          <boxGeometry args={[4, 0.01, 31.8]} />
          <meshStandardMaterial color="#388E3C" roughness={0.92} />
        </mesh>
      ))}
      {/* Crisp Pitch Markings */}
      {[
        [2, 0.265, -14.5, 46, 0.22],
        [2, 0.265, 14.5, 46, 0.22],
        [-21, 0.265, 0, 0.22, 29],
        [25, 0.265, 0, 0.22, 29],
        [2, 0.265, 0, 0.22, 29],
      ].map(([lx, ly, lz, lw, ld], i) => (
        <mesh key={`line_${i}`} position={[lx, ly, lz]}>
          <boxGeometry args={[lw, 0.02, ld]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
      ))}
      <mesh position={[2, 0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.2, 4.45, 28]} />
        <meshBasicMaterial color="#F8FAFC" />
      </mesh>
      {/* Goalposts */}
      {[-21.2, 25.2].map((gx, gi) => (
        <group key={`goal_${gi}`} position={[gx, 0.25, 0]}>
          <mesh position={[0, 1.2, -2.6]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 2.4, 8]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.2, 2.6]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 2.4, 8]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 5.2, 8]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Stepped Concrete Spectator Stands (4 Sides) */}
      {[0, 1, 2, 3].map((tier) => {
        const seatColor = tier % 2 === 0 ? '#047857' : '#D97706';
        const tierH = 1.6 + tier * 1.45;
        return (
          <group key={`tier_${tier}`}>
            {/* North Stand */}
            <mesh position={[2, tierH / 2 + 0.18, -19.5 - tier * 2.6]} castShadow receiveShadow>
              <boxGeometry args={[56 + tier * 5.2, tierH, 2.5]} />
              <meshStandardMaterial color={tier === 3 ? '#CBD5E1' : seatColor} roughness={0.78} />
            </mesh>
            {/* South Stand */}
            <mesh position={[2, tierH / 2 + 0.18, 19.5 + tier * 2.6]} castShadow receiveShadow>
              <boxGeometry args={[56 + tier * 5.2, tierH, 2.5]} />
              <meshStandardMaterial color={tier === 3 ? '#CBD5E1' : seatColor} roughness={0.78} />
            </mesh>
            {/* East Stand */}
            <mesh position={[28.5 + tier * 2.6, tierH / 2 + 0.18, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.5, tierH, 36 + tier * 4.5]} />
              <meshStandardMaterial color={tier === 3 ? '#CBD5E1' : seatColor} roughness={0.78} />
            </mesh>
            {/* West Main Grandstand */}
            <mesh position={[-24.5 - tier * 2.6, tierH / 2 + 0.18, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.5, tierH, 40 + tier * 4.2]} />
              <meshStandardMaterial color={tier === 3 ? '#CBD5E1' : '#065F46'} roughness={0.75} />
            </mesh>
          </group>
        );
      })}

      {/* West Main VIP Facade Wall, Press Box & Cantilevered Roof Canopy */}
      <mesh position={[-34.5, 4.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.2, 8.8, 52]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.82} />
      </mesh>
      <group position={[-30.2, 10.6, 0]} rotation={[0, 0, -0.09]}>
        <mesh castShadow>
          <boxGeometry args={[12.5, 0.45, 52]} />
          <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.35} />
        </mesh>
        {spec.id === 'civic_adama_stadium' &&
          [-15, 0, 15].map((cz, ci) => (
            <RooftopPvAssembly
              key={`stad_pv_${ci}`}
              position={[0.4, 0.225, cz]}
              rows={3}
              cols={6}
              panelWidth={1.75}
              panelDepth={1.2}
              mountType="canopy_array"
              rackTiltDeg={4}
              siteTelemetry={pvSiteTelemetry}
              showCombinerBox={ci === 0}
            />
          ))}
      </group>
      {/* Stadium Illuminated Facade Sign */}
      <mesh position={[-36.2, 6.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[18, 2.2]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Stadium Entrance Archways & Press Windows */}
      {[-14, 0, 14].map((ez, idx) => (
        <FramedWindow
          key={`press_${idx}`}
          position={[-36.1, 4.2, ez]}
          rotationY={-Math.PI / 2}
          width={4.6}
          height={1.8}
          windowEmissive={windowEmissive}
          windowIntensity={windowIntensity}
        />
      ))}

      {/* 4 Tall Galvanized Steel Floodlight Towers (Illuminated at Night when Grid Connected) */}
      {[
        [-34, -27],
        [-34, 27],
        [36, -27],
        [36, 27],
      ].map(([fx, fz], fi) => {
        const yaw = Math.atan2(-fz, -fx);
        return (
          <group key={`flood_${fi}`} position={[fx, 0.18, fz]} rotation={[0, yaw, 0]}>
            <mesh position={[0, 8.2, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.42, 16.4, 8]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
            <mesh position={[0.45, 16.2, 0]} rotation={[0, 0, -0.35]} castShadow>
              <boxGeometry args={[0.6, 1.9, 3.8]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            <mesh position={[0.78, 16.1, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.12, 1.55, 3.4]} />
              <meshStandardMaterial
                color={floodLightsOn ? '#FEF9C3' : '#94A3B8'}
                emissive={floodLightsOn ? '#FDE047' : '#000000'}
                emissiveIntensity={floodLightsOn ? windowIntensity * 2.2 : 0}
                roughness={0.2}
              />
            </mesh>
          </group>
        );
      })}

      {/* Parked Team Bus & Cars outside West Entrance */}
      <ParkedCityCoach position={[-39.2, 0.18, -14]} rotationY={Math.PI / 2} bodyColor="#047857" />
      <CompositeParkedCar position={[-39.5, 0.18, 12]} rotationY={Math.PI / 2} color="#E2E8F0" />
      <CompositeParkedCar position={[-39.5, 0.18, 19]} rotationY={Math.PI / 2} color="#1D4ED8" />
      <ConventionalMeterBox position={[-36.2, 1.5, -24]} rotationY={-Math.PI / 2} />
      {spec.id === 'civic_adama_stadium' && (
        <RooftopPvWallEquipment position={[-36.14, 1.6, -21]} rotationY={-Math.PI / 2} siteTelemetry={pvSiteTelemetry} />
      )}
    </group>
  );
};

// 2. Rift-Valley Public Park, Fountain Plaza & Neighborhood Futsal Pitch
export const NeighborhoodParkModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(10, 8), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);

  const [w, , d] = spec.footprint; // [78, 5.5, 56]

  return (
    <group>
      {/* Lush Public Park Lawn */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#D6D3D1" gateWidth={6.5} wallHeight={1.25} />

      {/* Paved Radial Walkways & Central Fountain Plaza */}
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <boxGeometry args={[w - 6, 0.04, 3.2]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <boxGeometry args={[3.2, 0.04, d - 6]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[-8, 0.2, 0]} receiveShadow>
        <cylinderGeometry args={[7.2, 7.5, 0.1, 24]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      {/* Central Fountain Basin & Stone Jet */}
      <mesh position={[-8, 0.45, 0]} castShadow>
        <cylinderGeometry args={[3.2, 3.5, 0.55, 20]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.78} />
      </mesh>
      <mesh position={[-8, 0.68, 0]}>
        <cylinderGeometry args={[2.8, 2.8, 0.12, 20]} />
        <meshStandardMaterial color="#0284C7" roughness={0.12} metalness={0.35} />
      </mesh>
      <mesh position={[-8, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.55, 1.6, 10]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.65} />
      </mesh>

      {/* Mini Neighborhood Futsal Football Court (East half of Park) */}
      <group position={[18, 0.18, -10]}>
        <mesh receiveShadow>
          <boxGeometry args={[28, 0.06, 18]} />
          <meshStandardMaterial color="#15803D" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.16, 0.01, 16.5]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
        {[-12.5, 12.5].map((gx, gi) => (
          <mesh key={gi} position={[gx, 0.9, 0]}>
            <boxGeometry args={[0.8, 1.8, 3.6]} />
            <meshStandardMaterial color="#F8FAFC" wireframe />
          </mesh>
        ))}
      </group>

      {/* Park Cafe Gazebo Pavilion */}
      <group position={[-22, 0.18, -14]}>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <cylinderGeometry args={[4.4, 4.6, 0.24, 8]} />
          <primitive object={paverMat} attach="material" />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((pi) => {
          const a = (pi / 6) * Math.PI * 2;
          return (
            <mesh key={pi} position={[Math.cos(a) * 3.5, 1.75, Math.sin(a) * 3.5]} castShadow>
              <cylinderGeometry args={[0.1, 0.1, 3.1, 6]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
          );
        })}
        <mesh position={[0, 3.85, 0]} castShadow>
          <coneGeometry args={[4.8, 1.8, 8]} />
          <meshStandardMaterial color="#0F766E" roughness={0.65} />
        </mesh>
      </group>

      {/* Neighborhood Children Playground Area (Southwest quadrant) */}
      <group position={[16, 0.18, 14]}>
        <mesh receiveShadow>
          <boxGeometry args={[18, 0.05, 12]} />
          <meshStandardMaterial color="#E6C999" roughness={0.94} />
        </mesh>
        {/* Colorful Slide & Swing Set */}
        <mesh position={[-4.5, 1.3, 0]} castShadow>
          <boxGeometry args={[2.2, 2.4, 2.2]} />
          <meshStandardMaterial color="#E11D48" roughness={0.55} />
        </mesh>
        <mesh position={[-2.2, 1.1, 0]} rotation={[0, 0, -0.58]} castShadow>
          <boxGeometry args={[3.4, 0.14, 0.9]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.35} />
        </mesh>
        <mesh position={[3.5, 1.5, 0]} castShadow>
          <boxGeometry args={[4.2, 0.14, 0.14]} />
          <meshStandardMaterial color="#0284C7" roughness={0.4} />
        </mesh>
        {[1.6, 5.4].map((sx, i) => (
          <mesh key={i} position={[sx, 0.78, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 1.56, 6]} />
            <meshStandardMaterial color="#0284C7" roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Park Shade Trees & Wooden Benches */}
      {[
        [-28, 14],
        [-24, 18],
        [-14, 18],
        [-28, -2],
        [-4, -18],
        [4, 18],
      ].map(([tx, tz], i) => (
        <group key={`ptree_${i}`} position={[tx, 0.16, tz]}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.24, 3.0, 7]} />
            <meshStandardMaterial color="#5A4231" roughness={0.92} />
          </mesh>
          <mesh position={[0, 3.2, 0]} scale={[1.5, 0.65, 1.4]} castShadow>
            <dodecahedronGeometry args={[1.6, 1]} />
            <meshStandardMaterial color="#3F6E38" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Park Post Lamps (go dark during utility outage) */}
      {[
        [-18, 2.2],
        [2, 2.2],
        [-8, -12],
        [-8, 12],
      ].map(([lx, lz], i) => (
        <group key={`plamp_${i}`} position={[lx, 0.16, lz]}>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 3.6, 8]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
          <mesh position={[0, 3.7, 0]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshStandardMaterial
              color={cityPowered && windowIntensity > 0.1 ? '#FEF08A' : '#CBD5E1'}
              emissive={windowEmissive}
              emissiveIntensity={cityPowered ? windowIntensity * 1.4 : 0}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// 3. Adama University Campus Buildings (Library Tower, Lecture Halls, Science Labs & Dorm/Commons)
export const UniversityCampusBuildingModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(8, 6), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA UNIVERSITY', spec.accentColor, '#F8FAFC'),
    [spec.shopSignText, spec.accentColor]
  );

  const [w, , d] = spec.footprint;
  const bodyW = w - 6.0;
  const bodyD = d - 7.5;
  const floorH = 3.2;
  const totalH = spec.floors * floorH;
  const isPitched = spec.roofType === 'modern_pitched';

  return (
    <group>
      {/* Campus Courtyard Plaza & Landscaping */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[-w * 0.34, 0.21, d * 0.34]} receiveShadow>
        <boxGeometry args={[w * 0.24, 0.04, d * 0.22]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <mesh position={[w * 0.34, 0.21, d * 0.34]} receiveShadow>
        <boxGeometry args={[w * 0.24, 0.04, d * 0.22]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>

      {/* Main Academic Wing */}
      <mesh position={[0, 0.45 + totalH / 2, -0.8]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, totalH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>

      {/* Stone Entrance Portico & Glazed Vertical Atrium Core */}
      <mesh position={[0, 2.2, bodyD / 2 + 1.0]} castShadow>
        <boxGeometry args={[9.5, 4.0, 3.2]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.45 + totalH / 2, bodyD / 2 - 0.1]} castShadow>
        <boxGeometry args={[6.4, totalH + 0.8, 1.4]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.45 + totalH / 2, bodyD / 2 + 0.65]}>
        <boxGeometry args={[4.4, totalH - 1.2, 0.1]} />
        <meshStandardMaterial
          color={windowIntensity > 0.25 ? '#FDE68A' : '#1E3A8A'}
          emissive={windowEmissive}
          emissiveIntensity={windowIntensity * 0.85}
          roughness={0.14}
          metalness={0.55}
        />
      </mesh>

      {/* Institutional Banner Sign */}
      <mesh position={[0, 4.65, bodyD / 2 + 2.65]}>
        <planeGeometry args={[8.8, 0.95]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Ribbon Classroom / Library Windows & Sun-Shading Louver Bands */}
      {Array.from({ length: spec.floors }).map((_, fl) => {
        const wy = 0.45 + fl * floorH + 1.65;
        return (
          <group key={`ufl_${fl}`}>
            <mesh position={[0, 0.45 + (fl + 1) * floorH, -0.8]}>
              <boxGeometry args={[bodyW + 0.55, 0.22, bodyD + 0.55]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            {[-bodyW * 0.34, -bodyW * 0.18, bodyW * 0.18, bodyW * 0.34].map((wx, wi) => (
              <React.Fragment key={`uw_${wi}`}>
                <FramedWindow
                  position={[wx, wy, bodyD / 2 - 0.78]}
                  width={3.6}
                  height={1.45}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
                <FramedWindow
                  position={[wx, wy, -bodyD / 2 - 0.82]}
                  rotationY={Math.PI}
                  width={3.6}
                  height={1.45}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
              </React.Fragment>
            ))}
          </group>
        );
      })}

      {/* Roof Treatment: Pitched Academic Roof vs. Parapet + Mechanical Chiller Penthouse */}
      {isPitched ? (
        <>
          <mesh position={[0, 0.45 + totalH + 1.35, -0.8]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[Math.max(bodyW, bodyD) * 0.74, 2.7, 4]} />
            <meshStandardMaterial color={spec.roofColor} roughness={0.62} metalness={0.25} />
          </mesh>
          {spec.id === 'edu_university_halls_w' &&
            [-8.2, 8.2].map((px, pi) => (
              <RooftopPvAssembly
                key={`uni_hall_pv_${pi}`}
                position={[px, 12.01, 3.8]}
                rotation={[0.16, 0, 0]}
                rows={2}
                cols={5}
                panelWidth={1.85}
                panelDepth={1.22}
                mountType="pitched_flush"
                siteTelemetry={pvSiteTelemetry}
                showCombinerBox={pi === 0}
              />
            ))}
        </>
      ) : (
        <>
          <mesh position={[0, 0.45 + totalH + 0.48, -0.8]} castShadow>
            <boxGeometry args={[bodyW + 0.3, 0.9, bodyD + 0.3]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
          <mesh position={[0, 0.45 + totalH + 1.4, -1.2]} castShadow>
            <boxGeometry args={[6.8, 1.8, 5.2]} />
            <primitive object={accentMat} attach="material" />
          </mesh>
          <RooftopWaterTank position={[-bodyW * 0.32, 0.45 + totalH + 0.85, -3.2]} capacityLiters={5000} />
          <RooftopWaterTank position={[bodyW * 0.32, 0.45 + totalH + 0.85, -3.2]} capacityLiters={5000} />
          {spec.id === 'edu_university_library' &&
            [-8.2, 8.2].map((px, pi) => (
              <RooftopPvAssembly
                key={`uni_lib_pv_${pi}`}
                position={[px, 0.45 + totalH + 0.93, 5.2]}
                rows={2}
                cols={5}
                panelWidth={1.95}
                panelDepth={1.22}
                mountType="flat_rack"
                rackTiltDeg={12}
                siteTelemetry={pvSiteTelemetry}
                showCombinerBox={pi === 0}
              />
            ))}
        </>
      )}

      {/* Campus Basketball Half-Court beside Science Labs */}
      {spec.id === 'edu_university_labs_e' && (
        <group position={[0, 0.21, d / 2 - 2.6]}>
          <mesh receiveShadow>
            <boxGeometry args={[14, 0.04, 4.5]} />
            <meshStandardMaterial color="#0284C7" roughness={0.78} />
          </mesh>
        </group>
      )}

      <CompositeParkedCar position={[-w * 0.32, 0.2, d / 2 - 2.0]} color="#E2E8F0" />
      <CompositeParkedCar position={[w * 0.32, 0.2, d / 2 - 2.0]} color="#475569" />
      <ConventionalMeterBox position={[bodyW / 2 + 0.05, 1.4, 2]} rotationY={Math.PI / 2} />
      {(spec.id === 'edu_university_halls_w' || spec.id === 'edu_university_library') && (
        <RooftopPvWallEquipment
          position={[-bodyW / 2 - 0.04, 1.5, -0.8]}
          rotationY={-Math.PI / 2}
          siteTelemetry={pvSiteTelemetry}
        />
      )}
    </group>
  );
};

// 4. Primary & Secondary Public School Campus + Verandas + Flagpole
export const PrimarySecondarySchoolModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor), [spec.roofColor]);
  const paverMat = useMemo(() => getPaverBlockMaterial(10, 5), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA MODEL SECONDARY SCHOOL', '#1D4ED8', '#F8FAFC'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [54, 7.6, 28]
  const wingW = 44;
  const wingD = 10.5;
  const wallH = 6.2;

  return (
    <group>
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[w, 0.18, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#E5DDD0" gateWidth={5.2} wallHeight={1.65} />

      {/* Main 2-Storey Classroom Wing */}
      <mesh position={[0, 0.38 + wallH / 2, -5.5]} castShadow receiveShadow>
        <boxGeometry args={[wingW, wallH, wingD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Side Admin Wing */}
      <mesh position={[-16.5, 0.38 + wallH / 2, 2.5]} castShadow receiveShadow>
        <boxGeometry args={[11, wallH, 9.5]} />
        <primitive object={accentMat} attach="material" />
      </mesh>

      {/* Open-Air Veranda Corridor Slab & Railings */}
      <mesh position={[0, 3.48, 0.45]} castShadow>
        <boxGeometry args={[wingW + 0.4, 0.22, 1.9]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[0, 4.15, 1.32]}>
        <boxGeometry args={[wingW + 0.2, 0.1, 0.08]} />
        <primitive object={steelMat} attach="material" />
      </mesh>

      {/* Pitched Qorqoro Roof */}
      <mesh position={[0, 0.38 + wallH + 1.15, -5.5]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.55, 1]} castShadow>
        <coneGeometry args={[wingW * 0.54, 3.8, 4]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      {spec.id === 'edu_primary_secondary_school' && (
        <RooftopPvAssembly
          position={[0, 8.43, -2.7]}
          rotation={[0.124, 0, 0]}
          rows={2}
          cols={8}
          panelWidth={2.05}
          panelDepth={1.22}
          mountType="pitched_flush"
          siteTelemetry={pvSiteTelemetry}
        />
      )}
      <mesh position={[-16.5, 0.38 + wallH + 0.95, 2.5]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[8.5, 1.9, 4]} />
        <primitive object={roofMat} attach="material" />
      </mesh>

      {/* Classroom Windows on Both Floors */}
      {[-16, -9.5, -3, 3.5, 10, 16.5].map((wx, idx) => (
        <React.Fragment key={`cw_${idx}`}>
          <FramedWindow
            position={[wx, 1.85, -0.22]}
            width={2.5}
            height={1.2}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
          <FramedWindow
            position={[wx, 4.85, -0.22]}
            width={2.5}
            height={1.2}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        </React.Fragment>
      ))}

      {/* School Assembly Flagpole & Sign */}
      <mesh position={[4, 4.6, 5.5]} castShadow>
        <cylinderGeometry args={[0.05, 0.08, 8.8, 8]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[4.85, 8.2, 5.5]}>
        <boxGeometry args={[1.6, 0.95, 0.05]} />
        <meshStandardMaterial color="#16A34A" roughness={0.6} />
      </mesh>
      <mesh position={[4.85, 8.2, 5.53]}>
        <boxGeometry args={[1.6, 0.32, 0.02]} />
        <meshStandardMaterial color="#FACC15" roughness={0.6} />
      </mesh>
      <mesh position={[0, 3.9, 1.4]}>
        <planeGeometry args={[11.5, 0.85]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      <ConventionalMeterBox position={[wingW / 2 + 0.05, 1.4, -5.5]} rotationY={Math.PI / 2} />
      {spec.id === 'edu_primary_secondary_school' && (
        <RooftopPvWallEquipment
          position={[-wingW / 2 - 0.04, 1.5, -5.5]}
          rotationY={-Math.PI / 2}
          siteTelemetry={pvSiteTelemetry}
        />
      )}
    </group>
  );
};

// 5. School Sports Pitch & Athletics Ground
export const SchoolPitchModel: React.FC<{ spec: UrbanBuildingSpec }> = ({ spec }) => {
  const [w, , d] = spec.footprint;
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <meshStandardMaterial color="#B45309" roughness={0.92} />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#D6D3D1" gateWidth={4.5} wallHeight={1.5} />
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[w - 8, 0.05, d - 7]} />
        <meshStandardMaterial color="#2E7D32" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.215, 0]}>
        <boxGeometry args={[0.18, 0.01, d - 8]} />
        <meshBasicMaterial color="#F8FAFC" />
      </mesh>
      {[-(w - 10) / 2, (w - 10) / 2].map((gx, i) => (
        <mesh key={i} position={[gx, 1.0, 0]}>
          <boxGeometry args={[0.9, 1.85, 4.2]} />
          <meshStandardMaterial color="#F8FAFC" wireframe />
        </mesh>
      ))}
    </group>
  );
};

// 6. Bright-Start Daycare & Kindergarten (Colorful Buildings + Safe Playground)
export const DaycareKindergartenModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered, pvSiteTelemetry }) => {
  const paverMat = useMemo(() => getPaverBlockMaterial(6, 5), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'BRIGHT-START KINDERGARTEN', '#E11D48', '#FEF3C7'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [30, 5.2, 22]

  return (
    <group>
      <mesh position={[0, 0.09, 0]} receiveShadow>
        <boxGeometry args={[w, 0.18, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[6.5, 0.19, 1.5]} receiveShadow>
        <boxGeometry args={[12.5, 0.04, 15.5]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#FDE68A" gateWidth={3.8} wallHeight={1.45} />

      {/* Three Colorful Classroom Pods */}
      {[
        { x: -9.5, col: '#FEF3C7', roof: '#0284C7' },
        { x: -3.2, col: '#DBEAFE', roof: '#E11D48' },
        { x: 3.1, col: '#DCFCE7', roof: '#D97706' },
      ].map((pod, idx) => (
        <group key={idx} position={[pod.x, 0.18, -3.4]}>
          <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[6.1, 3.3, 8.4]} />
            <meshStandardMaterial color={pod.col} roughness={0.85} />
          </mesh>
          <mesh position={[0, 4.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[5.4, 1.55, 4]} />
            <meshStandardMaterial color={pod.roof} roughness={0.55} />
          </mesh>
          <FramedWindow
            position={[0, 1.7, 4.22]}
            width={2.2}
            height={1.25}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
          {spec.id === 'edu_daycare_kg' && (
            <RooftopPvAssembly
              position={[0, 4.07, 1.75]}
              rotation={[0.386, 0, 0]}
              rows={1}
              cols={2}
              panelWidth={1.55}
              panelDepth={1.15}
              mountType="pitched_flush"
              siteTelemetry={pvSiteTelemetry}
              showCombinerBox={idx === 0}
            />
          )}
        </group>
      ))}

      {/* Kindergarten Entrance Banner */}
      <mesh position={[-3.2, 3.55, 1.15]}>
        <planeGeometry args={[8.5, 0.8]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Playground Equipment on East Lawn */}
      <group position={[7.2, 0.22, 1.5]}>
        <mesh position={[-2.2, 1.1, -2.5]} castShadow>
          <boxGeometry args={[1.8, 2.2, 1.8]} />
          <meshStandardMaterial color="#EF4444" roughness={0.5} />
        </mesh>
        <mesh position={[-0.2, 0.9, -2.5]} rotation={[0, 0, -0.58]} castShadow>
          <boxGeometry args={[2.8, 0.12, 0.85]} />
          <meshStandardMaterial color="#FACC15" roughness={0.35} />
        </mesh>
        <mesh position={[2.2, 1.25, 2.2]} castShadow>
          <boxGeometry args={[3.4, 0.12, 0.12]} />
          <meshStandardMaterial color="#0284C7" roughness={0.4} />
        </mesh>
        <mesh position={[0.7, 0.65, 2.2]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 1.3, 6]} />
          <meshStandardMaterial color="#0284C7" />
        </mesh>
        <mesh position={[3.7, 0.65, 2.2]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 1.3, 6]} />
          <meshStandardMaterial color="#0284C7" />
        </mesh>
      </group>
      <ConventionalMeterBox position={[-12.6, 1.3, -3.4]} rotationY={-Math.PI / 2} />
      {spec.id === 'edu_daycare_kg' && (
        <RooftopPvWallEquipment
          position={[-12.58, 1.35, -1.2]}
          rotationY={-Math.PI / 2}
          siteTelemetry={pvSiteTelemetry}
        />
      )}
    </group>
  );
};

// 7. Adama Central Bus & Taxi Terminal (Menahariya)
export const BusTerminalModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA MENAHARIYA · TRANSIT', '#0369A1', '#F8FAFC'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [46, 6.5, 24]

  return (
    <group>
      {/* Terminal Asphalt Apron & Passenger Island Platforms */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <meshStandardMaterial color="#334155" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.2, -5.5]} receiveShadow>
        <boxGeometry args={[w - 4, 0.24, 5.2]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
      </mesh>

      {/* Ticket & Dispatch Office Hall */}
      <mesh position={[0, 2.2, -6.5]} castShadow receiveShadow>
        <boxGeometry args={[28, 3.8, 5.2]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Cantilevered Bus Boarding Canopy */}
      <mesh position={[0, 4.65, -2.5]} rotation={[0.07, 0, 0]} castShadow>
        <boxGeometry args={[38, 0.32, 11.5]} />
        <meshStandardMaterial color="#1E3A8A" roughness={0.45} metalness={0.3} />
      </mesh>
      {[-15, -5, 5, 15].map((px, i) => (
        <mesh key={i} position={[px, 2.4, 2.2]} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 4.4, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, 4.75, 3.3]}>
        <planeGeometry args={[14, 1.05]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
      {[-9, 0, 9].map((wx, i) => (
        <FramedWindow
          key={i}
          position={[wx, 2.1, -3.86]}
          width={4.2}
          height={1.8}
          windowEmissive={windowEmissive}
          windowIntensity={windowIntensity}
        />
      ))}

      {/* Parked City Coaches & Blue Minibuses in Boarding Bays */}
      <ParkedCityCoach position={[-13, 0.16, 4.5]} rotationY={0.28} bodyColor="#1D4ED8" />
      <ParkedCityCoach position={[2, 0.16, 4.5]} rotationY={0.28} bodyColor="#0369A1" />
      <CompositeParkedCar position={[14, 0.16, 4.5]} rotationY={0.28} color="#1D4ED8" />
      <CompositeParkedCar position={[19, 0.16, 4.5]} rotationY={0.28} color="#CA8A04" />
      <ConventionalMeterBox position={[14.05, 1.4, -6.5]} rotationY={Math.PI / 2} />
    </group>
  );
};

// 8. Adama Rift Grand Hotel & Cafe (G+4)
export const GrandHotelModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(7, 6), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'RIFT GRAND HOTEL', '#B45309', '#FEF3C7'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [28, 17, 22]
  const bodyW = w - 5;
  const bodyD = d - 7;
  const wallH = 14.8;

  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor={spec.wallColor} gateWidth={5.0} wallHeight={1.4} />

      <mesh position={[0, 0.4 + wallH / 2, -1]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, wallH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Porte-Cochere Canopy & Lobby Glass */}
      <mesh position={[0, 3.6, bodyD / 2 + 1.2]} castShadow>
        <boxGeometry args={[9.2, 0.36, 4.2]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 1.9, bodyD / 2 - 0.92]}>
        <boxGeometry args={[7.4, 3.0, 0.12]} />
        <meshStandardMaterial
          color="#0F172A"
          emissive={windowEmissive}
          emissiveIntensity={windowIntensity * 0.85}
          roughness={0.14}
          metalness={0.55}
        />
      </mesh>
      <mesh position={[0, 4.1, bodyD / 2 + 3.35]}>
        <planeGeometry args={[8.6, 0.9]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {[1, 2, 3, 4].map((fl) => {
        const y = 0.4 + fl * 2.95 + 1.2;
        return (
          <group key={`hfl_${fl}`}>
            <mesh position={[0, 0.4 + fl * 2.95, -1]}>
              <boxGeometry args={[bodyW + 0.45, 0.2, bodyD + 0.45]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            {[-7.2, 0, 7.2].map((wx, wi) => (
              <FramedWindow
                key={`hw_${wi}`}
                position={[wx, y, bodyD / 2 - 0.98]}
                width={3.1}
                height={1.35}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
              />
            ))}
          </group>
        );
      })}
      {/* Rooftop Pergola & Water Tanks */}
      <mesh position={[0, 0.4 + wallH + 0.45, -1]} castShadow>
        <boxGeometry args={[bodyW + 0.3, 0.85, bodyD + 0.3]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <RooftopWaterTank position={[6.5, 0.4 + wallH + 0.85, -3]} capacityLiters={4000} />
      <CompositeParkedCar position={[-6.5, 0.2, d / 2 - 2.2]} color="#E2E8F0" />
      <CompositeParkedCar position={[6.5, 0.2, d / 2 - 2.2]} color="#1E293B" />
      <ConventionalMeterBox position={[bodyW / 2 + 0.05, 1.4, -1]} rotationY={Math.PI / 2} />
    </group>
  );
};

// 9. Adama General Clinic & Community Pharmacy (Conventional Grid)
export const ClinicPharmacyModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const paverMat = useMemo(() => getPaverBlockMaterial(8, 6), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA GENERAL CLINIC', '#0D9488', '#F8FAFC'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [34, 7.6, 26]
  const bodyW = 24;
  const bodyD = 12;
  const wallH = 6.2;

  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#E2E8F0" gateWidth={4.8} wallHeight={1.6} />

      <mesh position={[0, 0.4 + wallH / 2, -2]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, wallH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Emergency Ambulance Canopy */}
      <mesh position={[-6.5, 3.2, 5.4]} castShadow>
        <boxGeometry args={[7.4, 0.35, 3.6]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      {/* Medical Red Cross Emblem */}
      <group position={[0, 5.1, 4.12]}>
        <mesh>
          <boxGeometry args={[1.4, 0.42, 0.12]} />
          <meshStandardMaterial
            color="#DC2626"
            emissive={cityPowered ? '#DC2626' : '#000000'}
            emissiveIntensity={cityPowered ? 0.55 : 0}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.42, 1.4, 0.12]} />
          <meshStandardMaterial
            color="#DC2626"
            emissive={cityPowered ? '#DC2626' : '#000000'}
            emissiveIntensity={cityPowered ? 0.55 : 0}
          />
        </mesh>
      </group>
      <mesh position={[2.5, 3.85, 4.1]}>
        <planeGeometry args={[10.5, 0.85]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {[-7, 0, 7].map((wx, i) => (
        <React.Fragment key={i}>
          <FramedWindow
            position={[wx, 1.8, 4.04]}
            width={2.6}
            height={1.25}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
          <FramedWindow
            position={[wx, 4.7, 4.04]}
            width={2.6}
            height={1.25}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        </React.Fragment>
      ))}
      <mesh position={[0, 0.4 + wallH + 0.35, -2]} castShadow>
        <boxGeometry args={[bodyW + 0.3, 0.7, bodyD + 0.3]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <RooftopWaterTank position={[8, 0.4 + wallH + 0.7, -3]} capacityLiters={3000} />
      <CompositeParkedCar position={[-6.5, 0.2, 6.2]} color="#FFFFFF" isPickup />
      <CompositeParkedCar position={[6.5, 0.2, 7.6]} color="#0D9488" />
      <ConventionalMeterBox position={[bodyW / 2 + 0.05, 1.4, -2]} rotationY={Math.PI / 2} />
    </group>
  );
};

// 10. Adama Gebeya Covered Market & Merchant Stalls
export const GebeyaMarketModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, cityPowered }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor), [spec.roofColor]);
  const paverMat = useMemo(() => getPaverBlockMaterial(8, 8), []);
  const signTex = useMemo(
    () => getShopSignTexture(spec.shopSignText || 'ADAMA GEBEYA · CENTRAL MARKET', '#C2410C', '#FEF3C7'),
    [spec.shopSignText]
  );

  const [w, , d] = spec.footprint; // [34, 7, 32]
  const awningColors = ['#DC2626', '#D97706', '#0284C7', '#15803D'];

  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      {/* Main Covered Market Hall */}
      <mesh position={[0, 2.35, -1.5]} castShadow receiveShadow>
        <boxGeometry args={[24, 4.4, 18]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Raised Clerestory + Wide Corrugated Roof */}
      <mesh position={[0, 5.2, -1.5]} rotation={[0, Math.PI / 4, 0]} scale={[1.1, 0.52, 1]} castShadow>
        <coneGeometry args={[17.8, 3.6, 4]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <mesh position={[0, 4.3, 7.6]}>
        <planeGeometry args={[12.0, 1.0]} />
        <meshBasicMaterial map={signTex} />
      </mesh>

      {/* Colorful Outdoor Vendor Stalls & Awnings */}
      {[-9, -3, 3, 9].map((sx, idx) => (
        <group key={idx} position={[sx, 0.16, 10.2]}>
          <mesh position={[0, 1.25, 0]} castShadow>
            <boxGeometry args={[4.4, 2.3, 3.2]} />
            <meshStandardMaterial color="#E5DDD0" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.65, 0.4]} rotation={[0.24, 0, 0]} castShadow>
            <boxGeometry args={[4.8, 0.14, 3.8]} />
            <meshStandardMaterial color={awningColors[idx % awningColors.length]} roughness={0.62} />
          </mesh>
        </group>
      ))}
      <CompositeParkedCar position={[11, 0.16, 14]} rotationY={0.2} color="#B45309" isPickup />
      <ConventionalMeterBox position={[12.05, 1.4, -1.5]} rotationY={Math.PI / 2} />
    </group>
  );
};

// 11. Ethiopian Octagonal Orthodox Church Compound (St. Gabriel)
export const OrthodoxChurchModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor), [spec.roofColor]);
  const paverMat = useMemo(() => getPaverBlockMaterial(7, 7), []);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);

  const [w, , d] = spec.footprint; // [30, 16, 28]

  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <cylinderGeometry args={[10.5, 10.8, 0.08, 8]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#E7E0D3" gateWidth={4.2} wallHeight={1.8} />

      {/* Stepped Basalt Plinth */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[8.4, 8.9, 0.78, 8]} />
        <meshStandardMaterial color="#78716C" roughness={0.9} />
      </mesh>
      {/* Main Octagonal Sanctuary Drum */}
      <mesh position={[0, 4.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[7.5, 7.6, 6.4, 8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Conical Octagonal Roof + Upper Dome + Gilded Ethiopian Cross Finial */}
      <mesh position={[0, 8.85, 0]} castShadow>
        <coneGeometry args={[8.9, 3.2, 8]} />
        <primitive object={roofMat} attach="material" />
      </mesh>
      <mesh position={[0, 10.65, 0]} castShadow>
        <cylinderGeometry args={[2.1, 2.3, 1.4, 8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[0, 11.7, 0]} castShadow>
        <sphereGeometry args={[2.0, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#D97706" metalness={0.72} roughness={0.28} />
      </mesh>
      {/* Gilded Cross */}
      <mesh position={[0, 14.3, 0]}>
        <boxGeometry args={[0.18, 1.6, 0.18]} />
        <meshStandardMaterial color="#FACC15" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, 14.55, 0]}>
        <boxGeometry args={[0.95, 0.18, 0.18]} />
        <meshStandardMaterial color="#FACC15" metalness={0.82} roughness={0.22} />
      </mesh>

      {/* Arched Sanctuary Windows */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((wi) => {
        const ang = (wi / 8) * Math.PI * 2;
        return (
          <mesh
            key={wi}
            position={[Math.sin(ang) * 7.56, 4.1, Math.cos(ang) * 7.56]}
            rotation={[0, ang, 0]}
          >
            <boxGeometry args={[1.45, 2.4, 0.12]} />
            <meshStandardMaterial
              color="#0F172A"
              emissive={windowEmissive}
              emissiveIntensity={windowIntensity * 0.85}
              roughness={0.18}
            />
          </mesh>
        );
      })}

      {/* Separate Bell Tower (Dewel) */}
      <group position={[-10.5, 0.16, 9.2]}>
        <mesh position={[0, 4.2, 0]} castShadow>
          <boxGeometry args={[2.6, 8.4, 2.6]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[0, 9.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.3, 1.8, 4]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
      </group>
      <ConventionalMeterBox position={[7.6, 1.4, 0]} rotationY={Math.PI / 2} />
    </group>
  );
};
