import {
  HourlySimulationStep,
  MicrogridAsset,
  SimulationParams,
} from '../types/microgrid';

export interface TransformerTelemetry {
  ratedKva: number;
  primaryVoltageKv: number;
  secondaryVoltageKv: number;
  activePowerKw: number;
  reactivePowerKvar: number;
  apparentPowerKva: number;
  loadingPct: number;
  oilTempC: number;
  efficiencyPct: number;
  lossesKw: number;
  connectedCircuits: string[];
  operatingStatus: 'Nominal' | 'High Load' | 'Disconnected' | 'Flood Isolated';
}

const POWER_FACTOR = 0.92;
const TAN_PHI = Math.tan(Math.acos(POWER_FACTOR)); // ~0.426

export function computeTransformerTelemetry(
  asset: MicrogridAsset,
  step: HourlySimulationStep,
  params: SimulationParams
): TransformerTelemetry {
  const ratedKva = asset.ratedKva ?? 500;
  const primaryVoltageKv = asset.primaryVoltageKv ?? 11;
  const secondaryVoltageKv = asset.secondaryVoltageKv ?? 0.4;

  let activePowerKw = 0;
  let floodIsolated = false;

  if (asset.id === 'tx_main_11_04' || asset.id === 'substation_eeu' || asset.id === 'hv_corridor_132') {
    activePowerKw = step.gridConnected
      ? Math.abs(step.gridImportKw - step.gridExportKw)
      : 0;
  } else {
    const downstreamIds = asset.downstreamIds ?? [];
    const downstreamAllocs = step.allocations.filter((a) => downstreamIds.includes(a.assetId));
    activePowerKw = downstreamAllocs.reduce((sum, a) => sum + a.allocatedKw, 0);
    floodIsolated =
      params.floodSeverityActive &&
      (asset.floodExposed ||
        (downstreamAllocs.length > 0 && downstreamAllocs.every((a) => a.status === 'Flood Isolated')));
  }

  const reactivePowerKvar = Math.round(activePowerKw * TAN_PHI * 100) / 100;
  const apparentPowerKva = Math.round((activePowerKw / POWER_FACTOR) * 100) / 100;
  const loadingPct = Math.round((apparentPowerKva / ratedKva) * 1000) / 10;

  const energized =
    !floodIsolated &&
    (asset.type === 'pole_transformer'
      ? activePowerKw > 0.1 || step.gridConnected
      : step.gridConnected);
  const coreLossKw = energized ? ratedKva * 0.0028 : 0;
  const loadRatio = loadingPct / 100;
  const copperLossKw = energized ? ratedKva * 0.011 * loadRatio * loadRatio : 0;
  const lossesKw = Math.round((coreLossKw + copperLossKw) * 100) / 100;
  const efficiencyPct =
    activePowerKw > 0.5
      ? Math.round((activePowerKw / (activePowerKw + lossesKw)) * 1000) / 10
      : energized
      ? 98.5
      : 0;

  const oilTempC = energized
    ? Math.round((params.ambientTempC + 10 + 36 * Math.pow(Math.min(1.4, loadRatio), 1.6)) * 10) / 10
    : Math.round(params.ambientTempC * 10) / 10;

  let operatingStatus: TransformerTelemetry['operatingStatus'] = 'Nominal';
  if (floodIsolated) {
    operatingStatus = 'Flood Isolated';
  } else if (!energized) {
    operatingStatus = 'Disconnected';
  } else if (loadingPct > 80) {
    operatingStatus = 'High Load';
  }

  const connectedCircuits = (asset.downstreamIds ?? []).map((id) => id.replace(/^bldg_|^tx_/, ''));

  return {
    ratedKva,
    primaryVoltageKv,
    secondaryVoltageKv,
    activePowerKw: Math.round(activePowerKw * 100) / 100,
    reactivePowerKvar,
    apparentPowerKva,
    loadingPct,
    oilTempC,
    efficiencyPct,
    lossesKw,
    connectedCircuits: connectedCircuits.length > 0 ? connectedCircuits : [asset.busId],
    operatingStatus,
  };
}

export function getConnectedAssetIds(
  selectedAssetId: string,
  assets: MicrogridAsset[]
): { upstream: Set<string>; downstream: Set<string> } {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const upstream = new Set<string>();
  const downstream = new Set<string>();

  const walkUpstream = (id: string) => {
    const node = byId.get(id);
    if (!node?.upstreamIds) return;
    for (const up of node.upstreamIds) {
      if (!upstream.has(up)) {
        upstream.add(up);
        walkUpstream(up);
      }
    }
  };

  const walkDownstream = (id: string) => {
    const node = byId.get(id);
    if (!node?.downstreamIds) return;
    for (const down of node.downstreamIds) {
      if (!downstream.has(down)) {
        downstream.add(down);
        walkDownstream(down);
      }
    }
  };

  walkUpstream(selectedAssetId);
  walkDownstream(selectedAssetId);

  return { upstream, downstream };
}

export interface TransmissionTelemetry {
  nominalVoltageLabel: string;
  circuitConfiguration: string;
  numberOfPhases: number;
  conductorType: string;
  lineLengthM: number;
  currentAmps: number;
  activePowerKw: number;
  reactivePowerKvar: number;
  loadingPct: number;
  operatingStatus: 'Energized' | 'High Load' | 'Disconnected (Grid Outage)';
  towerCount: number;
  isRepresentativeAssumption: boolean;
}

export function computeTransmissionTelemetry(
  asset: MicrogridAsset,
  step: HourlySimulationStep
): TransmissionTelemetry {
  const activePowerKw = step.gridConnected
    ? Math.abs(step.gridImportKw - step.gridExportKw)
    : 0;
  const reactivePowerKvar = Math.round(activePowerKw * TAN_PHI * 100) / 100;
  const apparentPowerKva = activePowerKw / POWER_FACTOR;
  const nominalKv = asset.primaryVoltageKv ?? 132;
  // I = S_kVA / (sqrt(3) * V_kV)
  const currentAmps =
    step.gridConnected && apparentPowerKva > 0.05
      ? Math.round((apparentPowerKva / (Math.sqrt(3) * nominalKv)) * 100) / 100
      : 0;

  // Representative thermal rating of 132 kV ACSR feeder bay vs substation capacity
  const ratedMva = (asset.ratedKva ?? 10000) / 1000;
  const loadingPct =
    Math.round(((apparentPowerKva / 1000) / ratedMva) * 10000) / 100;

  let operatingStatus: TransmissionTelemetry['operatingStatus'] = 'Energized';
  if (!step.gridConnected) {
    operatingStatus = 'Disconnected (Grid Outage)';
  } else if (loadingPct > 80) {
    operatingStatus = 'High Load';
  }

  return {
    nominalVoltageLabel: `${nominalKv} / ${asset.secondaryVoltageKv ?? 15} kV (Representative)`,
    circuitConfiguration: asset.circuitConfig ?? 'Single-Circuit Overhead + Dual OPGW Earth Wire',
    numberOfPhases: asset.phaseCount ?? 3,
    conductorType: asset.conductorType ?? 'ACSR 240/40 mm² (Representative assumption)',
    lineLengthM: asset.lineLengthM ?? 192,
    currentAmps,
    activePowerKw: Math.round(activePowerKw * 100) / 100,
    reactivePowerKvar,
    loadingPct,
    operatingStatus,
    towerCount: 4,
    isRepresentativeAssumption: asset.isRepresentativeRating ?? true,
  };
}

