import React, { useMemo } from 'react';
import * as THREE from 'three';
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

const aluminumFrameMat = new THREE.MeshStandardMaterial({
  color: '#E2E8F0',
  roughness: 0.28,
  metalness: 0.78,
});

const ballastBlockMat = new THREE.MeshStandardMaterial({
  color: '#94A3B8',
  roughness: 0.88,
  metalness: 0.05,
});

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
 * concrete ballast blocks on flat roofs, brushed-aluminum module bezels, cobalt-navy
 * monocrystalline PV cells, and DC combiner hardware.
 */
export const RooftopPvAssembly: React.FC<RooftopPvAssemblyProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  rows,
  cols,
  panelWidth = 1.72,
  panelDepth = 1.12,
  gap = 0.08,
  mountType,
  rackTiltDeg = 16,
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
      ? panelDepth + 0.42
      : panelDepth + gap;
  const totalD = rows * pitchZ - (mountType === 'flat_rack' ? 0.42 : gap);
  const effectiveTiltDeg = mountType === 'flat_rack' ? Math.max(15, rackTiltDeg) : rackTiltDeg;
  const tiltRad = (effectiveTiltDeg * Math.PI) / 180;

  if (siteTelemetry && siteTelemetry.installedCapacityKwp <= 0) {
    return null;
  }

  return (
    <group position={position} rotation={rotation}>
      {Array.from({ length: rows }).map((_, rIdx) => {
        const rowZ =
          -totalD / 2 +
          pitchZ * (rIdx + 0.5) -
          (mountType === 'flat_rack' ? 0.21 : gap * 0.5);

        if (mountType === 'flat_rack') {
          // Elevated rack clearances so modules rise unmistakably above parapet roof decks
          const frontLegH = 0.34;
          const tiltRise = Math.sin(tiltRad) * panelDepth;
          const rearLegH = frontLegH + tiltRise;
          const midY = frontLegH + tiltRise * 0.5 + 0.05;
          const frontZ = Math.cos(tiltRad) * (panelDepth * 0.42);
          const rearZ = -frontZ;

          return (
            <group key={`row_${rIdx}`} position={[0, 0, rowZ]}>
              {/* Base concrete ballast pads & galvanized Unistrut skid rails resting flush on roof slab */}
              {[-totalW * 0.38, 0, totalW * 0.38].map((bx, bi) => (
                <group key={`skid_${bi}`} position={[bx, 0, 0]}>
                  <mesh position={[0, 0.045, 0]} castShadow>
                    <boxGeometry args={[0.24, 0.09, panelDepth * 0.94]} />
                    <primitive object={ballastBlockMat} attach="material" />
                  </mesh>
                  <mesh position={[0, 0.1, 0]} castShadow>
                    <boxGeometry args={[0.09, 0.05, panelDepth * 0.96]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                  {/* Rear galvanized stanchion */}
                  <mesh position={[0, rearLegH / 2 + 0.04, rearZ]} castShadow>
                    <boxGeometry args={[0.075, rearLegH, 0.075]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                  {/* Front galvanized stanchion */}
                  <mesh position={[0, frontLegH / 2 + 0.04, frontZ]} castShadow>
                    <boxGeometry args={[0.075, frontLegH, 0.075]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                </group>
              ))}

              {/* Tilted rail carrier & solar modules */}
              <group position={[0, midY, 0]} rotation={[tiltRad, 0, 0]}>
                {[-panelDepth * 0.27, panelDepth * 0.27].map((rz, ri) => (
                  <mesh key={`rail_${ri}`} position={[0, -0.04, rz]} castShadow>
                    <boxGeometry args={[totalW + 0.16, 0.05, 0.06]} />
                    <primitive object={steelMat} attach="material" />
                  </mesh>
                ))}
                {Array.from({ length: cols }).map((__, cIdx) => {
                  const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
                  return (
                    <group key={`mod_${cIdx}`} position={[cx, 0, 0]}>
                      {/* Brushed silver anodized perimeter bezel */}
                      <mesh castShadow>
                        <boxGeometry args={[panelWidth + 0.075, 0.042, panelDepth + 0.075]} />
                        <primitive object={aluminumFrameMat} attach="material" />
                      </mesh>
                      {/* Photovoltaic silicon cell laminate */}
                      <mesh position={[0, 0.028, 0]} castShadow>
                        <boxGeometry args={[panelWidth - 0.02, 0.032, panelDepth - 0.02]} />
                        <primitive object={pvMat} attach="material" />
                      </mesh>
                    </group>
                  );
                })}
              </group>
            </group>
          );
        }

        // pitched_flush or canopy_array: clean structural L-foot standoffs above roof deck
        const railTilt = mountType === 'canopy_array' ? tiltRad : 0;
        const railY = mountType === 'canopy_array' ? 0.16 : 0.12;
        return (
          <group key={`row_${rIdx}`} position={[0, 0, rowZ]}>
            {[-totalW * 0.4, 0, totalW * 0.4].map((fx, fi) =>
              [-panelDepth * 0.26, panelDepth * 0.26].map((fz, zi) => (
                <mesh key={`foot_${fi}_${zi}`} position={[fx, railY * 0.45, fz]} castShadow>
                  <boxGeometry args={[0.065, railY + 0.02, 0.065]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
              ))
            )}
            <group position={[0, railY, 0]} rotation={[railTilt, 0, 0]}>
              {[-panelDepth * 0.26, panelDepth * 0.26].map((rz, ri) => (
                <mesh key={`rail_${ri}`} position={[0, -0.032, rz]} castShadow>
                  <boxGeometry args={[totalW + 0.14, 0.045, 0.055]} />
                  <primitive object={steelMat} attach="material" />
                </mesh>
              ))}
              {Array.from({ length: cols }).map((__, cIdx) => {
                const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
                return (
                  <group key={`mod_${cIdx}`} position={[cx, 0.015, 0]}>
                    <mesh castShadow>
                      <boxGeometry args={[panelWidth + 0.07, 0.042, panelDepth + 0.07]} />
                      <primitive object={aluminumFrameMat} attach="material" />
                    </mesh>
                    <mesh position={[0, 0.028, 0]} castShadow>
                      <boxGeometry args={[panelWidth - 0.02, 0.032, panelDepth - 0.02]} />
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
        <group position={[-totalW / 2 - 0.2, 0.18, -totalD / 2 + 0.28]}>
          <mesh castShadow>
            <boxGeometry args={[0.28, 0.26, 0.36]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.135, 0]}>
            <boxGeometry args={[0.16, 0.015, 0.2]} />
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
        <cylinderGeometry args={[0.026, 0.026, 2.5, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.32} />
      </mesh>
      <mesh position={[0.22, 0.65, -0.02]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 1.7, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.32} />
      </mesh>

      {/* String Inverter Enclosure (White/Slate NEMA-4X Housing + Cooling Fins) */}
      <group position={[-0.22, 0.24, 0.07]}>
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.54, 0.18]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.38} metalness={0.28} />
        </mesh>
        <mesh position={[0, -0.05, 0.095]}>
          <boxGeometry args={[0.34, 0.28, 0.02]} />
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.19, 0.095]}>
          <boxGeometry args={[0.36, 0.09, 0.02]} />
          <meshStandardMaterial color="#0284C7" roughness={0.35} />
        </mesh>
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
        <mesh position={[0, 0, 0.085]} rotation={[0, 0, breakerClosed ? 0 : -0.78]}>
          <boxGeometry args={[0.11, 0.036, 0.035]} />
          <meshStandardMaterial color={breakerClosed ? '#DC2626' : '#F59E0B'} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
};
