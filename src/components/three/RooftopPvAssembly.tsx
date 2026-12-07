import React, { useMemo } from 'react';
import {
  RooftopPvMountType,
  RooftopPvSiteTelemetry,
} from '../../types/microgrid';
import {
  getGalvanizedSteelMaterial,
  getSolarPanelMaterial,
} from './proceduralMaterials';

export interface RooftopPvAssemblyProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  rows: number;
  cols: number;
  panelWidth?: number;
  panelDepth?: number;
  gap?: number;
  mountType: RooftopPvMountType;
  rackTiltDeg?: number;
  siteTelemetry?: RooftopPvSiteTelemetry;
  showCombinerBox?: boolean;
}

function getStatusColor(status?: RooftopPvSiteTelemetry['inverterStatus']): string {
  switch (status) {
    case 'Generating (Grid-Tied)':
      return '#10B981';
    case 'Islanded (Microgrid Sync)':
      return '#22D3EE';
    case 'Standby (Night)':
      return '#F59E0B';
    case 'Anti-Islanding Isolated':
    case 'Flood Isolated':
    case 'Zero Output (Curtailment)':
      return '#EF4444';
    default:
      return '#10B981';
  }
}

/**
 * Multi-part 3D rooftop solar PV assembly with galvanized mounting rails/stanchions,
 * anodized aluminum module frames, monocrystalline PV cells, and DC combiner hardware.
 * Designed to rest directly on sloped or flat concrete roof surfaces with zero floating gap.
 */
export const RooftopPvAssembly: React.FC<RooftopPvAssemblyProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  rows,
  cols,
  panelWidth = 1.65,
  panelDepth = 1.08,
  gap = 0.08,
  mountType,
  rackTiltDeg = 12,
  siteTelemetry,
  showCombinerBox = true,
}) => {
  const isGenerating = siteTelemetry
    ? siteTelemetry.generationKw > 0.05
    : true;
  const pvMat = useMemo(() => getSolarPanelMaterial(isGenerating), [isGenerating]);
  const steelMat = useMemo(() => getGalvanizedSteelMaterial(), []);

  const totalW = cols * panelWidth + Math.max(0, cols - 1) * gap;
  const pitchZ =
    mountType === 'flat_rack'
      ? panelDepth + 0.36
      : panelDepth + gap;
  const totalD = rows * pitchZ - (mountType === 'flat_rack' ? 0.36 : gap);
  const tiltRad = (rackTiltDeg * Math.PI) / 180;

  if (siteTelemetry && siteTelemetry.installedCapacityKwp <= 0) {
    return null;
  }

  return (
    <group position={position} rotation={rotation}>
      {Array.from({ length: rows }).map((_, rIdx) => {
        const rowZ = -totalD / 2 + pitchZ * (rIdx + 0.5) - (mountType === 'flat_rack' ? 0.18 : gap * 0.5);

        if (mountType === 'flat_rack') {
          const frontLegH = 0.14;
          const tiltRise = Math.sin(tiltRad) * panelDepth;
          const rearLegH = frontLegH + tiltRise;
          const midY = frontLegH + tiltRise * 0.5 + 0.03;
          const frontZ = Math.cos(tiltRad) * (panelDepth * 0.42);
          const rearZ = -frontZ;

          return (
            <group key={`row_${rIdx}`} position={[0, 0, rowZ]}>
              {/* Base ballast Unistrut skid rails resting flush on roof slab */}
              {[-totalW * 0.38, 0, totalW * 0.38].map((bx, bi) => (
                <group key={`skid_${bi}`} position={[bx, 0, 0]}>
                  <mesh position={[0, 0.02, 0]} castShadow>
                    <boxGeometry args={[0.09, 0.06, panelDepth * 0.96]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                  {/* Rear galvanized stanchion */}
                  <mesh position={[0, rearLegH / 2, rearZ]} castShadow>
                    <boxGeometry args={[0.065, rearLegH, 0.065]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                  {/* Front galvanized stanchion */}
                  <mesh position={[0, frontLegH / 2, frontZ]} castShadow>
                    <boxGeometry args={[0.065, frontLegH, 0.065]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                </group>
              ))}

              {/* Tilted rail carrier & solar modules */}
              <group position={[0, midY, 0]} rotation={[tiltRad, 0, 0]}>
                {[-panelDepth * 0.27, panelDepth * 0.27].map((rz, ri) => (
                  <mesh key={`rail_${ri}`} position={[0, -0.03, rz]} castShadow>
                    <boxGeometry args={[totalW + 0.14, 0.045, 0.055]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                ))}
                {Array.from({ length: cols }).map((__, cIdx) => {
                  const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
                  return (
                    <group key={`mod_${cIdx}`} position={[cx, 0, 0]}>
                      <mesh castShadow>
                        <boxGeometry args={[panelWidth + 0.045, 0.045, panelDepth + 0.045]} />
                        <primitive object={steelMat} attach="material" />
                      </mesh>
                      <mesh position={[0, 0.015, 0]} castShadow>
                        <boxGeometry args={[panelWidth, 0.03, panelDepth]} />
                        <primitive object={pvMat} attach="material" />
                      </mesh>
                    </group>
                  );
                })}
              </group>
            </group>
          );
        }

        // pitched_flush or canopy_array: low-profile rail standoffs anchored into roof surface
        const railTilt = mountType === 'canopy_array' ? tiltRad : 0;
        const railY = mountType === 'canopy_array' ? 0.09 : 0.055;
        return (
          <group key={`row_${rIdx}`} position={[0, 0, rowZ]}>
            {/* L-foot anchors embedded 2cm into roof surface */}
            {[-totalW * 0.4, 0, totalW * 0.4].map((fx, fi) =>
              [-panelDepth * 0.26, panelDepth * 0.26].map((fz, zi) => (
                <mesh key={`foot_${fi}_${zi}`} position={[fx, railY * 0.4, fz]} castShadow>
                  <boxGeometry args={[0.05, railY + 0.03, 0.05]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
              ))
            )}
            <group position={[0, railY, 0]} rotation={[railTilt, 0, 0]}>
              {[-panelDepth * 0.26, panelDepth * 0.26].map((rz, ri) => (
                <mesh key={`rail_${ri}`} position={[0, -0.025, rz]} castShadow>
                  <boxGeometry args={[totalW + 0.12, 0.04, 0.048]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
              ))}
              {Array.from({ length: cols }).map((__, cIdx) => {
                const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
                return (
                  <group key={`mod_${cIdx}`} position={[cx, 0.01, 0]}>
                    <mesh castShadow>
                      <boxGeometry args={[panelWidth + 0.04, 0.04, panelDepth + 0.04]} />
                      <primitive object={steelMat} attach="material" />
                    </mesh>
                    <mesh position={[0, 0.012, 0]} castShadow>
                      <boxGeometry args={[panelWidth, 0.028, panelDepth]} />
                      <primitive object={pvMat} attach="material" />
                    </mesh>
                  </group>
                );
              })}
            </group>
          </group>
        );
      })}

      {/* Rooftop Weatherproof DC Combiner Box + Conduit Stub */}
      {showCombinerBox && (
        <group position={[-totalW / 2 - 0.18, 0.12, -totalD / 2 + 0.24]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.22, 0.32]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.115, 0]}>
            <boxGeometry args={[0.14, 0.01, 0.18]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.45} />
          </mesh>
        </group>
      )}
    </group>
  );
};

export interface RooftopPvWallEquipmentProps {
  position: [number, number, number];
  rotationY?: number;
  siteTelemetry?: RooftopPvSiteTelemetry;
}

/**
 * Exterior wall-mounted Solar PV String Inverter, galvanized vertical conduit,
 * bidirectional smart PV meter (AMI-RPV-XX), and AC isolation rotary breaker.
 */
export const RooftopPvWallEquipment: React.FC<RooftopPvWallEquipmentProps> = ({
  position,
  rotationY = 0,
  siteTelemetry,
}) => {
  if (siteTelemetry && siteTelemetry.installedCapacityKwp <= 0) {
    return null;
  }

  const statusColor = getStatusColor(siteTelemetry?.inverterStatus);
  const breakerClosed = siteTelemetry ? siteTelemetry.breakerClosed : true;
  const meterActive = siteTelemetry ? siteTelemetry.smartMeterActive : true;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Galvanized vertical EMT conduit riser to roof eave */}
      <mesh position={[-0.2, 1.05, -0.02]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 2.5, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.32} />
      </mesh>
      <mesh position={[0.22, 0.65, -0.02]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1.7, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.32} />
      </mesh>

      {/* String Inverter Enclosure (White/Slate NEMA-4X Housing + Cooling Fins) */}
      <group position={[-0.22, 0.24, 0.07]}>
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.54, 0.18]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.38} metalness={0.28} />
        </mesh>
        {/* Dark anodized aluminum heatsink / accent faceplate */}
        <mesh position={[0, -0.05, 0.095]}>
          <boxGeometry args={[0.34, 0.28, 0.02]} />
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.45} />
        </mesh>
        {/* Solar-ready orange/cyan inverter top band */}
        <mesh position={[0, 0.19, 0.095]}>
          <boxGeometry args={[0.36, 0.09, 0.02]} />
          <meshStandardMaterial color="#0284C7" roughness={0.35} />
        </mesh>
        {/* Live Operating Status LED Indicator */}
        <mesh position={[0.11, 0.19, 0.11]}>
          <sphereGeometry args={[0.026, 8, 8]} />
          <meshStandardMaterial
            color={statusColor}
            emissive={statusColor}
            emissiveIntensity={1.15}
          />
        </mesh>
      </group>

      {/* Bidirectional Smart PV Revenue Meter (AMI-RPV-XX) */}
      <group position={[0.24, 0.22, 0.06]}>
        <mesh castShadow>
          <boxGeometry args={[0.28, 0.36, 0.14]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.42} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.04, 0.075]}>
          <boxGeometry args={[0.16, 0.11, 0.015]} />
          <meshStandardMaterial
            color={meterActive ? '#0EA5E9' : '#475569'}
            emissive={meterActive ? '#0EA5E9' : '#000000'}
            emissiveIntensity={meterActive ? 0.6 : 0}
          />
        </mesh>
      </group>

      {/* AC Isolation Breaker / Rotary Disconnect Box */}
      <group position={[0.24, -0.18, 0.06]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.26, 0.14]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.45} metalness={0.3} />
        </mesh>
        {/* Red/Yellow Rotary Handle: horizontal/up = ON (closed), angled down = ISOLATED */}
        <mesh position={[0, 0, 0.085]} rotation={[0, 0, breakerClosed ? 0 : -0.78]}>
          <boxGeometry args={[0.11, 0.036, 0.035]} />
          <meshStandardMaterial color={breakerClosed ? '#DC2626' : '#F59E0B'} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
};
