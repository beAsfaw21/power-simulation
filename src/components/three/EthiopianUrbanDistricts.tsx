import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DistributedPvStepSummary,
  RooftopPvSiteTelemetry,
} from '../../types/microgrid';
import {
  CONVENTIONAL_POLES,
  CONVENTIONAL_SPANS,
  CONVENTIONAL_TRANSFORMERS,
  ConventionalTransformerSpec,
  PCC_INTERTIE_SPEC,
  URBAN_BUILDINGS,
  UrbanBuildingSpec,
} from '../../engine/urbanCityLayout';
import { generateCatenaryPoints } from '../../engine/spatialLayout';
import {
  getCachedBasicMaterial,
  getCachedStandardMaterial,
  getCompoundLawnMaterial,
  getConcreteTrimMaterial,
  getCopperMaterial,
  getCorrugatedIronMaterial,
  getGalvanizedSteelMaterial,
  getPaverBlockMaterial,
  getPorcelainInsulatorMaterial,
  getSafetySignTexture,
  getShopSignTexture,
  getSpunConcretePoleMaterial,
  getStuccoMaterial,
  getTransformerTankMaterial,
  getWoodPoleMaterial,
} from './proceduralMaterials';
import {
  GeometryPart,
  getSharedBoxGeometry,
  getSharedCylinderGeometry,
  mergeStaticParts,
} from './sharedPrimitives';
import {
  CompoundWallWithGate,
  ConventionalMeterBox,
  FramedWindow,
} from './EthiopianBuildings';
import {
  RooftopPvAssembly,
  RooftopPvWallEquipment,
} from './RooftopPvAssembly';
import {
  AdamaStadiumModel,
  BusTerminalModel,
  ClinicPharmacyModel,
  DaycareKindergartenModel,
  GebeyaMarketModel,
  GrandHotelModel,
  NeighborhoodParkModel,
  OrthodoxChurchModel,
  PrimarySecondarySchoolModel,
  SchoolPitchModel,
  UniversityCampusBuildingModel,
} from './PublicCivicDistricts';
import { AdamaUniversityCampusGrounds } from './AdamaUniversityCampus';

// Multi-part composite parked vehicle (wheels, body chassis, glazed cabin, headlights)
export const CompositeParkedCar: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  color?: string;
  isPickup?: boolean;
}> = React.memo(({ position, rotationY = 0, color = '#CBD5E1', isPickup = false }) => {
  const chassisGeo = getSharedBoxGeometry(3.9, 0.56, 1.68);
  const cabinGeo = getSharedBoxGeometry(isPickup ? 1.75 : 2.2, 0.52, 1.48);
  const glassGeo = getSharedBoxGeometry(isPickup ? 1.8 : 2.26, 0.36, 1.52);
  const tireGeo = getSharedCylinderGeometry(0.28, 0.28, 0.22, 8);

  const bodyMat = getCachedStandardMaterial(`car_body_${color}`, { color, roughness: 0.36, metalness: 0.42 });
  const cabinMat = getCachedStandardMaterial(`car_cabin_${color}`, { color, roughness: 0.38, metalness: 0.38 });
  const glassMat = getCachedStandardMaterial('car_glass', { color: '#1E293B', roughness: 0.14, metalness: 0.55 });
  const tireMat = getCachedStandardMaterial('car_tire', { color: '#111827', roughness: 0.85 });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.48, 0]} geometry={chassisGeo} material={bodyMat} castShadow />
      <mesh position={[isPickup ? 0.35 : -0.15, 0.96, 0]} geometry={cabinGeo} material={cabinMat} />
      <mesh position={[isPickup ? 0.35 : -0.15, 0.98, 0]} geometry={glassGeo} material={glassMat} />
      {[
        [-1.18, 0.28, 0.78],
        [-1.18, 0.28, -0.78],
        [1.18, 0.28, 0.78],
        [1.18, 0.28, -0.78],
      ].map(([wx, wy, wz], i) => (
        <mesh key={i} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]} geometry={tireGeo} material={tireMat} />
      ))}
    </group>
  );
});

// 1. G+5 and G+6 Modern Ethiopian Urban Apartments
const ApartmentBuildingModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(5, 4), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const signTex = useMemo(
    () =>
      spec.shopSignText
        ? getShopSignTexture(spec.shopSignText, spec.accentColor, '#F8FAFC')
        : null,
    [spec.shopSignText, spec.accentColor]
  );

  const [w, , d] = spec.footprint;
  const bodyW = w - 4.2;
  const bodyD = d - 4.8;
  const groundH = 3.5;
  const upperFloorH = 2.95;
  const upperFloors = spec.floors - 1; // 5 for G+5, 6 for G+6
  const totalWallH = groundH + upperFloors * upperFloorH;
  const frontZ = bodyD / 2;
  const backZ = -bodyD / 2;

  return (
    <group>
      {/* Paved compound & front parking apron */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.2} depth={d - 0.2} wallColor={spec.wallColor} gateWidth={4.2} wallHeight={1.65} />

      {/* Parked cars in compound forecourt (parallel to street, clear of gate and front wall) */}
      <CompositeParkedCar position={[-5.8, 0.2, frontZ + 1.05]} rotationY={0} color="#E2E8F0" />
      <CompositeParkedCar position={[5.8, 0.2, frontZ + 1.05]} rotationY={0} color="#3B82F6" />

      {/* Reinforced concrete plinth */}
      <mesh position={[0, 0.36, -0.4]} receiveShadow>
        <boxGeometry args={[bodyW + 0.4, 0.36, bodyD + 0.4]} />
        <meshStandardMaterial color="#64748B" roughness={0.88} />
      </mesh>

      {/* Main multi-storey structural tower */}
      <mesh position={[0, 0.54 + totalWallH / 2, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, totalWallH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>

      {/* Vertical Accent Wing & Protruding Curtain-Wall Glazed Staircase/Elevator Core */}
      <mesh position={[0, 0.54 + totalWallH / 2 + 0.65, frontZ - 0.15]} castShadow>
        <boxGeometry args={[3.8, totalWallH + 1.3, 1.55]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.54 + totalWallH / 2 + 0.35, frontZ + 0.66]}>
        <boxGeometry args={[2.15, totalWallH - 1.1, 0.09]} />
        <meshStandardMaterial
          color={windowIntensity > 0.25 ? '#FDE68A' : '#1E40AF'}
          emissive={windowEmissive}
          emissiveIntensity={windowIntensity * 0.85}
          roughness={0.12}
          metalness={0.55}
        />
      </mesh>
      {/* Horizontal Aluminum Mullions across Stairwell Curtain Wall */}
      {Array.from({ length: upperFloors }).map((_, mIdx) => (
        <mesh key={`m_${mIdx}`} position={[0, 0.54 + groundH + mIdx * upperFloorH, frontZ + 0.72]}>
          <boxGeometry args={[2.22, 0.12, 0.06]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}

      {/* Ground-Floor Commercial Retail Bays OR Residential Entrance Arcade */}
      <mesh position={[0, 0.54 + groundH, -0.4]} castShadow>
        <boxGeometry args={[bodyW + 0.65, 0.28, bodyD + 0.65]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {spec.hasGroundRetail ? (
        <>
          {[-5.4, 5.4].map((sx, idx) => (
            <group key={idx} position={[sx, 1.9, frontZ - 0.36]}>
              <mesh>
                <boxGeometry args={[5.5, 2.45, 0.1]} />
                <meshStandardMaterial
                  color="#0F172A"
                  emissive={windowEmissive}
                  emissiveIntensity={windowIntensity * 0.68}
                  roughness={0.16}
                  metalness={0.48}
                />
              </mesh>
              {/* Vibrant Ethiopian Shopfront Awning */}
              <mesh position={[0, 1.48, 0.72]} rotation={[0.16, 0, 0]} castShadow>
                <boxGeometry args={[5.9, 0.14, 1.45]} />
                <meshStandardMaterial color={idx === 0 ? spec.accentColor : '#0284C7'} roughness={0.45} />
              </mesh>
            </group>
          ))}
          {signTex && (
            <group position={[0, 3.88, frontZ + 0.72]}>
              <mesh>
                <boxGeometry args={[7.4, 0.84, 0.1]} />
                <meshStandardMaterial color="#1E293B" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.055]}>
                <planeGeometry args={[7.2, 0.72]} />
                <meshBasicMaterial map={signTex} />
              </mesh>
            </group>
          )}
        </>
      ) : (
        [-5.4, 5.4].map((wx, i) => (
          <FramedWindow
            key={i}
            position={[wx, 2.15, frontZ - 0.36]}
            width={2.7}
            height={1.2}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        ))
      )}

      {/* Upper Floors: Floor Slab Belt Courses, Wraparound Glass Balconies & Recessed Windows */}
      {Array.from({ length: upperFloors }).map((_, flIdx) => {
        const floorBaseY = 0.54 + groundH + flIdx * upperFloorH;
        const winY = floorBaseY + 1.55;
        return (
          <group key={flIdx}>
            {/* Concrete Slab Belt Band */}
            <mesh position={[0, floorBaseY + upperFloorH, -0.4]}>
              <boxGeometry args={[bodyW + 0.42, 0.22, bodyD + 0.42]} />
              <primitive object={trimMat} attach="material" />
            </mesh>

            {/* Left & Right Stacked Wraparound Balconies + Corner Piers + Framed Windows */}
            {[-5.4, 5.4].map((bx, bi) => {
              const sideSign = bi === 0 ? -1 : 1;
              return (
                <React.Fragment key={bi}>
                  {/* Cantilevered front & side wraparound slab */}
                  <mesh position={[bx + sideSign * 0.35, floorBaseY + 0.09, frontZ + 0.28]} castShadow>
                    <boxGeometry args={[5.0, 0.16, 1.32]} />
                    <primitive object={trimMat} attach="material" />
                  </mesh>
                  {/* Tinted glass balcony balustrade */}
                  <mesh position={[bx + sideSign * 0.35, floorBaseY + 0.56, frontZ + 0.9]}>
                    <boxGeometry args={[5.0, 0.82, 0.06]} />
                    <meshStandardMaterial color="#0F172A" metalness={0.62} roughness={0.22} transparent opacity={0.78} />
                  </mesh>
                  {/* Side glass wrap return */}
                  <mesh position={[bx + sideSign * 2.82, floorBaseY + 0.56, frontZ + 0.28]}>
                    <boxGeometry args={[0.06, 0.82, 1.28]} />
                    <meshStandardMaterial color="#0F172A" metalness={0.62} roughness={0.22} transparent opacity={0.78} />
                  </mesh>
                  {/* Top stainless handrail */}
                  <mesh position={[bx + sideSign * 0.35, floorBaseY + 0.98, frontZ + 0.9]}>
                    <boxGeometry args={[5.05, 0.06, 0.08]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                  <FramedWindow
                    position={[bx, winY, frontZ - 0.38]}
                    width={3.1}
                    height={1.25}
                    windowEmissive={windowEmissive}
                    windowIntensity={windowIntensity}
                  />
                  <FramedWindow
                    position={[bx, winY, backZ - 0.42]}
                    rotationY={Math.PI}
                    width={2.9}
                    height={1.2}
                    windowEmissive={windowEmissive}
                    windowIntensity={windowIntensity}
                  />
                </React.Fragment>
              );
            })}

            {/* Side Facade Windows + Split AC Outdoor Condenser Box */}
            {[-bodyW / 2 - 0.02, bodyW / 2 + 0.02].map((sx, si) => (
              <React.Fragment key={si}>
                <FramedWindow
                  position={[sx, winY, -2.6]}
                  rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2}
                  width={2.3}
                  height={1.15}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
                <FramedWindow
                  position={[sx, winY, 1.8]}
                  rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2}
                  width={2.3}
                  height={1.15}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
                {flIdx % 2 === 0 && (
                  <mesh position={[sx + (si === 0 ? -0.18 : 0.18), floorBaseY + 0.65, -0.4]}>
                    <boxGeometry args={[0.28, 0.48, 0.68]} />
                    <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
                  </mesh>
                )}
              </React.Fragment>
            ))}
          </group>
        );
      })}

      {/* Rooftop Parapet Walls, Stair/Elevator Penthouse & Sintex Water Tanks */}
      <mesh position={[0, 0.54 + totalWallH + 0.52, -0.4]} castShadow>
        <boxGeometry args={[bodyW + 0.2, 0.96, bodyD + 0.2]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.54 + totalWallH + 2.05, -0.6]} castShadow>
        <boxGeometry args={[4.4, 2.2, 3.8]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.54 + totalWallH + 3.22, -0.6]}>
        <boxGeometry args={[4.8, 0.2, 4.2]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {[-5.2, -3.5, 4.8].map((tx, i) => (
        <group key={i} position={[tx, 0.54 + totalWallH + 1.0, -2.6]}>
          <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[1.3, 0.5, 1.3]} />
            <primitive object={steelMat} attach="material" />
          </mesh>
          <mesh position={[0, 1.25, 0]} castShadow>
            <cylinderGeometry args={[0.72, 0.72, 1.45, 12]} />
            <meshStandardMaterial color={i === 1 ? '#1E293B' : '#0284C7'} roughness={0.42} />
          </mesh>
        </group>
      ))}

      {/* Selected Participating Apartment Rooftop Solar PV (Tilted Flat-Roof Racking + Wall Inverter) */}
      {(spec.id === 'apt_g6_adama_plaza' ||
        spec.id === 'apt_g5_oasis_res' ||
        spec.id === 'apt_g6_south_gateway' ||
        spec.id === 'apt_g4_south_parkview') && (
        <>
          {[-5.6, 5.6].map((px, pi) => (
            <RooftopPvAssembly
              key={`apt_pv_${pi}`}
              position={[px, 0.54 + totalWallH + 1.02, 2.8]}
              rotation={[0, Math.abs(spec.rotationY - Math.PI) < 0.2 ? Math.PI : 0, 0]}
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
          <RooftopPvWallEquipment
            position={[-bodyW / 2 - 0.04, 1.5, -0.4]}
            rotationY={-Math.PI / 2}
            siteTelemetry={pvSiteTelemetry}
          />
        </>
      )}

      {/* Conventional Utility Analog Meter Cabinet (NO smart LEDs) */}
      <ConventionalMeterBox position={[-bodyW / 2 - 0.1, 1.4, 2.8]} rotationY={-Math.PI / 2} />
    </group>
  );
};

// 2. Modern Real-Estate Villas, Semi-Detached Duplexes & Terrace Townhouses
const RealEstateHomeModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor, 0.35), [spec.roofColor]);
  const lawnMat = useMemo(() => getCompoundLawnMaterial(), []);
  const paverMat = useMemo(() => getPaverBlockMaterial(4, 3), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);

  const [w, , d] = spec.footprint;
  const isDuplexOrRow = spec.category === 'duplex_townhouse' || spec.category === 'townhouse_row';
  const unitCount = spec.category === 'townhouse_row' ? 3 : spec.category === 'duplex_townhouse' ? 2 : 1;
  const houseW = w - 3.0;
  const houseD = d - 5.8;
  const wallH = spec.floors === 3 ? 8.8 : 5.9;

  return (
    <group>
      {/* Compound Garden Lawn & Paved Driveway Apron aligned to front gate */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={lawnMat} attach="material" />
      </mesh>
      <mesh position={[w * 0.16, 0.11, d * 0.25]} receiveShadow>
        <boxGeometry args={[w * 0.46, 0.18, d * 0.44]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <CompoundWallWithGate width={w - 0.2} depth={d - 0.2} wallColor={spec.wallColor} gateWidth={3.4} wallHeight={1.7} />

      {/* Parked family car cleanly inside driveway courtyard (zero wall or canopy clipping) */}
      <CompositeParkedCar
        position={[w * 0.2, 0.2, d * 0.34]}
        rotationY={0}
        color={spec.floors === 3 ? '#1E293B' : '#E2E8F0'}
        isPickup={spec.category === 'villa_2storey'}
      />

      {/* House Volume(s) */}
      {Array.from({ length: unitCount }).map((_, uIdx) => {
        const uw = unitCount === 1 ? houseW : (houseW - (unitCount - 1) * 0.4) / unitCount;
        const ux = unitCount === 1 ? 0 : -houseW / 2 + uw / 2 + uIdx * (uw + 0.4);
        const unitWallH = spec.category === 'townhouse_row' && uIdx === 1 ? wallH + 0.7 : wallH;

        return (
          <group key={uIdx} position={[ux, 0.2, -1.6]}>
            <mesh position={[0, unitWallH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[uw, unitWallH, houseD]} />
              <primitive object={stuccoMat} attach="material" />
            </mesh>
            {/* Architectural Accent Volume / Entrance Canopy */}
            <mesh position={[-uw * 0.22, unitWallH * 0.5, houseD / 2 + 0.14]} castShadow>
              <boxGeometry args={[uw * 0.28, unitWallH, 0.35]} />
              <primitive object={accentMat} attach="material" />
            </mesh>
            <mesh position={[0, 2.95, houseD / 2 + 0.65]} castShadow>
              <boxGeometry args={[uw * 0.55, 0.18, 1.3]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            {/* Upper Cantilevered Terrace & Glass/Metal Railing */}
            <mesh position={[uw * 0.14, 3.05, houseD / 2 + 0.62]} castShadow>
              <boxGeometry args={[uw * 0.52, 0.16, 1.25]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
            <mesh position={[uw * 0.14, 3.55, houseD / 2 + 1.2]}>
              <boxGeometry args={[uw * 0.52, 0.85, 0.06]} />
              <meshStandardMaterial color="#0F172A" transparent opacity={0.62} metalness={0.6} roughness={0.2} />
            </mesh>

            {/* Roof Slab or Modern Pitched Roof (with Nested Rooftop PV for Selected Villas) */}
            {spec.roofType === 'parapet_slab' ? (
              <>
                <mesh position={[0, unitWallH + 0.36, 0]} castShadow>
                  <boxGeometry args={[uw + 0.3, 0.72, houseD + 0.3]} />
                  <primitive object={accentMat} attach="material" />
                </mesh>
                {(spec.id === 're_villa_exec_2' || spec.id === 're_villa_3storey_4') && uIdx === 0 && (
                  <RooftopPvAssembly
                    position={[1.8, unitWallH + 0.74, 2.1]}
                    rotation={[0, Math.abs(spec.rotationY - Math.PI) < 0.2 ? Math.PI : 0, 0]}
                    rows={2}
                    cols={4}
                    panelWidth={1.85}
                    panelDepth={1.18}
                    mountType="flat_rack"
                    rackTiltDeg={16}
                    siteTelemetry={pvSiteTelemetry}
                  />
                )}
              </>
            ) : (
              <group position={[0, unitWallH + 0.38, 0]} rotation={[0.1, 0, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[uw + 0.9, 0.24, houseD + 1.0]} />
                  <primitive object={roofMat} attach="material" />
                </mesh>
                {(spec.id === 're_villa_corner_1' || spec.id === 're_villa_garden_3') && uIdx === 0 && (
                  <RooftopPvAssembly
                    position={[1.4, 0.125, 1.4]}
                    rows={2}
                    cols={4}
                    panelWidth={1.85}
                    panelDepth={1.18}
                    mountType="pitched_flush"
                    siteTelemetry={pvSiteTelemetry}
                  />
                )}
              </group>
            )}

            {/* Floor 1 & Upper Floor Framed Windows */}
            <FramedWindow
              position={[uw * 0.2, 1.55, houseD / 2 + 0.03]}
              width={uw * 0.34}
              height={1.15}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
            <FramedWindow
              position={[uw * 0.16, 4.45, houseD / 2 + 0.03]}
              width={uw * 0.38}
              height={1.25}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
            <FramedWindow
              position={[0, 4.45, -houseD / 2 - 0.03]}
              rotationY={Math.PI}
              width={uw * 0.38}
              height={1.1}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
            {spec.floors === 3 && (
              <FramedWindow
                position={[uw * 0.16, 7.25, houseD / 2 + 0.03]}
                width={uw * 0.38}
                height={1.15}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
              />
            )}
            {/* Rooftop Water Tank */}
            {uIdx === 0 && (
              <mesh position={[-uw * 0.25, unitWallH + (spec.roofType === 'parapet_slab' ? 1.15 : 0.95), -houseD * 0.25]} castShadow>
                <cylinderGeometry args={[0.55, 0.55, 1.1, 10]} />
                <meshStandardMaterial color="#0284C7" roughness={0.45} />
              </mesh>
            )}
            {/* Wall-mounted inverter + conduit on participating villas */}
            {(spec.id === 're_villa_corner_1' ||
              spec.id === 're_villa_exec_2' ||
              spec.id === 're_villa_garden_3' ||
              spec.id === 're_villa_3storey_4') &&
              uIdx === 0 && (
                <RooftopPvWallEquipment
                  position={[-uw / 2 - 0.04, 1.45, 2.2]}
                  rotationY={-Math.PI / 2}
                  siteTelemetry={pvSiteTelemetry}
                />
              )}
          </group>
        );
      })}

      {/* Ornamental Garden Shrubs placed strictly on the green lawn side */}
      {[-w * 0.36, -w * 0.18].map((sx, si) => (
        <mesh key={si} position={[sx, 0.55, d * 0.33]} castShadow>
          <dodecahedronGeometry args={[0.62, 1]} />
          <meshStandardMaterial color="#3F6236" roughness={0.88} />
        </mesh>
      ))}
      <ConventionalMeterBox position={[-w / 2 + 0.4, 1.35, isDuplexOrRow ? 0.5 : 1.0]} rotationY={-Math.PI / 2} />
    </group>
  );
};

// 3. Ordinary Ethiopian Neighborhood Houses (G+0, G+1, Mixed Corner Suq)
const OrdinaryHouseModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor, 0.42), [spec.roofColor]);
  const signTex = useMemo(
    () => (spec.shopSignText ? getShopSignTexture(spec.shopSignText, spec.accentColor, '#FFFFFF') : null),
    [spec.shopSignText, spec.accentColor]
  );

  const [w, , d] = spec.footprint;
  const hw = w - 2.6;
  const hd = d - 3.6;
  const wallH = spec.floors >= 2 ? 5.2 : 2.85;
  const hasFlatSolarTerrace = spec.id === 'ord_west_n2';

  return (
    <group>
      {/* Compacted Courtyard Ground & Compound Masonry Wall */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[w, 0.14, d]} />
        <meshStandardMaterial color="#7C6D5D" roughness={0.95} />
      </mesh>
      <CompoundWallWithGate width={w - 0.2} depth={d - 0.2} wallColor={spec.wallColor} gateWidth={2.6} wallHeight={1.55} />

      {/* Main House Volume */}
      <mesh position={[0, 0.14 + wallH / 2, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[hw, wallH, hd]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>
      {/* Stone Plinth Base */}
      <mesh position={[0, 0.34, -0.5]}>
        <boxGeometry args={[hw + 0.14, 0.42, hd + 0.14]} />
        <meshStandardMaterial color="#57534E" roughness={0.92} />
      </mesh>

      {/* Flat Concrete Roof Terrace w/ Solar PV OR Corrugated Hipped/Gable Qorqoro Roof */}
      {hasFlatSolarTerrace ? (
        <>
          <mesh position={[0, 0.14 + wallH + 0.22, -0.5]} castShadow>
            <boxGeometry args={[hw + 0.24, 0.44, hd + 0.24]} />
            <primitive object={accentMat} attach="material" />
          </mesh>
          <mesh position={[-hw * 0.32, 0.14 + wallH + 0.85, -0.5 - hd * 0.28]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.85, 10]} />
            <meshStandardMaterial color="#0284C7" roughness={0.45} />
          </mesh>
          <RooftopPvAssembly
            position={[0.7, 0.14 + wallH + 0.45, -0.2]}
            rows={2}
            cols={3}
            panelWidth={1.65}
            panelDepth={1.08}
            mountType="flat_rack"
            rackTiltDeg={18}
            siteTelemetry={pvSiteTelemetry}
          />
          <RooftopPvWallEquipment
            position={[-hw / 2 - 0.04, 1.35, -1.2]}
            rotationY={-Math.PI / 2}
            siteTelemetry={pvSiteTelemetry}
          />
        </>
      ) : spec.roofType === 'hipped_corrugated' ? (
        <mesh position={[0, 0.14 + wallH + 0.65, -0.5]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[Math.max(hw, hd) * 0.78, 1.35, 4]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
      ) : (
        <>
          <mesh position={[0, 0.14 + wallH + 0.42, -0.5 - hd * 0.24]} rotation={[0.26, 0, 0]} castShadow>
            <boxGeometry args={[hw + 0.9, 0.16, hd * 0.62]} />
            <primitive object={roofMat} attach="material" />
          </mesh>
          <mesh position={[0, 0.14 + wallH + 0.42, -0.5 + hd * 0.24]} rotation={[-0.26, 0, 0]} castShadow>
            <boxGeometry args={[hw + 0.9, 0.16, hd * 0.62]} />
            <primitive object={roofMat} attach="material" />
          </mesh>
        </>
      )}

      {/* Windows, Doors & Mixed Corner Shopfront */}
      {spec.hasGroundRetail ? (
        <>
          <mesh position={[-1.4, 1.35, -0.5 + hd / 2 + 0.04]}>
            <boxGeometry args={[3.4, 2.0, 0.08]} />
            <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.4} />
          </mesh>
          <mesh position={[-1.4, 2.52, -0.5 + hd / 2 + 0.65]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[4.2, 0.12, 1.35]} />
            <primitive object={accentMat} attach="material" />
          </mesh>
          {signTex && (
            <mesh position={[-1.4, 2.95, -0.5 + hd / 2 + 0.08]}>
              <planeGeometry args={[4.2, 0.52]} />
              <meshBasicMaterial map={signTex} />
            </mesh>
          )}
        </>
      ) : (
        <FramedWindow
          position={[-hw * 0.24, 1.5, -0.5 + hd / 2 + 0.04]}
          width={1.6}
          height={0.9}
          windowEmissive={windowEmissive}
          windowIntensity={windowIntensity}
        />
      )}
      <mesh position={[hw * 0.24, 1.15, -0.5 + hd / 2 + 0.04]}>
        <boxGeometry args={[0.98, 1.95, 0.07]} />
        <meshStandardMaterial color="#5C4033" roughness={0.78} />
      </mesh>
      <FramedWindow
        position={[0, 1.5, -0.5 - hd / 2 - 0.04]}
        rotationY={Math.PI}
        width={1.6}
        height={0.9}
        windowEmissive={windowEmissive}
        windowIntensity={windowIntensity}
      />

      {spec.floors >= 2 && (
        <>
          <mesh position={[0, 2.95, -0.5 + hd / 2 + 0.42]} castShadow>
            <boxGeometry args={[hw * 0.85, 0.14, 0.9]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.75} />
          </mesh>
          <FramedWindow
            position={[-hw * 0.22, 4.05, -0.5 + hd / 2 + 0.04]}
            width={1.6}
            height={0.9}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
          <FramedWindow
            position={[hw * 0.22, 4.05, -0.5 + hd / 2 + 0.04]}
            width={1.5}
            height={0.9}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        </>
      )}

      <ConventionalMeterBox position={[-hw / 2 - 0.08, 1.35, 0.6]} rotationY={-Math.PI / 2} />
    </group>
  );
};

// 4. Commercial Street Corridors & Cultural/Worship Hall
const CommercialCivicModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  pvSiteTelemetry?: RooftopPvSiteTelemetry;
}> = ({ spec, windowEmissive, windowIntensity, pvSiteTelemetry }) => {
  const stuccoMat = useMemo(() => getStuccoMaterial(spec.wallColor), [spec.wallColor]);
  const accentMat = useMemo(() => getStuccoMaterial(spec.accentColor), [spec.accentColor]);
  const roofMat = useMemo(() => getCorrugatedIronMaterial(spec.roofColor, 0.42), [spec.roofColor]);
  const paverMat = useMemo(() => getPaverBlockMaterial(5, 4), []);
  const trimMat = useMemo(() => getConcreteTrimMaterial(), []);
  const signTex = useMemo(
    () => (spec.shopSignText ? getShopSignTexture(spec.shopSignText, spec.accentColor, '#FFFFFF') : null),
    [spec.shopSignText, spec.accentColor]
  );

  const [w, , d] = spec.footprint;

  if (spec.category === 'cultural_worship') {
    return (
      <group>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[w, 0.24, d]} />
          <primitive object={paverMat} attach="material" />
        </mesh>
        <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#EAE2D3" gateWidth={4.6} wallHeight={1.85} />
        {/* Stepped Ceremonial Stone Plinth */}
        <mesh position={[-1.0, 0.48, -0.5]} receiveShadow>
          <boxGeometry args={[15.8, 0.56, 13.6]} />
          <meshStandardMaterial color="#78716C" roughness={0.86} />
        </mesh>
        {/* Main Limestone Sanctuary Hall */}
        <mesh position={[-1.0, 3.6, -0.5]} castShadow receiveShadow>
          <boxGeometry args={[14.8, 5.7, 12.6]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Roof Parapet & Corner Turquoise Accent Cupolas */}
        <mesh position={[-1.0, 6.65, -0.5]} castShadow>
          <boxGeometry args={[15.3, 0.45, 13.1]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
        {[
          [-7.2, -5.8],
          [5.2, -5.8],
          [-7.2, 4.8],
        ].map(([cx, cz], ci) => (
          <group key={ci} position={[cx, 6.88, cz]}>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.85, 0.9, 1.0, 12]} />
              <primitive object={stuccoMat} attach="material" />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow>
              <sphereGeometry args={[0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#0D9488" roughness={0.32} metalness={0.28} />
            </mesh>
          </group>
        ))}

        {/* Central Clerestory Drum & Iconic Turquoise Ribbed Dome */}
        <mesh position={[-1.0, 7.65, -0.5]} castShadow>
          <cylinderGeometry args={[5.4, 5.6, 1.8, 20]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[-1.0, 8.55, -0.5]} castShadow>
          <sphereGeometry args={[5.35, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#0D9488" roughness={0.28} metalness={0.32} />
        </mesh>
        <mesh position={[-1.0, 14.3, -0.5]}>
          <cylinderGeometry args={[0.08, 0.08, 1.4, 8]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.78} roughness={0.22} />
        </mesh>

        {/* Tall Slender Landmark Tower / Minaret on Right Side */}
        <group position={[8.6, 0.24, 3.6]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <boxGeometry args={[2.5, 3.2, 2.5]} />
            <primitive object={stuccoMat} attach="material" />
          </mesh>
          <mesh position={[0, 8.2, 0]} castShadow>
            <cylinderGeometry args={[0.95, 1.22, 10.6, 12]} />
            <primitive object={stuccoMat} attach="material" />
          </mesh>
          {/* Observation Balcony Collar */}
          <mesh position={[0, 11.4, 0]} castShadow>
            <cylinderGeometry args={[1.45, 1.2, 0.65, 12]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
          <mesh position={[0, 14.3, 0]} castShadow>
            <cylinderGeometry args={[0.78, 0.9, 1.7, 12]} />
            <primitive object={stuccoMat} attach="material" />
          </mesh>
          <mesh position={[0, 15.2, 0]} castShadow>
            <coneGeometry args={[0.92, 2.6, 12]} />
            <meshStandardMaterial color="#0D9488" roughness={0.28} metalness={0.32} />
          </mesh>
          <mesh position={[0, 16.9, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 1.1, 8]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>

        {/* Arched Entrance Colonnade & Side Windows */}
        <mesh position={[-1.0, 2.25, 6.45]} castShadow>
          <boxGeometry args={[6.4, 4.1, 1.9]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {[-3.0, -1.0, 1.0].map((wx, idx) => (
          <FramedWindow
            key={`f_${idx}`}
            position={[wx, 2.4, 7.42]}
            width={1.35}
            height={2.35}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        ))}
        {[-4.4, 2.4].map((wx, idx) => (
          <FramedWindow
            key={`s_${idx}`}
            position={[-1.0 + wx, 3.8, 5.84]}
            width={1.6}
            height={2.4}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        ))}
        {[-4.0, -0.5, 3.0].map((wz, idx) => (
          <React.Fragment key={`lr_${idx}`}>
            <FramedWindow
              position={[-8.44, 3.7, wz]}
              rotationY={-Math.PI / 2}
              width={1.6}
              height={2.4}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
            <FramedWindow
              position={[6.44, 3.7, wz]}
              rotationY={Math.PI / 2}
              width={1.6}
              height={2.4}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
          </React.Fragment>
        ))}

        {/* Ornamental Compound Trees */}
        {[
          [-9.6, 6.2],
          [8.8, -6.2],
          [-9.6, -6.2],
        ].map(([tx, tz], ti) => (
          <group key={ti} position={[tx, 0.24, tz]}>
            <mesh position={[0, 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.22, 2.4, 7]} />
              <meshStandardMaterial color="#6B4F3A" roughness={0.92} />
            </mesh>
            <mesh position={[0, 2.8, 0]} castShadow>
              <dodecahedronGeometry args={[1.4, 1]} />
              <meshStandardMaterial color="#2D5A2E" roughness={0.85} />
            </mesh>
          </group>
        ))}
        <ConventionalMeterBox position={[-8.52, 1.4, 1.5]} rotationY={-Math.PI / 2} />
      </group>
    );
  }

  const bodyW = w - 2.2;
  const bodyD = d - 4.8;
  const wallH = spec.floors === 3 ? 9.4 : 6.4;

  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>

      {/* Parked customer cars parallel to curb on front apron, clear of colonnade */}
      <CompositeParkedCar position={[-5.2, 0.2, d / 2 - 1.05]} rotationY={0} color="#F8FAFC" isPickup />
      <CompositeParkedCar position={[4.8, 0.2, d / 2 - 1.05]} rotationY={0} color="#1D4ED8" />

      {/* Main Commercial Structure */}
      <mesh position={[0, 0.2 + wallH / 2, -1.2]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, wallH, bodyD]} />
        <primitive object={stuccoMat} attach="material" />
      </mesh>

      {/* Shaded Ground Colonnade Columns + Slab Band */}
      <mesh position={[0, 3.45, -1.2 + bodyD / 2 + 0.58]} castShadow>
        <boxGeometry args={[bodyW + 0.4, 0.28, 1.45]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {[-bodyW * 0.42, -bodyW * 0.14, bodyW * 0.14, bodyW * 0.42].map((cx, i) => (
        <mesh key={i} position={[cx, 1.8, -1.2 + bodyD / 2 + 1.05]} castShadow>
          <boxGeometry args={[0.36, 3.2, 0.36]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
      ))}
      {/* Shopfront Glazing & Doors */}
      {[-bodyW * 0.28, 0, bodyW * 0.28].map((sx, i) => (
        <mesh key={i} position={[sx, 1.75, -1.2 + bodyD / 2 + 0.04]}>
          <boxGeometry args={[bodyW * 0.24, 2.5, 0.08]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive={windowEmissive}
            emissiveIntensity={windowIntensity * 0.72}
            roughness={0.14}
            metalness={0.48}
          />
        </mesh>
      ))}
      {signTex && (
        <group position={[0, 3.95, -1.2 + bodyD / 2 + 1.32]}>
          <mesh>
            <boxGeometry args={[Math.min(11.2, bodyW * 0.74), 0.98, 0.1]} />
            <meshStandardMaterial color="#1E293B" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.055]}>
            <planeGeometry args={[Math.min(11, bodyW * 0.72), 0.9]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
        </group>
      )}

      {/* Upper Floors Windows */}
      {Array.from({ length: spec.floors - 1 }).map((_, fl) => {
        const wy = 4.9 + fl * 2.9;
        return (
          <React.Fragment key={fl}>
            {[-bodyW * 0.32, 0, bodyW * 0.32].map((wx, wi) => (
              <FramedWindow
                key={wi}
                position={[wx, wy, -1.2 + bodyD / 2 + 0.04]}
                width={3.2}
                height={1.2}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
              />
            ))}
          </React.Fragment>
        );
      })}

      {/* Parapet or Pitched Roof */}
      {spec.roofType === 'parapet_slab' ? (
        <mesh position={[0, 0.2 + wallH + 0.42, -1.2]} castShadow>
          <boxGeometry args={[bodyW + 0.3, 0.84, bodyD + 0.3]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
      ) : (
        <mesh position={[0, 0.2 + wallH + 0.38, -1.2]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[bodyW + 1.0, 0.24, bodyD + 1.0]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
      )}

      {/* Selected Commercial & Supermarket Rooftop PV */}
      {spec.id === 'com_bank_supermarket' && (
        <>
          <RooftopPvAssembly
            position={[0, 0.2 + wallH + 0.84, -1.2]}
            rows={2}
            cols={6}
            panelWidth={1.85}
            panelDepth={1.18}
            mountType="flat_rack"
            rackTiltDeg={12}
            siteTelemetry={pvSiteTelemetry}
          />
          <RooftopPvWallEquipment
            position={[-bodyW / 2 - 0.04, 1.5, -2.5]}
            rotationY={-Math.PI / 2}
            siteTelemetry={pvSiteTelemetry}
          />
        </>
      )}

      <ConventionalMeterBox position={[-bodyW / 2 - 0.1, 1.4, 0.5]} rotationY={-Math.PI / 2} />
    </group>
  );
};

// 4B. Roadside Petrol / Fuel & Service Station
const PetrolStationModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
  cityPowered: boolean;
}> = ({ spec, windowEmissive, windowIntensity, cityPowered }) => {
  const paverMat = useMemo(() => getPaverBlockMaterial(5, 5), []);
  const stuccoMat = useMemo(() => getStuccoMaterial('#F1F5F9'), []);
  const signTex = useMemo(() => getShopSignTexture('ADAMA FUEL · MINI MART', '#1E3A8A', '#F8FAFC'), []);
  const [w, , d] = spec.footprint;

  return (
    <group>
      {/* Concrete Forecourt Apron */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.2, d]} />
        <primitive object={paverMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.16, 1.2]} receiveShadow>
        <boxGeometry args={[w - 2.2, 0.1, d - 5.2]} />
        <meshStandardMaterial color="#334155" roughness={0.86} />
      </mesh>

      {/* Cantilevered Fuel Pump Canopy */}
      <group position={[-1.0, 0.2, 1.8]}>
        {/* 4 White Canopy Steel Columns */}
        {[
          [-3.8, -2.1],
          [3.8, -2.1],
          [-3.8, 2.1],
          [3.8, 2.1],
        ].map(([cx, cz], idx) => (
          <mesh key={idx} position={[cx, 2.35, cz]} castShadow>
            <boxGeometry args={[0.36, 4.7, 0.36]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.4} />
          </mesh>
        ))}
        {/* Canopy Main Roof Deck */}
        <mesh position={[0, 4.85, 0]} castShadow>
          <boxGeometry args={[11.6, 0.55, 7.2]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.35} metalness={0.25} />
        </mesh>
        {/* Navy & Red Brand Fascia Strips */}
        <mesh position={[0, 4.98, 0]}>
          <boxGeometry args={[11.72, 0.26, 7.32]} />
          <meshStandardMaterial color="#DC2626" roughness={0.38} />
        </mesh>
        <mesh position={[0, 4.72, 0]}>
          <boxGeometry args={[11.72, 0.22, 7.32]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.38} />
        </mesh>
        {/* Under-canopy Illuminated Ceiling */}
        <mesh position={[0, 4.56, 0]}>
          <boxGeometry args={[10.8, 0.04, 6.4]} />
          <meshStandardMaterial
            color="#F8FAFC"
            emissive={cityPowered ? '#FEF3C7' : '#000000'}
            emissiveIntensity={cityPowered ? 0.35 + windowIntensity * 0.65 : 0}
          />
        </mesh>

        {/* Two Fuel Dispenser Islands + 4 Red/White Pumps */}
        {[-2.2, 2.2].map((ix, i) => (
          <group key={i} position={[ix, 0, 0]}>
            <mesh position={[0, 0.12, 0]} receiveShadow>
              <boxGeometry args={[1.4, 0.24, 3.4]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.7} />
            </mesh>
            {[-0.85, 0.85].map((pz, pi) => (
              <group key={pi} position={[0, 0.85, pz]}>
                <mesh castShadow>
                  <boxGeometry args={[0.62, 1.35, 0.48]} />
                  <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.45, 0]}>
                  <boxGeometry args={[0.66, 0.36, 0.52]} />
                  <meshStandardMaterial color="#DC2626" roughness={0.4} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Cars refueling at pumps */}
        <CompositeParkedCar position={[0, 0.02, -0.4]} rotationY={Math.PI / 2} color="#F8FAFC" />
        <CompositeParkedCar position={[5.1, 0.02, 0.6]} rotationY={Math.PI / 2} color="#1D4ED8" isPickup />
      </group>

      {/* Convenience Mart / Cashier Kiosk */}
      <group position={[0, 0.2, -5.6]}>
        <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[11.2, 3.3, 4.4]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[0, 3.4, 0]} castShadow>
          <boxGeometry args={[11.6, 0.32, 4.8]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.5, 2.23]}>
          <boxGeometry args={[6.8, 2.2, 0.08]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive={windowEmissive}
            emissiveIntensity={windowIntensity * 0.72}
            roughness={0.14}
            metalness={0.48}
          />
        </mesh>
        <mesh position={[0, 3.05, 2.3]}>
          <planeGeometry args={[6.2, 0.62]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>

      {/* Roadside Price Totem Sign */}
      <group position={[6.8, 0.2, 6.2]}>
        <mesh position={[0, 2.3, 0]} castShadow>
          <boxGeometry args={[1.35, 4.6, 0.42]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.4} />
        </mesh>
        <mesh position={[0, 3.85, 0.22]}>
          <boxGeometry args={[1.1, 0.85, 0.04]} />
          <meshStandardMaterial color="#DC2626" emissive={cityPowered ? '#DC2626' : '#000000'} emissiveIntensity={0.35} />
        </mesh>
      </group>

      <ConventionalMeterBox position={[-5.7, 1.35, -5.6]} rotationY={-Math.PI / 2} />
    </group>
  );
};

// 5. All Surrounding Conventional City Districts Wrapper
export const EthiopianUrbanDistricts: React.FC<{
  selectedId: string;
  onSelect: (id: string) => void;
  gridOnline: boolean;
  isNight: boolean;
  lightDimFactor?: number;
  visible: boolean;
  distributedPv?: DistributedPvStepSummary;
}> = React.memo(({ selectedId, onSelect, gridOnline, isNight, lightDimFactor, visible, distributedPv }) => {
  if (!visible) return null;

  // Surrounding city loses power on grid outage (conventional grid has NO islanding backup)
  const cityPowered = gridOnline;
  const duskGlow = lightDimFactor ?? (isNight ? 1 : 0);
  const windowEmissive =
    duskGlow > 0.25 && cityPowered ? '#FBBF24' : cityPowered ? '#38BDF8' : '#0F172A';
  const windowIntensity = cityPowered ? 0.08 + duskGlow * 1.12 : 0;

  return (
    <group>
      <AdamaUniversityCampusGrounds
        windowEmissive={windowEmissive}
        windowIntensity={windowIntensity}
        cityPowered={cityPowered}
      />
      {URBAN_BUILDINGS.map((b) => {
        const isSelected = selectedId === b.id;
        const pvSiteTelemetry = distributedPv?.sites.find((s) => s.buildingId === b.id);
        return (
          <group
            key={b.id}
            position={b.position}
            rotation={[0, b.rotationY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(b.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default';
            }}
          >
            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <ringGeometry
                  args={[
                    Math.max(b.footprint[0], b.footprint[2]) * 0.55,
                    Math.max(b.footprint[0], b.footprint[2]) * 0.55 + 0.55,
                    36,
                  ]}
                />
                <meshBasicMaterial color={pvSiteTelemetry ? '#22D3EE' : cityPowered ? '#94A3B8' : '#EF4444'} side={THREE.DoubleSide} />
              </mesh>
            )}

            {(b.category === 'apartment_g3' ||
              b.category === 'apartment_g4' ||
              b.category === 'apartment_g5' ||
              b.category === 'apartment_g6') && (
              <ApartmentBuildingModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {(b.category === 'villa_3storey' ||
              b.category === 'villa_2storey' ||
              b.category === 'duplex_townhouse' ||
              b.category === 'townhouse_row') && (
              <RealEstateHomeModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {(b.category === 'ordinary_g0' ||
              b.category === 'ordinary_g1' ||
              b.category === 'ordinary_mixed') && (
              <OrdinaryHouseModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {(b.category === 'supermarket_bank' ||
              b.category === 'shops_cafe' ||
              b.category === 'commercial_plaza' ||
              b.category === 'cultural_worship') && (
              <CommercialCivicModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'petrol_station' && (
              <PetrolStationModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
            {b.category === 'stadium' && (
              <AdamaStadiumModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'park_recreation' && (
              <NeighborhoodParkModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
            {b.category === 'university_building' && (
              <UniversityCampusBuildingModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'school_campus' && (
              <PrimarySecondarySchoolModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'school_pitch' && <SchoolPitchModel spec={b} />}
            {b.category === 'daycare' && (
              <DaycareKindergartenModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'bus_terminal' && (
              <BusTerminalModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
            {b.category === 'hotel_restaurant' && (
              <GrandHotelModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
            {b.category === 'clinic_health' && (
              <ClinicPharmacyModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
            {b.category === 'market_hall' && (
              <GebeyaMarketModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            )}
            {b.category === 'orthodox_church' && (
              <OrthodoxChurchModel
                spec={b}
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                cityPowered={cityPowered}
              />
            )}
          </group>
        );
      })}
    </group>
  );
});

// 6. Conventional City Overhead 11 kV / 0.4 kV Poles, Pole Transformers & Conductors
export const ConventionalCityGridModel: React.FC<{
  selectedId: string;
  onSelect: (id: string) => void;
  gridOnline: boolean;
  visible: boolean;
}> = React.memo(({ selectedId, onSelect, gridOnline, visible }) => {
  const concreteMat = useMemo(() => getSpunConcretePoleMaterial(), []);
  const woodMat = useMemo(() => getWoodPoleMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const tankMat = useMemo(() => getTransformerTankMaterial(), []);

  const mvWireMat = getCachedStandardMaterial(
    gridOnline ? 'conv_mv_wire_on' : 'conv_mv_wire_off',
    { color: gridOnline ? '#AEB8C4' : '#64748B', metalness: 0.72, roughness: 0.34 }
  );
  const lvWireMat = getCachedStandardMaterial(
    gridOnline ? 'conv_lv_wire_on' : 'conv_lv_wire_off',
    { color: gridOnline ? '#232933' : '#475569', metalness: 0.25, roughness: 0.7 }
  );

  // Batch all static conventional MV/LV poles & crossarms + catenary spans into 6 draw calls
  const {
    mvPolesGeo,
    lvPolesGeo,
    poleSteelGeo,
    poleInsulatorGeo,
    mvWiresGeo,
    lvWiresGeo,
  } = useMemo(() => {
    const mvPoleParts: GeometryPart[] = [];
    const lvPoleParts: GeometryPart[] = [];
    const steelParts: GeometryPart[] = [];
    const insParts: GeometryPart[] = [];

    for (const p of CONVENTIONAL_POLES) {
      const isMv = p.kind === 'mv_conv_pole';
      const poleH = isMv ? 8.6 : 6.2;
      const [px, py, pz] = p.position;
      const ry = p.rotationY;

      if (isMv) {
        mvPoleParts.push({
          cylinder: [0.11, 0.17, poleH, 7],
          position: [px, py + poleH / 2, pz],
          rotation: [0, ry, 0],
        });
        steelParts.push({
          box: [2.1, 0.12, 0.12],
          position: [px, py + 7.85, pz],
          rotation: [0, ry, 0],
        });
        for (const ix of [-0.78, 0, 0.78]) {
          insParts.push({
            cylinder: [0.04, 0.05, 0.24, 6],
            position: [px + Math.cos(ry) * ix, py + 8.02, pz - Math.sin(ry) * ix],
            rotation: [0, ry, 0],
          });
        }
      } else {
        lvPoleParts.push({
          cylinder: [0.085, 0.125, poleH, 7],
          position: [px, py + poleH / 2, pz],
          rotation: [0, ry, 0],
        });
        steelParts.push({
          box: [0.07, 0.72, 0.09],
          position: [px + Math.sin(ry) * 0.13, py + 5.2, pz + Math.cos(ry) * 0.13],
          rotation: [0, ry, 0],
        });
      }
    }

    const mvWireParts: THREE.BufferGeometry[] = [];
    const lvWireParts: THREE.BufferGeometry[] = [];

    for (const sp of CONVENTIONAL_SPANS) {
      const yFrom = sp.circuitKind === 'mv_3phase' ? 8.14 : 5.35;
      const yTo = sp.circuitKind === 'mv_3phase' ? 8.14 : sp.circuitKind === 'lv_4wire' ? 5.35 : 3.4;
      const offsets = sp.circuitKind === 'mv_3phase' ? [-0.78, 0, 0.78] : [0];
      const rad = sp.circuitKind === 'mv_3phase' ? 0.017 : sp.circuitKind === 'lv_4wire' ? 0.012 : 0.008;

      for (const off of offsets) {
        const fx = sp.fromPos[0] + Math.cos(sp.fromRotY) * off;
        const fz = sp.fromPos[2] - Math.sin(sp.fromRotY) * off;
        const tx = sp.toPos[0] + Math.cos(sp.toRotY) * off;
        const tz = sp.toPos[2] - Math.sin(sp.toRotY) * off;
        const pts = generateCatenaryPoints([fx, yFrom, fz], [tx, yTo, tz], sp.sagM, 6);
        const curve = new THREE.CatmullRomCurve3(pts.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2])));
        const tube = new THREE.TubeGeometry(curve, 8, rad, 4, false);
        if (sp.circuitKind === 'mv_3phase') {
          mvWireParts.push(tube);
        } else {
          lvWireParts.push(tube);
        }
      }
    }

    const mergedMvWires =
      mvWireParts.length > 0 ? mergeGeometries(mvWireParts, false) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
    const mergedLvWires =
      lvWireParts.length > 0 ? mergeGeometries(lvWireParts, false) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
    for (const g of mvWireParts) g.dispose();
    for (const g of lvWireParts) g.dispose();

    return {
      mvPolesGeo: mergeStaticParts(mvPoleParts),
      lvPolesGeo: mergeStaticParts(lvPoleParts),
      poleSteelGeo: mergeStaticParts(steelParts),
      poleInsulatorGeo: mergeStaticParts(insParts),
      mvWiresGeo: mergedMvWires,
      lvWiresGeo: mergedLvWires,
    };
  }, []);

  useEffect(() => {
    return () => {
      mvPolesGeo.dispose();
      lvPolesGeo.dispose();
      poleSteelGeo.dispose();
      poleInsulatorGeo.dispose();
      mvWiresGeo.dispose();
      lvWiresGeo.dispose();
    };
  }, [mvPolesGeo, lvPolesGeo, poleSteelGeo, poleInsulatorGeo, mvWiresGeo, lvWiresGeo]);

  if (!visible) return null;

  const txPoleGeo = getSharedCylinderGeometry(0.12, 0.17, 8.6, 8);
  const txPlatGeo = getSharedBoxGeometry(2.0, 0.14, 0.55);
  const txArmGeo = getSharedBoxGeometry(2.2, 0.12, 0.12);
  const txTankGeo = getSharedBoxGeometry(1.15, 1.35, 0.9);
  const txBushGeo = getSharedCylinderGeometry(0.045, 0.06, 0.38, 6);
  const txHitGeo = getSharedBoxGeometry(1.9, 0.5, 1.2);
  const txHitMat = getCachedBasicMaterial('conv_tx_hit', { transparent: true, opacity: 0, depthWrite: false });

  return (
    <group>
      {/* Batched Conventional MV & LV Poles, Cross-Arms & Insulators */}
      <mesh geometry={mvPolesGeo} material={concreteMat} castShadow />
      <mesh geometry={lvPolesGeo} material={woodMat} castShadow />
      <mesh geometry={poleSteelGeo} material={steelMat} />
      <mesh geometry={poleInsulatorGeo} material={porcelainMat} />

      {/* Conventional Pole-Mounted 11/0.4 kV Distribution Transformers */}
      {CONVENTIONAL_TRANSFORMERS.map((tx: ConventionalTransformerSpec) => {
        const isSel = selectedId === tx.id;
        return (
          <group
            key={tx.id}
            position={tx.position}
            rotation={[0, tx.rotationY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(tx.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default';
            }}
          >
            {isSel && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <ringGeometry args={[1.2, 1.75, 24]} />
                <meshBasicMaterial color={gridOnline ? '#94A3B8' : '#EF4444'} side={THREE.DoubleSide} />
              </mesh>
            )}
            {[-0.72, 0.72].map((px, i) => (
              <mesh key={i} position={[px, 4.3, 0]} geometry={txPoleGeo} material={concreteMat} castShadow />
            ))}
            <mesh position={[0, 3.6, 0]} geometry={txPlatGeo} material={steelMat} />
            <mesh position={[0, 7.85, 0]} geometry={txArmGeo} material={steelMat} />
            <mesh position={[0, 4.45, 0]} geometry={txTankGeo} material={tankMat} castShadow />
            {[-0.32, 0, 0.32].map((bx, i) => (
              <mesh key={i} position={[bx, 5.28, 0]} geometry={txBushGeo} material={porcelainMat} />
            ))}
            <mesh position={[0, 4.4, 0.7]} geometry={txHitGeo} material={txHitMat} />
          </group>
        );
      })}

      {/* Batched Conventional Conductors (3-phase bare MV + 4-wire LV + building drops) */}
      <mesh geometry={mvWiresGeo} material={mvWireMat} />
      <mesh geometry={lvWiresGeo} material={lvWireMat} />
    </group>
  );
});

// 7. Point of Common Coupling (PCC · 11 kV Auto-Recloser & Metering Bay)
export const PointOfCommonCouplingModel: React.FC<{
  selected: boolean;
  gridOnline: boolean;
  onSelect: (id: string) => void;
  visible: boolean;
}> = React.memo(({ selected, gridOnline, onSelect, visible }) => {
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const copperMat = useMemo(() => getCopperMaterial(), []);
  const signTex = useMemo(
    () =>
      getSafetySignTexture(
        'PCC · 11 kV INTERTIE',
        gridOnline ? 'CLOSED · GRID-TIED' : 'OPEN · ISLANDED'
      ),
    [gridOnline]
  );

  if (!visible) return null;

  const [px, py, pz] = PCC_INTERTIE_SPEC.position;

  return (
    <group
      position={[px, py, pz]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(PCC_INTERTIE_SPEC.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default';
      }}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[2.1, 2.65, 28]} />
          <meshBasicMaterial color="#22D3EE" side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Grounding indicator ring around PCC */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[1.65, 1.95, 28]} />
        <meshBasicMaterial color={gridOnline ? '#10B981' : '#F59E0B'} side={THREE.DoubleSide} />
      </mesh>

      {/* Concrete foundation pad */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[2.8, 0.28, 2.8]} />
        <meshStandardMaterial color="#64748B" roughness={0.9} />
      </mesh>

      {/* H-Frame Galvanized Steel Portal Columns + Cross-Beam */}
      {[-1.0, 1.0].map((cz, i) => (
        <mesh key={i} position={[0, 4.1, cz]} castShadow>
          <cylinderGeometry args={[0.11, 0.14, 8.2, 8]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
      ))}
      {/* Equipment Platform & Recloser Support Frame */}
      <mesh position={[0, 4.5, 0]} castShadow>
        <boxGeometry args={[0.45, 0.18, 2.3]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[0, 7.85, 0]} castShadow>
        <boxGeometry args={[0.25, 0.16, 2.35]} />
        <primitive object={steelMat} attach="material" />
      </mesh>

      {/* 3-Phase Pole-Mounted Auto-Recloser Tanks + Porcelain Bushings + Visible Isolation Blades */}
      {[-0.78, 0, 0.78].map((pzOff, i) => (
        <group key={i} position={[0, 4.6, pzOff]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.9, 10]} />
            <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.55} />
          </mesh>
          <mesh position={[-0.22, 1.15, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.55, 8]} />
            <primitive object={porcelainMat} attach="material" />
          </mesh>
          <mesh position={[0.22, 1.15, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.55, 8]} />
            <primitive object={porcelainMat} attach="material" />
          </mesh>
          {/* Top line bushings & motorized switch blade (opens visibly on outage!) */}
          <mesh position={[-0.28, 3.35, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.35, 8]} />
            <primitive object={porcelainMat} attach="material" />
          </mesh>
          <mesh position={[0.28, 3.35, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.35, 8]} />
            <primitive object={porcelainMat} attach="material" />
          </mesh>
          <mesh
            position={[0, gridOnline ? 3.55 : 3.85, 0]}
            rotation={[0, 0, gridOnline ? 0 : 0.68]}
          >
            <boxGeometry args={[0.62, 0.06, 0.06]} />
            <primitive object={copperMat} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Stainless Steel Recloser Control & Metering Cabinet + Status Beacon */}
      <mesh position={[0.35, 1.7, 0]} castShadow>
        <boxGeometry args={[0.58, 0.88, 0.78]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.35} metalness={0.45} />
      </mesh>
      <mesh position={[0.66, 2.32, 0]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial
          color={gridOnline ? '#10B981' : '#F59E0B'}
          emissive={gridOnline ? '#10B981' : '#F59E0B'}
          emissiveIntensity={1.25}
        />
      </mesh>
      <mesh position={[0.66, 1.7, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.72, 0.38]} />
        <meshBasicMaterial map={signTex} />
      </mesh>
    </group>
  );
});
