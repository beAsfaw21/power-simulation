import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  AssetHourAllocation,
  HourlySimulationStep,
  MicrogridAsset,
  SimulationParams,
  SpatialLayerClass,
} from '../../types/microgrid';
import { computeTransformerTelemetry } from '../../engine/networkTopology';
import { computeSensorTelemetry } from '../../engine/sensorTelemetry';
import { getCachedBasicMaterial } from './proceduralMaterials';
import { UNIT_RING_32_GEO } from './sharedPrimitives';
import {
  BessFacilityModel,
  ControlCentreModel,
  HvTransmissionCorridorModel,
  MainTransformerModel,
  PoleTransformerModel,
  SensorNodeModel,
  SolarPvParkModel,
  SubstationModel,
  WindTurbineModel,
} from './ElectricalEquipment';
import {
  CommunityCentreModel,
  HealthCentreModel,
  MarketplaceModel,
  PrimarySchoolModel,
  ResidentialClusterModel,
  ShelterModel,
  WaterStationModel,
} from './EthiopianBuildings';

export const LAYER_CLASS_COLORS: Record<SpatialLayerClass, string> = {
  'Actual geographic data': '#10B981',
  'Modelled infrastructure': '#3B82F6',
  'Assumed buildings and loads': '#F59E0B',
  'Proposed future infrastructure': '#06B6D4',
};

export interface Asset3DModelProps {
  asset: MicrogridAsset;
  allAssets: MicrogridAsset[];
  allSteps: HourlySimulationStep[];
  allocation?: AssetHourAllocation;
  step: HourlySimulationStep;
  params: SimulationParams;
  selected: boolean;
  hovered: boolean;
  guidedHighlight?: boolean;
  isUpstream: boolean;
  isDownstream: boolean;
  showLabels: boolean;
  suppressLabels?: boolean;
  showProvenanceRings: boolean;
  showBuildings: boolean;
  isNight: boolean;
  lightDimFactor?: number;
  isPlaying: boolean;
  speedMult: number;
  guidedActive?: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

function getAssetBadgeText(
  asset: MicrogridAsset,
  step: HourlySimulationStep,
  allocation?: AssetHourAllocation
): { title: string; subtitle: string; accent: string } {
  const shortName = asset.name.split('(')[0].split('·')[0].trim().slice(0, 26);

  if (asset.type === 'solar_pv') {
    return {
      title: shortName,
      subtitle: `${step.pvGenerationKw.toFixed(0)} kW PV`,
      accent: '#FBBF24',
    };
  }
  if (asset.type === 'wind_turbine') {
    return {
      title: shortName,
      subtitle: `${step.windGenerationKw.toFixed(0)} kW · ${step.windSpeedMs.toFixed(1)} m/s`,
      accent: '#34D399',
    };
  }
  if (asset.type === 'bess') {
    return {
      title: shortName,
      subtitle: `SoC ${step.batterySocPct.toFixed(0)}% · ${step.batteryPowerKw >= 0 ? '+' : ''}${step.batteryPowerKw.toFixed(0)} kW`,
      accent: '#22D3EE',
    };
  }
  if (asset.type === 'control_centre') {
    return {
      title: shortName,
      subtitle: `${step.networkStatus} · ${step.totalServedKw.toFixed(0)} kW`,
      accent: '#38BDF8',
    };
  }
  if (asset.type === 'substation' || asset.type === 'hv_transmission') {
    return {
      title: shortName,
      subtitle: step.gridConnected ? `Grid ${step.gridImportKw.toFixed(0)} kW` : 'Grid Offline',
      accent: step.gridConnected ? '#60A5FA' : '#EF4444',
    };
  }
  if (asset.type === 'transformer' || asset.type === 'pole_transformer') {
    return {
      title: shortName,
      subtitle: `${asset.ratedKva ?? 160} kVA · 11/0.4 kV`,
      accent: '#93C5FD',
    };
  }
  if (allocation) {
    const statusColor =
      allocation.status === 'Supplied'
        ? '#10B981'
        : allocation.status === 'Curtailed'
        ? '#F59E0B'
        : '#EF4444';
    return {
      title: shortName,
      subtitle: `${allocation.allocatedKw.toFixed(1)} / ${allocation.demandKw.toFixed(1)} kW`,
      accent: statusColor,
    };
  }
  return {
    title: shortName,
    subtitle: asset.busId,
    accent: '#94A3B8',
  };
}

const Asset3DModelInner: React.FC<Asset3DModelProps> = ({
  asset,
  allAssets,
  allSteps,
  allocation,
  step,
  params,
  selected,
  hovered,
  guidedHighlight = false,
  isUpstream,
  isDownstream,
  showLabels,
  suppressLabels = false,
  showProvenanceRings,
  showBuildings,
  isNight,
  lightDimFactor,
  isPlaying,
  speedMult,
  guidedActive = false,
  onSelect,
  onHover,
}) => {
  const isBuilding = asset.type === 'building';
  const hiddenBuilding = isBuilding && !showBuildings;

  const isFloodIsolated =
    allocation?.status === 'Flood Isolated' ||
    (params.floodSeverityActive && asset.floodExposed);

  const isPowered = allocation
    ? allocation.allocatedKw > 0.2 && !isFloodIsolated
    : step.totalServedKw > 5;

  const duskGlow = lightDimFactor ?? (isNight ? 1 : 0);
  const windowEmissive = isFloodIsolated
    ? '#7F1D1D'
    : isPowered
    ? duskGlow > 0.25
      ? '#FCD34D'
      : '#BAE6FD'
    : '#0F172A';
  const windowIntensity = isPowered ? 0.1 + duskGlow * 0.85 : 0.02;

  const txTelemetry = useMemo(() => {
    if (asset.type !== 'transformer' && asset.type !== 'pole_transformer') {
      return null;
    }
    return computeTransformerTelemetry(asset, step, params);
  }, [asset, step, params]);

  const sensorTelemetry = useMemo(() => {
    if (asset.type !== 'sensor') return null;
    return computeSensorTelemetry(asset, step, allSteps, params, allAssets);
  }, [asset, step, allSteps, params, allAssets]);

  const sensorStatusColor =
    sensorTelemetry?.commStatus === 'Fault / Isolated'
      ? '#EF4444'
      : sensorTelemetry?.commStatus === 'Alert'
      ? '#F59E0B'
      : '#10B981';

  const badge = useMemo(
    () => getAssetBadgeText(asset, step, allocation),
    [asset, step, allocation]
  );

  const shouldRenderLabel =
    showLabels &&
    !suppressLabels &&
    !hiddenBuilding &&
    (asset.type !== 'sensor' || selected || hovered);

  // Allocate ONE persistent CanvasTexture per asset label and repaint in-place only when text/state changes
  const labelSurface = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 84;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, tex };
  }, []);

  const lastPaintedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!shouldRenderLabel || !labelSurface) return;
    const signature = `${selected ? 1 : 0}|${hovered ? 1 : 0}|${badge.title}|${badge.subtitle}|${badge.accent}`;
    if (signature === lastPaintedKeyRef.current) return;
    lastPaintedKeyRef.current = signature;

    const ctx = labelSurface.canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 320, 84);
      ctx.fillStyle = selected ? 'rgba(8, 47, 73, 0.94)' : 'rgba(11, 15, 23, 0.88)';
      ctx.strokeStyle = selected ? '#22D3EE' : hovered ? '#F59E0B' : badge.accent;
      ctx.lineWidth = selected ? 3.5 : 2;
      ctx.beginPath();
      ctx.roundRect(4, 4, 312, 76, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badge.title, 160, 34);

      ctx.fillStyle = badge.accent;
      ctx.font = 'bold 15px ui-monospace, monospace';
      ctx.fillText(badge.subtitle, 160, 62);
    }
    labelSurface.tex.needsUpdate = true;
  }, [shouldRenderLabel, labelSurface, selected, hovered, badge]);

  useEffect(() => {
    return () => {
      labelSurface?.tex.dispose();
    };
  }, [labelSurface]);

  if (hiddenBuilding) {
    return null;
  }

  const ringRadius = Math.max(asset.footprint[0], asset.footprint[2]) * 0.56 + 0.8;
  const ringColor = selected
    ? '#22D3EE'
    : guidedHighlight
    ? '#FBBF24'
    : hovered
    ? '#F59E0B'
    : isUpstream
    ? '#3B82F6'
    : isDownstream
    ? '#10B981'
    : LAYER_CLASS_COLORS[asset.layerClass];

  const ringOpacity = selected ? 0.95 : guidedHighlight ? 0.9 : hovered ? 0.8 : 0.55;
  const ringMat = getCachedBasicMaterial(`ring_${ringColor}_${ringOpacity.toFixed(2)}`, {
    color: ringColor,
    transparent: true,
    opacity: ringOpacity,
    side: THREE.DoubleSide,
  });
  const guidedOuterRingMat = guidedHighlight
    ? getCachedBasicMaterial('guided_outer_ring', {
        color: '#38BDF8',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    : null;

  const showSelectionRing =
    selected || guidedHighlight || hovered || isUpstream || isDownstream || showProvenanceRings;
  const labelHeight =
    asset.type === 'wind_turbine'
      ? 38
      : asset.type === 'hv_transmission'
      ? 24
      : Math.max(4.5, asset.footprint[1] + 2.4);

  const renderAssetGeometry = () => {
    switch (asset.type) {
      case 'hv_transmission':
        return <HvTransmissionCorridorModel gridOnline={step.gridConnected} />;
      case 'substation':
        return <SubstationModel gridOnline={step.gridConnected} />;
      case 'transformer':
        return (
          <MainTransformerModel
            loadingPct={txTelemetry?.loadingPct ?? step.transformerLoadingPct}
            gridOnline={step.gridConnected}
          />
        );
      case 'pole_transformer':
        return (
          <PoleTransformerModel
            ratedKva={asset.ratedKva ?? 160}
            loadingPct={txTelemetry?.loadingPct ?? 40}
            isFloodIsolated={txTelemetry?.operatingStatus === 'Flood Isolated'}
          />
        );
      case 'solar_pv':
        return <SolarPvParkModel step={step} />;
      case 'wind_turbine':
        return (
          <WindTurbineModel
            step={step}
            isPlaying={isPlaying}
            speedMult={speedMult}
            guidedActive={guidedActive}
          />
        );
      case 'bess':
        return <BessFacilityModel step={step} />;
      case 'control_centre':
        return (
          <ControlCentreModel
            step={step}
            isPowered={isPowered}
            gridOnline={step.gridConnected}
          />
        );
      case 'sensor':
        return (
          <SensorNodeModel
            sensorKind={asset.sensorKind ?? 'smart_meter'}
            statusColor={sensorStatusColor}
            windSpeedMs={step.windSpeedMs}
            isPlaying={isPlaying}
            speedMult={speedMult}
            guidedActive={guidedActive}
          />
        );
      case 'building':
      default: {
        const pvSiteTelemetry = step.distributedPv?.sites.find((s) => s.buildingId === asset.id);
        switch (asset.id) {
          case 'bldg_health_centre':
            return (
              <HealthCentreModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            );
          case 'bldg_water_pump':
            return (
              <WaterStationModel
                isPowered={isPowered}
                isFloodIsolated={isFloodIsolated}
              />
            );
          case 'bldg_emergency_shelter':
            return (
              <ShelterModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
              />
            );
          case 'bldg_community_centre':
            return (
              <CommunityCentreModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            );
          case 'bldg_school':
            return (
              <PrimarySchoolModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            );
          case 'bldg_marketplace':
            return (
              <MarketplaceModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            );
          default:
            return (
              <ResidentialClusterModel
                windowEmissive={windowEmissive}
                windowIntensity={windowIntensity}
                variant={asset.id}
                pvSiteTelemetry={pvSiteTelemetry}
              />
            );
        }
      }
    }
  };

  return (
    <group
      position={asset.position}
      rotation={[0, asset.rotationY ?? 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(asset.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(asset.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = 'default';
      }}
    >
      {renderAssetGeometry()}

      {showSelectionRing && asset.type !== 'hv_transmission' && (
        <>
          <mesh
            geometry={UNIT_RING_32_GEO}
            material={ringMat}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.06, 0]}
            scale={[ringRadius, ringRadius, 1]}
          />
          {guidedHighlight && guidedOuterRingMat && (
            <>
              <mesh
                geometry={UNIT_RING_32_GEO}
                material={guidedOuterRingMat}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.08, 0]}
                scale={[ringRadius * 1.18, ringRadius * 1.18, 1]}
              />
              {selected && (
                <mesh
                  geometry={UNIT_RING_32_GEO}
                  material={guidedOuterRingMat}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, Math.max(2.6, asset.footprint[1] + 0.55), 0]}
                  scale={[Math.min(4.2, ringRadius * 0.45), Math.min(4.2, ringRadius * 0.45), 1]}
                />
              )}
            </>
          )}
        </>
      )}

      {shouldRenderLabel && labelSurface && (
        <sprite
          position={[0, labelHeight, 0]}
          scale={asset.type === 'sensor' ? [5.4, 1.45, 1] : [8.6, 2.25, 1]}
          renderOrder={12}
        >
          <spriteMaterial map={labelSurface.tex} transparent depthTest={false} />
        </sprite>
      )}
    </group>
  );
};

export const Asset3DModel = React.memo(Asset3DModelInner);
