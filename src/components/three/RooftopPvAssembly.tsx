import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  RooftopPvMountType,
  RooftopPvSiteTelemetry,
} from '../../types/microgrid';
import {
  getCachedStandardMaterial,
  getGalvanizedSteelMaterial,
  getSolarPanelMaterial,
} from './proceduralMaterials';
import {
  GeometryPart,
  UNIT_BOX_GEO,
  UNIT_CYLINDER_6_GEO,
  UNIT_SPHERE_8_GEO,
  mergeStaticParts,
} from './sharedPrimitives';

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
 * Multi-part 3D rooftop solar PV assembly batched into 3-4 merged BufferGeometries
 * (concrete ballast pads, galvanized mounting rails/stanchions, brushed-aluminum
 * module bezels, and monocrystalline PV cell laminates) so large arrays render in
 * 4 draw calls instead of 50+ individual meshes.
 */
const RooftopPvAssemblyInner: React.FC<RooftopPvAssemblyProps> = ({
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

  const mergedGeos = useMemo(() => {
    const ballastParts: GeometryPart[] = [];
    const steelParts: GeometryPart[] = [];
    const bezelParts: GeometryPart[] = [];
    const cellParts: GeometryPart[] = [];

    // Helper to transform a tilted local coordinate [lx, ly, lz] around pivot [0, pivotY, rowZ] by tiltX
    const addTiltedBox = (
      target: GeometryPart[],
      pivotY: number,
      rowZ: number,
      tiltX: number,
      lx: number,
      ly: number,
      lz: number,
      size: [number, number, number]
    ) => {
      const cosT = Math.cos(tiltX);
      const sinT = Math.sin(tiltX);
      const wy = pivotY + ly * cosT - lz * sinT;
      const wz = rowZ + ly * sinT + lz * cosT;
      target.push({
        box: size,
        position: [lx, wy, wz],
        rotation: [tiltX, 0, 0],
      });
    };

    for (let rIdx = 0; rIdx < rows; rIdx++) {
      const rowZ =
        -totalD / 2 +
        pitchZ * (rIdx + 0.5) -
        (mountType === 'flat_rack' ? 0.21 : gap * 0.5);

      if (mountType === 'flat_rack') {
        const frontLegH = 0.34;
        const tiltRise = Math.sin(tiltRad) * panelDepth;
        const rearLegH = frontLegH + tiltRise;
        const midY = frontLegH + tiltRise * 0.5 + 0.05;
        const frontZ = Math.cos(tiltRad) * (panelDepth * 0.42);
        const rearZ = -frontZ;

        for (const bx of [-totalW * 0.38, 0, totalW * 0.38]) {
          ballastParts.push({
            box: [0.24, 0.09, panelDepth * 0.94],
            position: [bx, 0.045, rowZ],
          });
          steelParts.push(
            {
              box: [0.09, 0.05, panelDepth * 0.96],
              position: [bx, 0.1, rowZ],
            },
            {
              box: [0.075, rearLegH, 0.075],
              position: [bx, rearLegH / 2 + 0.04, rowZ + rearZ],
            },
            {
              box: [0.075, frontLegH, 0.075],
              position: [bx, frontLegH / 2 + 0.04, rowZ + frontZ],
            }
          );
        }

        for (const rz of [-panelDepth * 0.27, panelDepth * 0.27]) {
          addTiltedBox(steelParts, midY, rowZ, tiltRad, 0, -0.04, rz, [totalW + 0.16, 0.05, 0.06]);
        }

        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
          addTiltedBox(
            bezelParts,
            midY,
            rowZ,
            tiltRad,
            cx,
            0,
            0,
            [panelWidth + 0.075, 0.042, panelDepth + 0.075]
          );
          addTiltedBox(
            cellParts,
            midY,
            rowZ,
            tiltRad,
            cx,
            0.028,
            0,
            [panelWidth - 0.02, 0.032, panelDepth - 0.02]
          );
        }
      } else {
        const railTilt = mountType === 'canopy_array' ? tiltRad : 0;
        const railY = mountType === 'canopy_array' ? 0.16 : 0.12;

        for (const fx of [-totalW * 0.4, 0, totalW * 0.4]) {
          for (const fz of [-panelDepth * 0.26, panelDepth * 0.26]) {
            steelParts.push({
              box: [0.065, railY + 0.02, 0.065],
              position: [fx, railY * 0.45, rowZ + fz],
            });
          }
        }

        for (const rz of [-panelDepth * 0.26, panelDepth * 0.26]) {
          addTiltedBox(steelParts, railY, rowZ, railTilt, 0, -0.032, rz, [totalW + 0.14, 0.045, 0.055]);
        }

        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const cx = -totalW / 2 + panelWidth * 0.5 + cIdx * (panelWidth + gap);
          addTiltedBox(
            bezelParts,
            railY,
            rowZ,
            railTilt,
            cx,
            0.015,
            0,
            [panelWidth + 0.07, 0.042, panelDepth + 0.07]
          );
          addTiltedBox(
            cellParts,
            railY,
            rowZ,
            railTilt,
            cx,
            0.043,
            0,
            [panelWidth - 0.02, 0.032, panelDepth - 0.02]
          );
        }
      }
    }

    return {
      ballastGeo: ballastParts.length > 0 ? mergeStaticParts(ballastParts) : null,
      steelGeo: mergeStaticParts(steelParts),
      bezelGeo: mergeStaticParts(bezelParts),
      cellGeo: mergeStaticParts(cellParts),
    };
  }, [rows, cols, panelWidth, panelDepth, gap, mountType, tiltRad, totalW, totalD, pitchZ]);

  useEffect(() => {
    return () => {
      mergedGeos.ballastGeo?.dispose();
      mergedGeos.steelGeo.dispose();
      mergedGeos.bezelGeo.dispose();
      mergedGeos.cellGeo.dispose();
    };
  }, [mergedGeos]);

  if (siteTelemetry && siteTelemetry.installedCapacityKwp <= 0) {
    return null;
  }

  const combinerBoxMat = getCachedStandardMaterial('rpv_combiner_box', {
    color: '#E2E8F0',
    roughness: 0.4,
    metalness: 0.35,
  });
  const combinerLabelMat = getCachedStandardMaterial('rpv_combiner_label', {
    color: '#F59E0B',
    roughness: 0.45,
  });

  return (
    <group position={position} rotation={rotation}>
      {mergedGeos.ballastGeo && (
        <mesh geometry={mergedGeos.ballastGeo} material={ballastBlockMat} />
      )}
      <mesh geometry={mergedGeos.steelGeo} material={steelMat} />
      <mesh geometry={mergedGeos.bezelGeo} material={aluminumFrameMat} castShadow />
      <mesh geometry={mergedGeos.cellGeo} material={pvMat} />

      {/* Rooftop Weatherproof DC Combiner Box */}
      {showCombinerBox && (
        <group position={[-totalW / 2 - 0.2, 0.18, -totalD / 2 + 0.28]}>
          <mesh
            geometry={UNIT_BOX_GEO}
            material={combinerBoxMat}
            scale={[0.28, 0.26, 0.36]}
          />
          <mesh
            geometry={UNIT_BOX_GEO}
            material={combinerLabelMat}
            position={[0, 0.135, 0]}
            scale={[0.16, 0.015, 0.2]}
          />
        </group>
      )}
    </group>
  );
};

export const RooftopPvAssembly = React.memo(RooftopPvAssemblyInner);

export interface RooftopPvWallEquipmentProps {
  position: [number, number, number];
  rotationY?: number;
  siteTelemetry?: RooftopPvSiteTelemetry;
}

/**
 * Exterior wall-mounted Solar PV String Inverter, galvanized vertical conduit,
 * bidirectional smart PV meter (AMI-RPV-XX), and AC isolation rotary breaker.
 */
const RooftopPvWallEquipmentInner: React.FC<RooftopPvWallEquipmentProps> = ({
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

  const conduitMat = getCachedStandardMaterial('rpv_conduit', {
    color: '#94A3B8',
    metalness: 0.72,
    roughness: 0.32,
  });
  const inverterBodyMat = getCachedStandardMaterial('rpv_inverter_body', {
    color: '#F1F5F9',
    roughness: 0.38,
    metalness: 0.28,
  });
  const inverterFinMat = getCachedStandardMaterial('rpv_inverter_fin', {
    color: '#1E293B',
    roughness: 0.42,
    metalness: 0.45,
  });
  const inverterBadgeMat = getCachedStandardMaterial('rpv_inverter_badge', {
    color: '#0284C7',
    roughness: 0.35,
  });
  const meterBodyMat = getCachedStandardMaterial('rpv_meter_body', {
    color: '#CBD5E1',
    roughness: 0.42,
    metalness: 0.35,
  });
  const breakerBodyMat = getCachedStandardMaterial('rpv_breaker_body', {
    color: '#E2E8F0',
    roughness: 0.45,
    metalness: 0.3,
  });
  const statusMat = getCachedStandardMaterial(`rpv_status_${statusColor}`, {
    color: statusColor,
    emissive: statusColor,
    emissiveIntensity: 1.15,
  });
  const meterScreenMat = getCachedStandardMaterial(`rpv_screen_${meterActive ? 1 : 0}`, {
    color: meterActive ? '#0EA5E9' : '#475569',
    emissive: meterActive ? '#0EA5E9' : '#000000',
    emissiveIntensity: meterActive ? 0.6 : 0,
  });
  const handleMat = getCachedStandardMaterial(`rpv_handle_${breakerClosed ? 1 : 0}`, {
    color: breakerClosed ? '#DC2626' : '#F59E0B',
    roughness: 0.35,
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh
        geometry={UNIT_CYLINDER_6_GEO}
        material={conduitMat}
        position={[-0.2, 1.05, -0.02]}
        scale={[0.026, 2.5, 0.026]}
      />
      <mesh
        geometry={UNIT_CYLINDER_6_GEO}
        material={conduitMat}
        position={[0.22, 0.65, -0.02]}
        scale={[0.022, 1.7, 0.022]}
      />

      <group position={[-0.22, 0.24, 0.07]}>
        <mesh geometry={UNIT_BOX_GEO} material={inverterBodyMat} scale={[0.42, 0.54, 0.18]} />
        <mesh
          geometry={UNIT_BOX_GEO}
          material={inverterFinMat}
          position={[0, -0.05, 0.095]}
          scale={[0.34, 0.28, 0.02]}
        />
        <mesh
          geometry={UNIT_BOX_GEO}
          material={inverterBadgeMat}
          position={[0, 0.19, 0.095]}
          scale={[0.36, 0.09, 0.02]}
        />
        <mesh
          geometry={UNIT_SPHERE_8_GEO}
          material={statusMat}
          position={[0.11, 0.19, 0.11]}
          scale={[0.026, 0.026, 0.026]}
        />
      </group>

      <group position={[0.24, 0.22, 0.06]}>
        <mesh geometry={UNIT_BOX_GEO} material={meterBodyMat} scale={[0.28, 0.36, 0.14]} />
        <mesh
          geometry={UNIT_BOX_GEO}
          material={meterScreenMat}
          position={[0, 0.04, 0.075]}
          scale={[0.16, 0.11, 0.015]}
        />
      </group>

      <group position={[0.24, -0.18, 0.06]}>
        <mesh geometry={UNIT_BOX_GEO} material={breakerBodyMat} scale={[0.24, 0.26, 0.14]} />
        <mesh
          geometry={UNIT_BOX_GEO}
          material={handleMat}
          position={[0, 0, 0.085]}
          rotation={[0, 0, breakerClosed ? 0 : -0.78]}
          scale={[0.11, 0.036, 0.035]}
        />
      </group>
    </group>
  );
};

export const RooftopPvWallEquipment = React.memo(RooftopPvWallEquipmentInner);
