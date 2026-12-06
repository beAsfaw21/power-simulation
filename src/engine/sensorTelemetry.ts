import {
  HourlySimulationStep,
  MicrogridAsset,
  SimulationParams,
} from '../types/microgrid';
import { computeTransformerTelemetry } from './networkTopology';

export interface SensorTelemetrySnapshot {
  sensorType: string;
  measuredVariable: string;
  currentReading: string;
  unit: string;
  secondaryLabel: string;
  secondaryValue: string;
  commStatus: 'Online' | 'Alert' | 'Fault / Isolated';
  connectedEquipment: string;
  history24h: { hour: number; label: string; value: number }[];
}

export function computeSensorTelemetry(
  asset: MicrogridAsset,
  currentStep: HourlySimulationStep,
  allSteps: HourlySimulationStep[],
  params: SimulationParams,
  allAssets: MicrogridAsset[]
): SensorTelemetrySnapshot {
  const parent = allAssets.find((a) => a.id === asset.connectedAssetId);
  const connectedEquipment = parent ? parent.name : 'Microgrid Field Bus';
  const slice24 = allSteps.slice(0, 24);

  switch (asset.sensorKind) {
    case 'weather_station': {
      return {
        sensorType: 'Pyranometer & Ambient Meteorological Mast',
        measuredVariable: 'Global Horizontal Irradiance (GHI)',
        currentReading: currentStep.irradianceWm2.toFixed(0),
        unit: 'W/m²',
        secondaryLabel: 'Ambient Temp / Cloud Cover',
        secondaryValue: `${params.ambientTempC.toFixed(1)} °C · ${params.cloudCoverPct}%`,
        commStatus: 'Online',
        connectedEquipment,
        history24h: slice24.map((s) => ({
          hour: s.hourOfDay,
          label: s.label,
          value: Math.round(s.irradianceWm2),
        })),
      };
    }

    case 'wind_anemometer': {
      const status =
        currentStep.windStatus === 'Cut-Out Brake'
          ? 'Alert'
          : currentStep.windStatus === 'Offline'
          ? 'Fault / Isolated'
          : 'Online';
      return {
        sensorType: 'Nacelle Ultrasonic Anemometer & Wind Vane',
        measuredVariable: 'Hub-Height Wind Speed (32m)',
        currentReading: currentStep.windSpeedMs.toFixed(2),
        unit: 'm/s',
        secondaryLabel: 'Rotor Speed / Output',
        secondaryValue: `${currentStep.windRotorRpm.toFixed(1)} RPM · ${currentStep.windGenerationKw.toFixed(1)} kW`,
        commStatus: status,
        connectedEquipment,
        history24h: slice24.map((s) => ({
          hour: s.hourOfDay,
          label: s.label,
          value: Math.round(s.windSpeedMs * 100) / 100,
        })),
      };
    }

    case 'transformer_monitor': {
      const txTel = parent ? computeTransformerTelemetry(parent, currentStep, params) : null;
      const oilTemp = txTel ? txTel.oilTempC : params.ambientTempC + 10;
      const loading = txTel ? txTel.loadingPct : currentStep.transformerLoadingPct;
      const commStatus =
        txTel?.operatingStatus === 'Flood Isolated' || txTel?.operatingStatus === 'Disconnected'
          ? 'Fault / Isolated'
          : loading > 80 || oilTemp > 75
          ? 'Alert'
          : 'Online';
      return {
        sensorType: 'Transformer RTD Oil-Temp & Load CT Sensor',
        measuredVariable: 'Top-Oil Winding Temperature',
        currentReading: oilTemp.toFixed(1),
        unit: '°C',
        secondaryLabel: 'Apparent Loading / Losses',
        secondaryValue: `${loading.toFixed(1)}% · ${txTel?.lossesKw.toFixed(2) ?? '0.00'} kW`,
        commStatus,
        connectedEquipment,
        history24h: slice24.map((s) => {
          const t = parent ? computeTransformerTelemetry(parent, s, params) : null;
          return {
            hour: s.hourOfDay,
            label: s.label,
            value: t ? t.oilTempC : params.ambientTempC + 10,
          };
        }),
      };
    }

    case 'bess_bms_monitor': {
      const packTemp = Math.round((params.ambientTempC + 4 + Math.abs(currentStep.batteryPowerKw) * 0.035) * 10) / 10;
      const commStatus =
        currentStep.batterySocPct <= params.minSocPct + 2 ? 'Alert' : 'Online';
      return {
        sensorType: 'BESS Battery Management System (BMS) Telemetry',
        measuredVariable: 'Pack State of Charge (SoC)',
        currentReading: currentStep.batterySocPct.toFixed(1),
        unit: '%',
        secondaryLabel: 'Pack Temp / SoH',
        secondaryValue: `${packTemp.toFixed(1)} °C · ${params.batteryHealthPct}% SoH`,
        commStatus,
        connectedEquipment,
        history24h: slice24.map((s) => ({
          hour: s.hourOfDay,
          label: s.label,
          value: s.batterySocPct,
        })),
      };
    }

    case 'feeder_pq_monitor': {
      const vPu = currentStep.busVoltagesPu.B3_RESIDENTIAL;
      const vVolts = Math.round(vPu * 400);
      const isFault = params.floodSeverityActive || vPu === 0;
      const isAlert = !isFault && (vPu < 0.94 || currentStep.networkStatus === 'Undervoltage');
      return {
        sensorType: 'Feeder CT/VT Power-Quality & Fault Detector',
        measuredVariable: 'Bus B3 Line Voltage (L-L)',
        currentReading: isFault ? '0.0' : vVolts.toFixed(0),
        unit: 'V (0.4 kV nom)',
        secondaryLabel: 'Relay Trip / Pu',
        secondaryValue: isFault ? 'TRIPPED · Flood Isolation' : `${vPu.toFixed(3)} pu · Closed`,
        commStatus: isFault ? 'Fault / Isolated' : isAlert ? 'Alert' : 'Online',
        connectedEquipment,
        history24h: slice24.map((s) => ({
          hour: s.hourOfDay,
          label: s.label,
          value: Math.round(s.busVoltagesPu.B3_RESIDENTIAL * 400),
        })),
      };
    }

    case 'smart_meter':
    default: {
      const targetId = asset.connectedAssetId ?? 'bldg_health_centre';
      const alloc = currentStep.allocations.find((a) => a.assetId === targetId);
      const kw = alloc ? alloc.allocatedKw : 0;
      const commStatus =
        alloc?.status === 'Flood Isolated' || alloc?.status === 'Disconnected'
          ? 'Fault / Isolated'
          : alloc?.status === 'Curtailed'
          ? 'Alert'
          : 'Online';
      return {
        sensorType: 'AMI Three-Phase Smart Electricity Meter',
        measuredVariable: 'Active Power Delivered',
        currentReading: kw.toFixed(1),
        unit: 'kW',
        secondaryLabel: 'Demand Met / Tier',
        secondaryValue: alloc ? `${alloc.servedPct.toFixed(0)}% · Priority ${alloc.priority}` : 'N/A',
        commStatus,
        connectedEquipment,
        history24h: slice24.map((s) => {
          const found = s.allocations.find((a) => a.assetId === targetId);
          return {
            hour: s.hourOfDay,
            label: s.label,
            value: found ? found.allocatedKw : 0,
          };
        }),
      };
    }
  }
}
