import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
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
  CompoundWallWithGate,
  ConventionalMeterBox,
  FramedWindow,
} from './EthiopianBuildings';

// Multi-part composite parked vehicle (wheels, body chassis, glazed cabin, headlights)
export const CompositeParkedCar: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  color?: string;
  isPickup?: boolean;
}> = ({ position, rotationY = 0, color = '#CBD5E1', isPickup = false }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Lower chassis body */}
    <mesh position={[0, 0.48, 0]} castShadow>
      <boxGeometry args={[3.9, 0.56, 1.68]} />
      <meshStandardMaterial color={color} roughness={0.36} metalness={0.42} />
    </mesh>
    {/* Cabin / Greenhouse */}
    <mesh position={[isPickup ? 0.35 : -0.15, 0.96, 0]} castShadow>
      <boxGeometry args={[isPickup ? 1.75 : 2.2, 0.52, 1.48]} />
      <meshStandardMaterial color={color} roughness={0.38} metalness={0.38} />
    </mesh>
    {/* Tinted windshield & side windows */}
    <mesh position={[isPickup ? 0.35 : -0.15, 0.98, 0]}>
      <boxGeometry args={[isPickup ? 1.8 : 2.26, 0.36, 1.52]} />
      <meshStandardMaterial color="#1E293B" roughness={0.14} metalness={0.55} />
    </mesh>
    {/* 4 Tires */}
    {[
      [-1.18, 0.28, 0.78],
      [-1.18, 0.28, -0.78],
      [1.18, 0.28, 0.78],
      [1.18, 0.28, -0.78],
    ].map(([wx, wy, wz], i) => (
      <mesh key={i} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.28, 0.22, 10]} />
        <meshStandardMaterial color="#111827" roughness={0.85} />
      </mesh>
    ))}
  </group>
);

// 1. G+5 and G+6 Modern Ethiopian Urban Apartments
const ApartmentBuildingModel: React.FC<{
  spec: UrbanBuildingSpec;
  windowEmissive: string;
  windowIntensity: number;
}> = ({ spec, windowEmissive, windowIntensity }) => {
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

      {/* Vertical Accent Wing & Protruding Glazed Staircase/Elevator Core */}
      <mesh position={[0, 0.54 + totalWallH / 2 + 0.6, frontZ - 0.25]} castShadow>
        <boxGeometry args={[3.4, totalWallH + 1.2, 1.3]} />
        <primitive object={accentMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.54 + totalWallH / 2 + 0.3, frontZ + 0.42]}>
        <boxGeometry args={[1.65, totalWallH - 1.4, 0.08]} />
        <meshStandardMaterial
          color={windowIntensity > 0.25 ? '#FDE68A' : '#38BDF8'}
          emissive={windowEmissive}
          emissiveIntensity={windowIntensity * 0.85}
          roughness={0.14}
          metalness={0.4}
        />
      </mesh>

      {/* Ground-Floor Commercial Retail Bays OR Residential Entrance Arcade */}
      <mesh position={[0, 0.54 + groundH, -0.4]} castShadow>
        <boxGeometry args={[bodyW + 0.55, 0.26, bodyD + 0.55]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {spec.hasGroundRetail ? (
        <>
          {[-5.6, 5.6].map((sx, idx) => (
            <group key={idx} position={[sx, 1.9, frontZ - 0.38]}>
              <mesh>
                <boxGeometry args={[5.4, 2.35, 0.1]} />
                <meshStandardMaterial
                  color="#1E293B"
                  emissive={windowEmissive}
                  emissiveIntensity={windowIntensity * 0.6}
                  roughness={0.18}
                  metalness={0.45}
                />
              </mesh>
              {/* Shopfront awning */}
              <mesh position={[0, 1.45, 0.65]} rotation={[0.15, 0, 0]} castShadow>
                <boxGeometry args={[5.8, 0.12, 1.35]} />
                <primitive object={accentMat} attach="material" />
              </mesh>
            </group>
          ))}
          {signTex && (
            <group position={[0, 3.85, frontZ + 0.52]}>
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
            width={2.6}
            height={1.15}
            windowEmissive={windowEmissive}
            windowIntensity={windowIntensity}
          />
        ))
      )}

      {/* Upper Floors: Floor Slab Belt Courses, Cantilevered Balconies, Railings & Window Bays */}
      {Array.from({ length: upperFloors }).map((_, flIdx) => {
        const floorBaseY = 0.54 + groundH + flIdx * upperFloorH;
        const winY = floorBaseY + 1.55;
        return (
          <group key={flIdx}>
            {/* Concrete Slab Belt Band */}
            <mesh position={[0, floorBaseY + upperFloorH, -0.4]}>
              <boxGeometry args={[bodyW + 0.34, 0.2, bodyD + 0.34]} />
              <primitive object={trimMat} attach="material" />
            </mesh>

            {/* Left & Right Stacked Balconies + Framed Windows */}
            {[-5.6, 5.6].map((bx, bi) => (
              <React.Fragment key={bi}>
                <mesh position={[bx, floorBaseY + 0.08, frontZ + 0.22]} castShadow>
                  <boxGeometry args={[4.4, 0.16, 1.15]} />
                  <primitive object={trimMat} attach="material" />
                </mesh>
                <mesh position={[bx, floorBaseY + 0.55, frontZ + 0.76]}>
                  <boxGeometry args={[4.4, 0.82, 0.06]} />
                  <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.35} transparent opacity={0.78} />
                </mesh>
                <FramedWindow
                  position={[bx, winY, frontZ - 0.38]}
                  width={2.8}
                  height={1.15}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
                <FramedWindow
                  position={[bx, winY, backZ - 0.42]}
                  rotationY={Math.PI}
                  width={2.8}
                  height={1.15}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
              </React.Fragment>
            ))}

            {/* Side Facade Windows */}
            {[-bodyW / 2 - 0.02, bodyW / 2 + 0.02].map((sx, si) => (
              <React.Fragment key={si}>
                <FramedWindow
                  position={[sx, winY, -2.6]}
                  rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2}
                  width={2.2}
                  height={1.1}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
                <FramedWindow
                  position={[sx, winY, 1.8]}
                  rotationY={si === 0 ? -Math.PI / 2 : Math.PI / 2}
                  width={2.2}
                  height={1.1}
                  windowEmissive={windowEmissive}
                  windowIntensity={windowIntensity}
                />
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
}> = ({ spec, windowEmissive, windowIntensity }) => {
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

            {/* Roof Slab or Modern Pitched Roof */}
            {spec.roofType === 'parapet_slab' ? (
              <mesh position={[0, unitWallH + 0.36, 0]} castShadow>
                <boxGeometry args={[uw + 0.3, 0.72, houseD + 0.3]} />
                <primitive object={accentMat} attach="material" />
              </mesh>
            ) : (
              <mesh position={[0, unitWallH + 0.38, 0]} rotation={[0.1, 0, 0]} castShadow>
                <boxGeometry args={[uw + 0.9, 0.24, houseD + 1.0]} />
                <primitive object={roofMat} attach="material" />
              </mesh>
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
}> = ({ spec, windowEmissive, windowIntensity }) => {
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

      {/* Corrugated Hipped or Gable Qorqoro Roof */}
      {spec.roofType === 'hipped_corrugated' ? (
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
}> = ({ spec, windowEmissive, windowIntensity }) => {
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
        <CompoundWallWithGate width={w - 0.3} depth={d - 0.3} wallColor="#E5DDD0" gateWidth={4.4} wallHeight={1.85} />
        {/* Stepped Ceremonial Plinth */}
        <mesh position={[0, 0.48, -0.5]} receiveShadow>
          <cylinderGeometry args={[7.8, 8.2, 0.55, 8]} />
          <meshStandardMaterial color="#78716C" roughness={0.86} />
        </mesh>
        {/* Octagonal Ethiopian Sanctuary Drum */}
        <mesh position={[0, 3.65, -0.5]} castShadow receiveShadow>
          <cylinderGeometry args={[7.2, 7.2, 5.8, 8]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        {/* Tiered Octagonal Pitched Roof + Finial */}
        <mesh position={[0, 7.6, -0.5]} castShadow>
          <coneGeometry args={[8.1, 2.4, 8]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <mesh position={[0, 9.2, -0.5]} castShadow>
          <cylinderGeometry args={[2.2, 2.4, 1.4, 8]} />
          <primitive object={stuccoMat} attach="material" />
        </mesh>
        <mesh position={[0, 10.35, -0.5]} castShadow>
          <coneGeometry args={[2.6, 1.2, 8]} />
          <primitive object={roofMat} attach="material" />
        </mesh>
        <mesh position={[0, 11.4, -0.5]}>
          <cylinderGeometry args={[0.07, 0.07, 1.1, 8]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.75} roughness={0.25} />
        </mesh>
        {/* Front Ceremonial Entrance Portico */}
        <mesh position={[0, 2.2, 6.8]} castShadow>
          <boxGeometry args={[4.4, 3.8, 2.2]} />
          <primitive object={accentMat} attach="material" />
        </mesh>
        {[0, 1, 2, 3].map((idx) => {
          const ang = (idx * Math.PI) / 2 + Math.PI / 4;
          return (
            <FramedWindow
              key={idx}
              position={[Math.sin(ang) * 6.9, 3.8, -0.5 + Math.cos(ang) * 6.9]}
              rotationY={ang}
              width={1.5}
              height={2.2}
              windowEmissive={windowEmissive}
              windowIntensity={windowIntensity}
            />
          );
        })}
        <ConventionalMeterBox position={[-6.8, 1.4, 1.0]} rotationY={-Math.PI / 2} />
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

      <ConventionalMeterBox position={[-bodyW / 2 - 0.1, 1.4, 0.5]} rotationY={-Math.PI / 2} />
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
}> = ({ selectedId, onSelect, gridOnline, isNight, lightDimFactor, visible }) => {
  if (!visible) return null;

  // Surrounding city loses power on grid outage (conventional grid has NO islanding backup)
  const cityPowered = gridOnline;
  const duskGlow = lightDimFactor ?? (isNight ? 1 : 0);
  const windowEmissive =
    duskGlow > 0.25 && cityPowered ? '#FBBF24' : cityPowered ? '#38BDF8' : '#0F172A';
  const windowIntensity = cityPowered ? 0.08 + duskGlow * 1.12 : 0;

  return (
    <group>
      {URBAN_BUILDINGS.map((b) => {
        const isSelected = selectedId === b.id;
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
                <meshBasicMaterial color={cityPowered ? '#94A3B8' : '#EF4444'} side={THREE.DoubleSide} />
              </mesh>
            )}

            {(b.category === 'apartment_g5' || b.category === 'apartment_g6') && (
              <ApartmentBuildingModel spec={b} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            )}
            {(b.category === 'villa_3storey' ||
              b.category === 'villa_2storey' ||
              b.category === 'duplex_townhouse' ||
              b.category === 'townhouse_row') && (
              <RealEstateHomeModel spec={b} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            )}
            {(b.category === 'ordinary_g0' ||
              b.category === 'ordinary_g1' ||
              b.category === 'ordinary_mixed') && (
              <OrdinaryHouseModel spec={b} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            )}
            {(b.category === 'supermarket_bank' ||
              b.category === 'shops_cafe' ||
              b.category === 'commercial_plaza' ||
              b.category === 'cultural_worship') && (
              <CommercialCivicModel spec={b} windowEmissive={windowEmissive} windowIntensity={windowIntensity} />
            )}
          </group>
        );
      })}
    </group>
  );
};

// Lightweight tube helper for conventional grid spans
const ConvSpanWire: React.FC<{
  points: [number, number, number][];
  radius: number;
  color: string;
  metalness: number;
  roughness: number;
}> = ({ points, radius, color, metalness, roughness }) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return new THREE.TubeGeometry(curve, 8, radius, 4, false);
  }, [points, radius]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
};

// 6. Conventional City Overhead 11 kV / 0.4 kV Poles, Pole Transformers & Conductors
export const ConventionalCityGridModel: React.FC<{
  selectedId: string;
  onSelect: (id: string) => void;
  gridOnline: boolean;
  visible: boolean;
}> = ({ selectedId, onSelect, gridOnline, visible }) => {
  const concreteMat = useMemo(() => getSpunConcretePoleMaterial(), []);
  const woodMat = useMemo(() => getWoodPoleMaterial(), []);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);
  const porcelainMat = useMemo(() => getPorcelainInsulatorMaterial(), []);
  const tankMat = useMemo(() => getTransformerTankMaterial(), []);

  if (!visible) return null;

  return (
    <group>
      {/* Conventional MV & LV Poles */}
      {CONVENTIONAL_POLES.map((p) => {
        const isMv = p.kind === 'mv_conv_pole';
        const poleH = isMv ? 8.6 : 6.2;
        return (
          <group key={p.id} position={p.position} rotation={[0, p.rotationY, 0]}>
            <mesh position={[0, poleH / 2, 0]} castShadow>
              <cylinderGeometry args={[isMv ? 0.11 : 0.085, isMv ? 0.17 : 0.125, poleH, 7]} />
              <primitive object={isMv ? concreteMat : woodMat} attach="material" />
            </mesh>
            {isMv ? (
              <>
                <mesh position={[0, 7.85, 0]} castShadow>
                  <boxGeometry args={[2.1, 0.12, 0.12]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
                {[-0.78, 0, 0.78].map((ix, i) => (
                  <mesh key={i} position={[ix, 8.02, 0]}>
                    <cylinderGeometry args={[0.04, 0.05, 0.24, 8]} />
                    <primitive object={porcelainMat} attach="material" />
                  </mesh>
                ))}
              </>
            ) : (
              <mesh position={[0, 5.2, 0.13]}>
                <boxGeometry args={[0.07, 0.72, 0.09]} />
                <primitive object={steelMat} attach="material" />
              </mesh>
            )}
          </group>
        );
      })}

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
              <mesh key={i} position={[px, 4.3, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.17, 8.6, 8]} />
                <primitive object={concreteMat} attach="material" />
              </mesh>
            ))}
            <mesh position={[0, 3.6, 0]} castShadow>
              <boxGeometry args={[2.0, 0.14, 0.55]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
            <mesh position={[0, 7.85, 0]} castShadow>
              <boxGeometry args={[2.2, 0.12, 0.12]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
            <mesh position={[0, 4.45, 0]} castShadow>
              <boxGeometry args={[1.15, 1.35, 0.9]} />
              <primitive object={tankMat} attach="material" />
            </mesh>
            {[-0.32, 0, 0.32].map((bx, i) => (
              <mesh key={i} position={[bx, 5.28, 0]}>
                <cylinderGeometry args={[0.045, 0.06, 0.38, 8]} />
                <primitive object={porcelainMat} attach="material" />
              </mesh>
            ))}
            <mesh position={[0, 4.4, 0.7]}>
              <boxGeometry args={[1.9, 0.5, 1.2]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}

      {/* Conventional Conductors (3-phase bare MV + 4-wire LV + building drops; dim when grid offline) */}
      {CONVENTIONAL_SPANS.map((sp) => {
        const yFrom = sp.circuitKind === 'mv_3phase' ? 8.14 : 5.35;
        const yTo = sp.circuitKind === 'mv_3phase' ? 8.14 : sp.circuitKind === 'lv_4wire' ? 5.35 : 3.4;
        const offsets = sp.circuitKind === 'mv_3phase' ? [-0.78, 0, 0.78] : [0];
        const color =
          sp.circuitKind === 'mv_3phase'
            ? gridOnline
              ? '#AEB8C4'
              : '#64748B'
            : gridOnline
            ? '#232933'
            : '#475569';
        const rad = sp.circuitKind === 'mv_3phase' ? 0.017 : sp.circuitKind === 'lv_4wire' ? 0.012 : 0.008;

        return offsets.map((off, oi) => {
          const fx = sp.fromPos[0] + Math.cos(sp.fromRotY) * off;
          const fz = sp.fromPos[2] - Math.sin(sp.fromRotY) * off;
          const tx = sp.toPos[0] + Math.cos(sp.toRotY) * off;
          const tz = sp.toPos[2] - Math.sin(sp.toRotY) * off;
          const pts = generateCatenaryPoints([fx, yFrom, fz], [tx, yTo, tz], sp.sagM, 6);
          return (
            <ConvSpanWire
              key={`${sp.id}_${oi}`}
              points={pts}
              radius={rad}
              color={color}
              metalness={sp.circuitKind === 'mv_3phase' ? 0.72 : 0.25}
              roughness={sp.circuitKind === 'mv_3phase' ? 0.34 : 0.7}
            />
          );
        });
      })}
    </group>
  );
};

// 7. Point of Common Coupling (PCC · 11 kV Auto-Recloser & Metering Bay)
export const PointOfCommonCouplingModel: React.FC<{
  selected: boolean;
  gridOnline: boolean;
  onSelect: (id: string) => void;
  visible: boolean;
}> = ({ selected, gridOnline, onSelect, visible }) => {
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
};
