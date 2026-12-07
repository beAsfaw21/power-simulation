import { ADAMA_ASSETS, SCENARIOS } from '../data/adamaDefaults';
import {
  addDaysToDateIso,
  computeSolarGeometry,
  computeWeatherForTime,
} from './astronomyAndWeather';
import {
  applyDistributedPvCurtailment,
  computeDistributedRooftopPvStep,
  getTotalInstalledRooftopPvKwp,
} from './distributedRooftopPv';
import {
  AssetHourAllocation,
  BuildingSector,
  DispatchStrategy,
  HourlySimulationStep,
  LiveWeatherPayload,
  MicrogridAsset,
  ScenarioId,
  SimulationParams,
  SimulationResult,
  SimulationSummaryMetrics,
  StrategyComparisonRow,
  WeatherProfile,
} from '../types/microgrid';

// Normalized 24-hour sector load curves (0..23 EAT) grounded in East African urban microgrid profiles
const SECTOR_CURVES: Record<BuildingSector, number[]> = {
  // Health centre: steady 24/7 baseline (vaccine fridges, lighting) + daytime clinic & lab peak
  health: [
    0.55, 0.52, 0.50, 0.50, 0.52, 0.58, 0.68, 0.80, 0.92, 0.98, 1.00, 0.96,
    0.90, 0.92, 0.95, 0.90, 0.84, 0.78, 0.75, 0.72, 0.68, 0.64, 0.60, 0.56,
  ],
  // Water pumping: high morning & late afternoon tank-filling windows
  water: [
    0.20, 0.15, 0.15, 0.20, 0.35, 0.75, 0.95, 1.00, 0.90, 0.80, 0.65, 0.55,
    0.50, 0.55, 0.65, 0.85, 0.95, 0.90, 0.75, 0.55, 0.40, 0.30, 0.25, 0.20,
  ],
  // Emergency shelter: evening & overnight occupancy peak, morning/noon relief
  shelter: [
    0.75, 0.72, 0.70, 0.70, 0.72, 0.78, 0.75, 0.65, 0.55, 0.50, 0.48, 0.50,
    0.55, 0.58, 0.62, 0.68, 0.78, 0.90, 1.00, 0.98, 0.94, 0.88, 0.82, 0.78,
  ],
  // Community centre: afternoon & evening civic/charging activity
  community: [
    0.12, 0.10, 0.10, 0.10, 0.12, 0.18, 0.30, 0.45, 0.65, 0.75, 0.78, 0.75,
    0.72, 0.78, 0.82, 0.88, 0.94, 1.00, 0.96, 0.85, 0.65, 0.40, 0.22, 0.15,
  ],
  // Primary school: daytime 07:00 - 16:00 classes, low standby overnight
  school: [
    0.08, 0.08, 0.08, 0.08, 0.08, 0.12, 0.28, 0.72, 0.95, 1.00, 0.98, 0.92,
    0.80, 0.88, 0.92, 0.82, 0.48, 0.25, 0.16, 0.12, 0.10, 0.08, 0.08, 0.08,
  ],
  // Marketplace & small businesses: strong daytime commercial & mill operation
  business: [
    0.12, 0.10, 0.10, 0.10, 0.14, 0.22, 0.42, 0.68, 0.88, 0.96, 1.00, 0.98,
    0.92, 0.90, 0.94, 0.96, 0.92, 0.84, 0.72, 0.55, 0.36, 0.24, 0.16, 0.12,
  ],
  // Residential: morning breakfast/coffee peak + strong evening lighting/cooking/mitad ramp
  residential: [
    0.26, 0.22, 0.20, 0.20, 0.24, 0.40, 0.64, 0.68, 0.52, 0.42, 0.38, 0.42,
    0.48, 0.45, 0.42, 0.46, 0.58, 0.78, 0.96, 1.00, 0.94, 0.78, 0.52, 0.34,
  ],
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeJainsFairnessIndex(shares: number[]): number {
  if (shares.length === 0) return 1;
  const sum = shares.reduce((a, b) => a + b, 0);
  const sumSq = shares.reduce((a, b) => a + b * b, 0);
  if (sumSq === 0) return 1;
  return clamp((sum * sum) / (shares.length * sumSq), 0, 1);
}

export function computeIrradianceForHour(
  hourIndex: number,
  weatherProfile: WeatherProfile,
  irradianceScale: number,
  cloudCoverPct: number
): { irradianceWm2: number; solarElevationDeg: number } {
  const hourOfDay = hourIndex % 24;
  const dayIndex = Math.floor(hourIndex / 24);
  // Adama (8.54°N) sunrise ~06:15, solar noon ~12:15, sunset ~18:15
  if (hourOfDay < 6 || hourOfDay > 18) {
    return { irradianceWm2: 0, solarElevationDeg: 0 };
  }
  const solarPhase = ((hourOfDay - 6) / 12) * Math.PI;
  const sinElev = Math.sin(solarPhase);
  const solarElevationDeg = Math.round(sinElev * 78 * 10) / 10;

  // Clear-sky GHI peak ~960 W/m² at Adama 1,712m altitude
  const clearSkyWm2 = 960 * Math.pow(sinElev, 1.15);

  let weatherFactor = 1.0;
  if (weatherProfile === 'partly_cloudy') {
    const dip = Math.sin(hourIndex * 0.9 + dayIndex * 1.4) * 0.18;
    weatherFactor = 0.78 + dip;
  } else if (weatherProfile === 'kiremt_overcast') {
    const ripple = Math.cos(hourIndex * 0.7 + dayIndex * 0.8) * 0.08;
    weatherFactor = 0.40 + ripple;
  }

  const cloudAttenuation = clamp(1 - (cloudCoverPct / 100) * 0.62, 0.18, 1.0);
  const rawWm2 = clearSkyWm2 * weatherFactor * cloudAttenuation * irradianceScale;

  return {
    irradianceWm2: Math.max(0, Math.round(rawWm2 * 10) / 10),
    solarElevationDeg,
  };
}

export function computePvOutputKw(
  irradianceWm2: number,
  params: SimulationParams
): { pvKw: number; cellTempC: number } {
  if (irradianceWm2 <= 0 || params.pvCapacityKwp <= 0) {
    return { pvKw: 0, cellTempC: params.ambientTempC };
  }
  const cellTempC = params.ambientTempC + ((45 - 20) / 800) * irradianceWm2;
  const tempFactor = clamp(1 - 0.0038 * (cellTempC - 25), 0.72, 1.08);
  const effRatio = params.panelEfficiencyPct / 20.5;
  const inverterEff = 0.96;

  const pvKw = params.pvCapacityKwp * (irradianceWm2 / 1000) * effRatio * tempFactor * inverterEff;
  return {
    pvKw: Math.max(0, Math.round(pvKw * 100) / 100),
    cellTempC: Math.round(cellTempC * 10) / 10,
  };
}

/**
 * Synthetic Adama Rift-Valley diurnal wind curve (m/s at ~30m hub height).
 * Calm early morning (01:00–05:00 EAT ~2.6–3.2 m/s), thermal Rift-Valley afternoon peak (14:00–19:00 EAT ~7.2–8.4 m/s).
 * Explicitly flagged as prototype research curve requiring local anemometer mast validation.
 */
export function computeWindSpeedForHour(
  hourIndex: number,
  weatherProfile: WeatherProfile,
  windSpeedScale: number
): number {
  const hourOfDay = hourIndex % 24;
  const dayIndex = Math.floor(hourIndex / 24);
  // Base diurnal curve peaking at ~16:00 EAT
  const phase = ((hourOfDay - 16) / 24) * Math.PI * 2;
  const diurnal = 5.2 + 2.6 * Math.cos(phase) + Math.sin(hourIndex * 0.65 + dayIndex * 1.1) * 0.55;

  const weatherShift =
    weatherProfile === 'kiremt_overcast' ? 1.15 : weatherProfile === 'partly_cloudy' ? 0.45 : 0;

  const windMs = Math.max(0.5, (diurnal + weatherShift) * windSpeedScale);
  return Math.round(windMs * 100) / 100;
}

export function computeWindOutputKw(
  windSpeedMs: number,
  params: SimulationParams
): {
  windKw: number;
  rotorRpm: number;
  windStatus: HourlySimulationStep['windStatus'];
} {
  if (params.windCapacityKw <= 0) {
    return { windKw: 0, rotorRpm: 0, windStatus: 'Offline' };
  }
  const cutIn = params.windCutInMs ?? 3.0;
  const rated = params.windRatedMs ?? 11.5;
  const cutOut = params.windCutOutMs ?? 22.0;

  if (windSpeedMs < cutIn) {
    return {
      windKw: 0,
      rotorRpm: Math.round(windSpeedMs * 1.5 * 10) / 10,
      windStatus: 'Below Cut-In',
    };
  }
  if (windSpeedMs > cutOut) {
    return {
      windKw: 0,
      rotorRpm: 0,
      windStatus: 'Cut-Out Brake',
    };
  }

  let powerRatio = 1.0;
  if (windSpeedMs < rated) {
    const v3 = Math.pow(windSpeedMs, 3);
    const vIn3 = Math.pow(cutIn, 3);
    const vRated3 = Math.pow(rated, 3);
    powerRatio = clamp((v3 - vIn3) / Math.max(1, vRated3 - vIn3), 0, 1);
  }

  const pcsEff = 0.95; // Permanent-magnet synchronous generator + back-to-back PCS efficiency
  const windKw = Math.round(params.windCapacityKw * powerRatio * pcsEff * 100) / 100;
  const speedFrac = clamp((windSpeedMs - cutIn) / Math.max(1, rated - cutIn), 0, 1);
  const rotorRpm = Math.round((12 + speedFrac * 22) * 10) / 10;

  return {
    windKw,
    rotorRpm,
    windStatus: 'Generating',
  };
}

function getSectorPeakKw(sector: BuildingSector, params: SimulationParams, asset: MicrogridAsset): number {
  const surge = params.emergencySurgeActive;
  switch (sector) {
    case 'health':
      return params.healthCentrePeakKw * (surge ? 1.45 : 1.0);
    case 'water':
      return params.waterPumpingPeakKw * (surge ? 1.55 : 1.0);
    case 'shelter':
      return params.emergencyShelterPeakKw * (surge ? 2.20 : 1.0);
    case 'community':
      return params.communityCentrePeakKw * (surge ? 1.25 : 1.0);
    case 'school':
      return params.schoolPeakKw * (surge ? 0.55 : 1.0);
    case 'business':
      return params.businessPeakKw;
    case 'residential': {
      const clusterShare = asset.basePeakLoadKw / 135;
      return params.householdPeakKw * clusterShare;
    }
  }
}

export function isGridAvailableAtHour(hourIndex: number, params: SimulationParams): boolean {
  if (params.outageDurationHours > 0) {
    const inOutageWindow =
      hourIndex >= params.outageStartHour &&
      hourIndex < params.outageStartHour + params.outageDurationHours;
    if (inOutageWindow) return false;
    if (hourIndex >= params.outageStartHour + params.outageDurationHours) {
      return true;
    }
  }
  return params.gridConnected;
}

function allocateLoadsForHour(
  demands: { asset: MicrogridAsset; demandKw: number; floodIsolated: boolean }[],
  availablePowerKw: number,
  params: SimulationParams,
  strategy: DispatchStrategy,
  gridOnline: boolean
): AssetHourAllocation[] {
  let remainingKw = Math.max(0, availablePowerKw);

  const allocationsMap = new Map<string, AssetHourAllocation>();

  // Step 0: Handle Flood-Isolated Equipment deterministically (Scenario G)
  const activeDemands = demands.filter((d) => {
    if (d.floodIsolated) {
      allocationsMap.set(d.asset.id, {
        assetId: d.asset.id,
        assetName: d.asset.name,
        sector: d.asset.sector!,
        priority: d.asset.priority!,
        busId: d.asset.busId,
        demandKw: d.demandKw,
        allocatedKw: 0,
        unservedKw: d.demandKw,
        servedPct: 0,
        status: 'Flood Isolated',
        reason: 'Disconnected by safety protection relay due to Scenario G eastern drainage flood exposure on Bus B3.',
      });
      return false;
    }
    return true;
  });

  const p1Items = activeDemands.filter((d) => d.asset.priority === 1);
  const p2Items = activeDemands.filter((d) => d.asset.priority === 2);
  const p3Items = activeDemands.filter((d) => d.asset.priority === 3);

  const allocateGroupProportional = (
    items: typeof activeDemands,
    budgetKw: number,
    servedReason: string,
    curtailReason: string,
    zeroReason: string
  ): number => {
    const totalGroupDemand = items.reduce((s, item) => s + item.demandKw, 0);
    if (totalGroupDemand <= 0) {
      for (const item of items) {
        allocationsMap.set(item.asset.id, {
          assetId: item.asset.id,
          assetName: item.asset.name,
          sector: item.asset.sector!,
          priority: item.asset.priority!,
          busId: item.asset.busId,
          demandKw: 0,
          allocatedKw: 0,
          unservedKw: 0,
          servedPct: 100,
          status: 'Supplied',
          reason: servedReason,
        });
      }
      return 0;
    }

    const ratio = clamp(budgetKw / totalGroupDemand, 0, 1);
    let used = 0;

    for (const item of items) {
      const existing = allocationsMap.get(item.asset.id);
      const prevAlloc = existing ? existing.allocatedKw : 0;
      const alloc = Math.round((prevAlloc + item.demandKw * ratio) * 100) / 100;
      const cappedAlloc = Math.min(item.demandKw, alloc);
      used += cappedAlloc - prevAlloc;

      const unserved = Math.max(0, Math.round((item.demandKw - cappedAlloc) * 100) / 100);
      const servedPct = item.demandKw > 0 ? Math.round((cappedAlloc / item.demandKw) * 1000) / 10 : 100;

      let status: AssetHourAllocation['status'] = 'Supplied';
      let reason = servedReason;
      if (cappedAlloc <= 0.01 && item.demandKw > 0) {
        status = 'Disconnected';
        reason = zeroReason;
      } else if (unserved > 0.05) {
        status = 'Curtailed';
        reason = curtailReason;
      }

      allocationsMap.set(item.asset.id, {
        assetId: item.asset.id,
        assetName: item.asset.name,
        sector: item.asset.sector!,
        priority: item.asset.priority!,
        busId: item.asset.busId,
        demandKw: Math.round(item.demandKw * 100) / 100,
        allocatedKw: cappedAlloc,
        unservedKw: unserved,
        servedPct,
        status,
        reason,
      });
    }
    return used;
  };

  // 1. Always protect Priority 1 (Life-Critical Services) first
  const p1Demand = p1Items.reduce((s, d) => s + d.demandKw, 0);
  const p1Used = allocateGroupProportional(
    p1Items,
    Math.min(remainingKw, p1Demand),
    gridOnline
      ? 'Supplied 100% via Grid + Solar PV + Wind hybrid dispatch (Priority 1 Life-Critical).'
      : 'Priority 1 Life-Critical load fully protected via PV + Wind + BESS islanded reserve.',
    'Partial curtailment under extreme multi-day deficit after exhausting BESS minimum SoC.',
    'Disconnected: total available microgrid generation & storage depleted.'
  );
  remainingKw = Math.max(0, remainingKw - p1Used);

  if (strategy === 'rule_based') {
    const p2Demand = p2Items.reduce((s, d) => s + d.demandKw, 0);
    const p2Used = allocateGroupProportional(
      p2Items,
      Math.min(remainingKw, p2Demand),
      'Supplied via greedy priority cascade (Priority 2 Essential Service).',
      'Curtailed after Priority 1 reservation in rule-based cascade.',
      'Shed completely: Priority 1 absorbed remaining available capacity.'
    );
    remainingKw = Math.max(0, remainingKw - p2Used);

    const p3Demand = p3Items.reduce((s, d) => s + d.demandKw, 0);
    allocateGroupProportional(
      p3Items,
      Math.min(remainingKw, p3Demand),
      'Supplied after all Priority 1 & 2 institutional loads met.',
      'Curtailed by rule-based priority order; households absorb deficit.',
      'Disconnected by rule-based EMS: institutional loads consumed remaining supply.'
    );
  } else {
    const householdItems = p3Items.filter((d) => d.asset.sector === 'residential');
    const businessItems = p3Items.filter((d) => d.asset.sector !== 'residential');

    const totalHouseholdDemand = householdItems.reduce((s, d) => s + d.demandKw, 0);
    const floorRatio = clamp(params.minHouseholdEquityFloorPct / 100, 0.15, 0.65);
    const targetHouseholdLifelineKw = totalHouseholdDemand * floorRatio;

    const householdLifelineBudget = Math.min(remainingKw, targetHouseholdLifelineKw);
    const hhFloorUsed = allocateGroupProportional(
      householdItems,
      householdLifelineBudget,
      'Supplied with protected community equity allocation.',
      `Minimum ${params.minHouseholdEquityFloorPct}% household lifeline preserved by fairness optimizer.`,
      'Insufficient surplus beyond Priority 1 life-critical loads.'
    );
    remainingKw = Math.max(0, remainingKw - hhFloorUsed);

    const p2Demand = p2Items.reduce((s, d) => s + d.demandKw, 0);
    const p2Used = allocateGroupProportional(
      p2Items,
      Math.min(remainingKw, p2Demand),
      'Priority 2 Essential service supplied after P1 & household lifeline protection.',
      'Moderately curtailed to balance essential services with household lifeline equity.',
      'Shed due to severe energy deficit after P1 & lifeline protection.'
    );
    remainingKw = Math.max(0, remainingKw - p2Used);

    if (remainingKw > 0.05) {
      const remainingHouseholdItems = householdItems.map((h) => {
        const already = allocationsMap.get(h.asset.id)?.allocatedKw ?? 0;
        return { ...h, demandKw: Math.max(0, h.demandKw - already) };
      });
      const residualP3 = [...remainingHouseholdItems, ...businessItems];
      const residualDemand = residualP3.reduce((s, d) => s + d.demandKw, 0);
      const ratio = residualDemand > 0 ? clamp(remainingKw / residualDemand, 0, 1) : 1;

      for (const item of residualP3) {
        const orig = activeDemands.find((a) => a.asset.id === item.asset.id)!;
        const prev = allocationsMap.get(item.asset.id)?.allocatedKw ?? 0;
        const added = item.demandKw * ratio;
        const totalAlloc = Math.min(orig.demandKw, Math.round((prev + added) * 100) / 100);
        const unserved = Math.max(0, Math.round((orig.demandKw - totalAlloc) * 100) / 100);
        const servedPct = orig.demandKw > 0 ? Math.round((totalAlloc / orig.demandKw) * 1000) / 10 : 100;

        allocationsMap.set(orig.asset.id, {
          assetId: orig.asset.id,
          assetName: orig.asset.name,
          sector: orig.asset.sector!,
          priority: orig.asset.priority!,
          busId: orig.asset.busId,
          demandKw: Math.round(orig.demandKw * 100) / 100,
          allocatedKw: totalAlloc,
          unservedKw: unserved,
          servedPct,
          status: unserved <= 0.05 ? 'Supplied' : totalAlloc > 0.05 ? 'Curtailed' : 'Disconnected',
          reason:
            unserved <= 0.05
              ? 'Supplied 100% under equity-aware community dispatch.'
              : totalAlloc > 0.05
              ? `Fairness-guided partial supply (${servedPct.toFixed(0)}%) preserving minimum household access.`
              : 'Curtailed to protect Priority 1 & Priority 2 community services.',
        });
      }
    } else {
      allocateGroupProportional(
        businessItems,
        0,
        'Supplied.',
        'Curtailed to protect Priority 1, Priority 2, and household lifeline loads.',
        'Curtailed during outage to protect critical services and minimum household power.'
      );
    }
  }

  return demands.map((d) => allocationsMap.get(d.asset.id)!);
}

export function runMicrogridSimulation(
  params: SimulationParams,
  scenarioId: ScenarioId = 'A',
  assets: MicrogridAsset[] = ADAMA_ASSETS,
  liveWeather: LiveWeatherPayload | null = null
): SimulationResult {
  const buildingAssets = assets.filter((a) => a.type === 'building' && a.sector);
  const controlAsset = assets.find((a) => a.type === 'control_centre');
  const baseDateIso = params.simulationDate ?? '2026-06-21';

  const usableCapKwh = Math.max(10, params.batteryCapacityKwh * (params.batteryHealthPct / 100));
  const minEnergyKwh = usableCapKwh * (params.minSocPct / 100);
  const maxEnergyKwh = usableCapKwh * 0.98;
  let storedEnergyKwh = clamp(
    usableCapKwh * (params.initialSocPct / 100),
    minEnergyKwh,
    maxEnergyKwh
  );

  const etaOneWay = Math.sqrt(clamp(params.roundTripEfficiencyPct / 100, 0.5, 0.99));
  const steps: HourlySimulationStep[] = [];

  const horizon = params.durationHours;
  const hourlyPre = Array.from({ length: horizon }, (_, h) => {
    const dayIndex = Math.floor(h / 24);
    const hourOfDay = h % 24;
    const stepDateIso = addDaysToDateIso(baseDateIso, dayIndex);
    const secOfDay = hourOfDay * 3600 + 1800; // mid-hour physical representation

    const solar = computeSolarGeometry(stepDateIso, secOfDay);
    const weather = computeWeatherForTime(params, stepDateIso, secOfDay, liveWeather);

    const irradianceWm2 = weather.solarIrradianceWm2;
    const solarElevationDeg = Math.round(solar.elevationDeg * 10) / 10;

    // Temperature-coupled PV output with dust soiling / rain cleaning factor
    const pvCalc = computePvOutputKw(irradianceWm2, {
      ...params,
      ambientTempC: weather.temperatureC,
    });
    const dustFactor = weather.condition === 'dusty' ? 0.94 : weather.rainfallMmPerHr > 1 ? 0.99 : 0.98;
    const parkPvKw = Math.round(pvCalc.pvKw * dustFactor * 100) / 100;
    const cellTempC = pvCalc.cellTempC;

    const windSpeedMs = weather.windSpeedMs;
    const { windKw, rotorRpm, windStatus } = computeWindOutputKw(windSpeedMs, params);

    // Slight thermal cooling demand increase during heatwaves (> 31°C)
    const heatCoolingMult = weather.temperatureC > 31 ? 1 + (weather.temperatureC - 31) * 0.015 : 1.0;

    const assetDemands = buildingAssets.map((asset) => {
      const sector = asset.sector!;
      const curveVal = SECTOR_CURVES[sector][hourOfDay];
      const peakKw = getSectorPeakKw(sector, params, asset) * heatCoolingMult;
      const demandKw = Math.round(peakKw * curveVal * 100) / 100;
      const floodIsolated = params.floodSeverityActive && asset.floodExposed;
      return { asset, demandKw, floodIsolated };
    });

    const microgridBuildingDemandsKw: Record<string, number> = {};
    for (const d of assetDemands) {
      microgridBuildingDemandsKw[d.asset.id] = d.floodIsolated ? 0 : d.demandKw;
    }

    const gridOnline = isGridAvailableAtHour(h, params);

    const distributedPvPre = computeDistributedRooftopPvStep({
      irradianceWm2,
      solarAzimuthDeg: solar.azimuthDeg,
      ambientTempC: weather.temperatureC,
      weatherCondition: weather.condition,
      rainfallMmPerHr: weather.rainfallMmPerHr,
      hourOfDay,
      gridConnected: gridOnline,
      floodActive: params.floodSeverityActive,
      params,
      centralizedParkKw: parkPvKw,
      microgridBuildingDemandsKw,
    });

    const distributedMicrogridContributionKw = distributedPvPre.sites.reduce((sum, s) => {
      if (s.connectionScope === 'microgrid_direct') return sum + s.generationKw;
      return sum + s.exportedKw;
    }, 0);

    const pvKw = Math.round((parkPvKw + distributedMicrogridContributionKw) * 100) / 100;

    // Deterministic synthetic AI forecast (~8-11% error band relative to actuals)
    const forecastNoise = 1 + Math.sin(h * 1.37 + 0.5) * 0.085;
    const windNoise = 1 + Math.cos(h * 1.15 + 0.3) * 0.11;
    const forecastIrradianceWm2 = Math.max(0, Math.round(irradianceWm2 * forecastNoise * 10) / 10);
    const pvForecastKw = Math.max(0, Math.round(pvKw * forecastNoise * 100) / 100);
    const windForecastKw = Math.max(0, Math.round(windKw * windNoise * 100) / 100);

    // Public street lighting turns on progressively as solar elevation drops below +4°
    const streetLightingLoadKw =
      Math.round((params.streetLightingPeakKw ?? 8) * solar.streetlightDimFactor * 100) / 100;

    const totalBuildingDemand = assetDemands.reduce((s, d) => s + d.demandKw, 0);
    const controlLoad = controlAsset ? controlAsset.basePeakLoadKw : 4;
    const totalDemandKw =
      Math.round((totalBuildingDemand + controlLoad + streetLightingLoadKw) * 100) / 100;
    const forecastDemandKw = Math.round(totalDemandKw * (1 + Math.cos(h * 0.85) * 0.06) * 100) / 100;

    return {
      h,
      hourOfDay,
      dayNumber: dayIndex + 1,
      irradianceWm2,
      forecastIrradianceWm2,
      solarElevationDeg,
      solarAzimuthDeg: solar.azimuthDeg,
      sunriseFormatted: solar.sunriseFormatted,
      sunsetFormatted: solar.sunsetFormatted,
      weather,
      cellTempC,
      parkPvKw,
      pvKw,
      distributedPvPre,
      pvForecastKw,
      windSpeedMs,
      windKw,
      windForecastKw,
      windRotorRpm: rotorRpm,
      windStatus,
      assetDemands,
      streetLightingLoadKw,
      totalDemandKw,
      forecastDemandKw,
      controlLoad,
      gridOnline,
    };
  });

  for (let h = 0; h < horizon; h++) {
    const pre = hourlyPre[h];
    const activeDemandKw =
      pre.assetDemands.reduce((s, d) => s + (d.floodIsolated ? 0 : d.demandKw), 0) + pre.controlLoad;

    let upcomingOutageSoon = false;
    if (params.strategy === 'ai_optimization') {
      for (let k = 1; k <= 4 && h + k < horizon; k++) {
        const fut = hourlyPre[h + k];
        if (!fut.gridOnline || (fut.pvForecastKw + fut.windForecastKw) < fut.forecastDemandKw * 0.35) {
          upcomingOutageSoon = true;
        }
      }
    }

    const maxDischargePowerKw = Math.min(
      params.batteryMaxDischargeKw,
      Math.max(0, (storedEnergyKwh - minEnergyKwh) * etaOneWay)
    );
    const maxChargePowerKw = Math.min(
      params.batteryMaxChargeKw,
      Math.max(0, (maxEnergyKwh - storedEnergyKwh) / etaOneWay)
    );

    const totalRenewKw = pre.pvKw + pre.windKw;
    const pvFrac = totalRenewKw > 0 ? pre.pvKw / totalRenewKw : 0;
    const windFrac = totalRenewKw > 0 ? pre.windKw / totalRenewKw : 0;

    let renewToLoadsKw = 0;
    let renewToBatteryKw = 0;
    let batteryToLoadsKw = 0;
    let gridToLoadsKw = 0;
    let gridToBatteryKw = 0;
    let gridExportKw = 0;
    let renewCurtailmentKw = 0;
    let surplusRenewKw = 0;
    let netLoadRemainingKw = 0;

    if (
      !pre.gridOnline &&
      (params.strategy === 'optimization' || params.strategy === 'ai_optimization') &&
      totalRenewKw > 0
    ) {
      const p1PlusLifelineKw =
        pre.assetDemands
          .filter((d) => !d.floodIsolated)
          .reduce((s, d) => {
            if (d.asset.priority === 1) return s + d.demandKw;
            if (d.asset.priority === 2) return s + d.demandKw * 0.65;
            if (d.asset.sector === 'residential') {
              return s + d.demandKw * (params.minHouseholdEquityFloorPct / 100);
            }
            return s;
          }, 0) + pre.controlLoad;

      const essentialCapKw = Math.min(activeDemandKw, p1PlusLifelineKw);
      const renewForEssential = Math.min(totalRenewKw, essentialCapKw);
      let renewAfterEssential = Math.max(0, totalRenewKw - renewForEssential);

      const targetChargeSocKwh = usableCapKwh * 0.90;
      const chargeNeedKw = storedEnergyKwh < targetChargeSocKwh ? maxChargePowerKw : 0;
      renewToBatteryKw = Math.min(renewAfterEssential, chargeNeedKw);
      if (renewToBatteryKw > 0) {
        storedEnergyKwh += renewToBatteryKw * etaOneWay;
        renewAfterEssential -= renewToBatteryKw;
      }

      const extraLoadsCap = Math.max(0, activeDemandKw - renewForEssential);
      const renewForExtraLoads = Math.min(renewAfterEssential, extraLoadsCap);
      renewToLoadsKw = renewForEssential + renewForExtraLoads;
      surplusRenewKw = Math.max(0, totalRenewKw - renewToLoadsKw - renewToBatteryKw);
      netLoadRemainingKw = Math.max(0, activeDemandKw - renewToLoadsKw);
    } else {
      renewToLoadsKw = Math.min(totalRenewKw, activeDemandKw);
      surplusRenewKw = Math.max(0, totalRenewKw - renewToLoadsKw);
      netLoadRemainingKw = Math.max(0, activeDemandKw - renewToLoadsKw);

      if (surplusRenewKw > 0 && maxChargePowerKw > 0) {
        renewToBatteryKw = Math.min(surplusRenewKw, maxChargePowerKw);
        storedEnergyKwh += renewToBatteryKw * etaOneWay;
        surplusRenewKw -= renewToBatteryKw;
      }
    }

    if (surplusRenewKw > 0) {
      if (pre.gridOnline && params.gridExportPermitted) {
        gridExportKw = surplusRenewKw;
      } else {
        renewCurtailmentKw = surplusRenewKw;
      }
    }

    // Split renewable flows proportionally between Solar PV and Wind Turbine
    const pvToLoadsKw = renewToLoadsKw * pvFrac;
    const windToLoadsKw = renewToLoadsKw * windFrac;
    const pvToBatteryKw = renewToBatteryKw * pvFrac;
    const windToBatteryKw = renewToBatteryKw * windFrac;
    const pvExportKw = gridExportKw * pvFrac;
    const windExportKw = gridExportKw * windFrac;
    const pvCurtailmentKw = renewCurtailmentKw * pvFrac;

    // Net load deficit handling (Grid vs BESS)
    if (pre.gridOnline) {
      const importCap = params.gridImportLimitKw;
      if (params.strategy === 'rule_based') {
        gridToLoadsKw = Math.min(netLoadRemainingKw, importCap);
        const residualAfterGrid = Math.max(0, netLoadRemainingKw - gridToLoadsKw);
        if (residualAfterGrid > 0 && maxDischargePowerKw > 0) {
          batteryToLoadsKw = Math.min(residualAfterGrid, maxDischargePowerKw);
          storedEnergyKwh -= batteryToLoadsKw / etaOneWay;
        }
      } else {
        const socNow = (storedEnergyKwh / usableCapKwh) * 100;
        const canPeakShave = !upcomingOutageSoon && socNow > 45;
        if (canPeakShave && netLoadRemainingKw > 0) {
          const shaveTarget = Math.min(netLoadRemainingKw * 0.55, maxDischargePowerKw);
          batteryToLoadsKw = shaveTarget;
          storedEnergyKwh -= batteryToLoadsKw / etaOneWay;
          netLoadRemainingKw -= batteryToLoadsKw;
        }
        gridToLoadsKw = Math.min(netLoadRemainingKw, importCap);

        const remainingImportHeadroom = Math.max(0, importCap - gridToLoadsKw);
        const remainingChargeHeadroom = Math.max(0, maxChargePowerKw - renewToBatteryKw);
        if (
          params.strategy === 'ai_optimization' &&
          upcomingOutageSoon &&
          socNow < 90 &&
          remainingImportHeadroom > 5 &&
          remainingChargeHeadroom > 5
        ) {
          gridToBatteryKw = Math.min(remainingImportHeadroom * 0.7, remainingChargeHeadroom);
          storedEnergyKwh += gridToBatteryKw * etaOneWay;
        }
      }
    } else {
      if (netLoadRemainingKw > 0 && maxDischargePowerKw > 0) {
        const p1NeedNow =
          pre.assetDemands
            .filter((d) => !d.floodIsolated && d.asset.priority === 1)
            .reduce((s, d) => s + d.demandKw, 0) + pre.controlLoad;
        const p1UnmetNow = Math.max(0, p1NeedNow - renewToLoadsKw);

        let dischargeLimit = maxDischargePowerKw;

        if (params.strategy === 'optimization' || params.strategy === 'ai_optimization') {
          const lookaheadHours = params.strategy === 'ai_optimization' ? 12 : 8;
          let futureP1NetDeficitKwh = 0;
          let darkHoursCount = 1;
          for (let k = 1; k <= lookaheadHours && h + k < horizon; k++) {
            const fut = hourlyPre[h + k];
            if (fut.gridOnline) break;
            const futP1 =
              fut.assetDemands
                .filter((d) => !d.floodIsolated && d.asset.priority === 1)
                .reduce((s, d) => s + d.demandKw, 0) + fut.controlLoad;
            const futRenew =
              params.strategy === 'ai_optimization'
                ? (fut.pvForecastKw + fut.windForecastKw) * 0.92
                : (fut.pvKw + fut.windKw) * 0.9;
            if (futP1 > futRenew) {
              futureP1NetDeficitKwh += futP1 - futRenew;
              darkHoursCount++;
            }
          }

          const availableEnergyKwh = Math.max(0, (storedEnergyKwh - minEnergyKwh) * etaOneWay);
          const futureReserveNeededKwh = futureP1NetDeficitKwh / etaOneWay;
          const surplusEnergyOverP1ReserveKwh = Math.max(0, availableEnergyKwh - futureReserveNeededKwh);

          const sustainableExtraKw = surplusEnergyOverP1ReserveKwh / darkHoursCount;
          dischargeLimit = Math.min(maxDischargePowerKw, p1UnmetNow + sustainableExtraKw);
        }

        batteryToLoadsKw = Math.min(netLoadRemainingKw, dischargeLimit);
        storedEnergyKwh -= batteryToLoadsKw / etaOneWay;
      }
    }

    storedEnergyKwh = clamp(storedEnergyKwh, minEnergyKwh, maxEnergyKwh);
    const socPct = Math.round((storedEnergyKwh / usableCapKwh) * 1000) / 10;

    const totalSuppliedInclControl = renewToLoadsKw + batteryToLoadsKw + gridToLoadsKw;
    const controlSupplied = Math.min(pre.controlLoad, totalSuppliedInclControl);
    const remainingAfterControl = Math.max(0, totalSuppliedInclControl - controlSupplied);
    // Reserve Priority 1 + lifeline building capacity before public street lighting during extreme deficits
    const buildingDemandActive = pre.assetDemands.reduce(
      (s, d) => s + (d.floodIsolated ? 0 : d.demandKw),
      0
    );
    const streetLightSupplied =
      remainingAfterControl > buildingDemandActive
        ? Math.min(pre.streetLightingLoadKw, remainingAfterControl - buildingDemandActive)
        : pre.gridOnline
        ? pre.streetLightingLoadKw
        : Math.min(pre.streetLightingLoadKw, remainingAfterControl * 0.06);
    const availableForBuildings = Math.max(0, remainingAfterControl - streetLightSupplied);

    const allocations = allocateLoadsForHour(
      pre.assetDemands,
      availableForBuildings,
      params,
      params.strategy,
      pre.gridOnline
    );

    const p1DemandKw = allocations.filter((a) => a.priority === 1).reduce((s, a) => s + a.demandKw, 0);
    const p1ServedKw = allocations.filter((a) => a.priority === 1).reduce((s, a) => s + a.allocatedKw, 0);
    const p2DemandKw = allocations.filter((a) => a.priority === 2).reduce((s, a) => s + a.demandKw, 0);
    const p2ServedKw = allocations.filter((a) => a.priority === 2).reduce((s, a) => s + a.allocatedKw, 0);
    const p3DemandKw = allocations.filter((a) => a.priority === 3).reduce((s, a) => s + a.demandKw, 0);
    const p3ServedKw = allocations.filter((a) => a.priority === 3).reduce((s, a) => s + a.allocatedKw, 0);

    const totalBuildingServed = p1ServedKw + p2ServedKw + p3ServedKw;
    const totalServedKw = Math.round((totalBuildingServed + controlSupplied + streetLightSupplied) * 100) / 100;
    const totalUnservedKw = Math.max(0, Math.round((pre.totalDemandKw - totalServedKw) * 100) / 100);

    const txPowerKva = Math.abs(gridToLoadsKw + gridToBatteryKw - gridExportKw) * 1.05;
    const transformerLoadingPct = Math.round((txPowerKva / 500) * 1000) / 10;

    const isRingTopology = params.distributionTopology === 'ring';
    const ringDropFactor = isRingTopology ? 0.72 : 1.0;
    const ringLossFactor = isRingTopology ? 0.86 : 1.0;

    const busLoadingRatio = clamp(totalServedKw / 380, 0, 1.4);
    const renewSupportBoost = clamp((renewToLoadsKw + batteryToLoadsKw) / 300, 0, 1) * 0.015;
    const vB0 = pre.gridOnline ? 1.0 - transformerLoadingPct * 0.00018 : 0.0;
    const vB1 = clamp((pre.gridOnline ? 0.995 : 1.002) - busLoadingRatio * 0.022 * ringDropFactor + renewSupportBoost, 0.91, 1.04);
    const vB2 = clamp((pre.gridOnline ? 0.99 : 0.996) - busLoadingRatio * 0.031 * ringDropFactor + renewSupportBoost, 0.90, 1.04);
    const vB3 = params.floodSeverityActive
      ? 0.0
      : clamp((pre.gridOnline ? 0.985 : 0.988) - busLoadingRatio * 0.044 * ringDropFactor + renewSupportBoost * 0.6, 0.88, 1.03);

    const feederFlowKw = gridToLoadsKw + renewToLoadsKw * 0.55 + batteryToLoadsKw * 0.55;
    const distributionLossesKw = Math.round((0.028 * feederFlowKw * (0.7 + 0.5 * busLoadingRatio) * ringLossFactor) * 100) / 100;

    let networkStatus: HourlySimulationStep['networkStatus'] = 'Nominal';
    if (params.floodSeverityActive) {
      networkStatus = 'Flood Isolation';
    } else if (!pre.gridOnline) {
      networkStatus = 'Islanded';
    } else if (vB3 < 0.94 || vB2 < 0.94) {
      networkStatus = 'Undervoltage';
    } else if (transformerLoadingPct > 80) {
      networkStatus = 'High Load';
    }

    const batteryNetKw = Math.round((renewToBatteryKw + gridToBatteryKw - batteryToLoadsKw) * 100) / 100;
    const avgCriticalLoadKw = Math.max(15, p1DemandKw + pre.controlLoad);
    const backupHours = Math.round(((storedEnergyKwh - minEnergyKwh) / avgCriticalLoadKw) * 10) / 10;

    const pvCurtailRatio = pre.pvKw > 0.05 ? clamp(pvCurtailmentKw / pre.pvKw, 0, 1) : 0;
    const distributedPvBase =
      pvCurtailRatio > 0.001
        ? applyDistributedPvCurtailment(pre.distributedPvPre, pvCurtailRatio)
        : pre.distributedPvPre;
    const distributedPv = {
      ...distributedPvBase,
      centralizedParkKw: Math.round(pre.parkPvKw * (1 - pvCurtailRatio) * 100) / 100,
    };

    steps.push({
      hourIndex: h,
      hourOfDay: pre.hourOfDay,
      dayNumber: pre.dayNumber,
      label: horizon > 24 ? `D${pre.dayNumber} ${String(pre.hourOfDay).padStart(2, '0')}:00` : `${String(pre.hourOfDay).padStart(2, '0')}:00`,
      solarElevationDeg: pre.solarElevationDeg,
      solarAzimuthDeg: pre.solarAzimuthDeg,
      irradianceWm2: pre.irradianceWm2,
      forecastIrradianceWm2: pre.forecastIrradianceWm2,
      cellTempC: pre.cellTempC,
      pvPotentialKw: pre.pvKw,
      pvGenerationKw: Math.round((pvToLoadsKw + pvToBatteryKw + pvExportKw) * 100) / 100,
      pvForecastKw: pre.pvForecastKw,
      pvCurtailmentKw: Math.round(pvCurtailmentKw * 100) / 100,
      weatherCondition: pre.weather.condition,
      airTempC: pre.weather.temperatureC,
      relativeHumidityPct: pre.weather.relativeHumidityPct,
      windDirectionDeg: pre.weather.windDirectionDeg,
      cloudCoverPct: pre.weather.cloudCoverPct,
      rainfallMmPerHr: pre.weather.rainfallMmPerHr,
      visibilityKm: pre.weather.visibilityKm,
      streetLightingLoadKw: pre.streetLightingLoadKw,
      sunriseFormatted: pre.sunriseFormatted,
      sunsetFormatted: pre.sunsetFormatted,
      weatherProvenance: pre.weather.provenanceLabel,
      windSpeedMs: pre.windSpeedMs,
      windRotorRpm: pre.windRotorRpm,
      windPotentialKw: pre.windKw,
      windGenerationKw: Math.round((windToLoadsKw + windToBatteryKw + windExportKw) * 100) / 100,
      windForecastKw: pre.windForecastKw,
      windStatus: pre.windStatus,
      batteryPowerKw: batteryNetKw,
      batterySocPct: socPct,
      batteryBackupHours: Math.max(0, backupHours),
      gridConnected: pre.gridOnline,
      gridImportKw: Math.round((gridToLoadsKw + gridToBatteryKw) * 100) / 100,
      gridExportKw: Math.round(gridExportKw * 100) / 100,
      flowPvToLoadsKw: Math.round(pvToLoadsKw * 100) / 100,
      flowPvToBatteryKw: Math.round(pvToBatteryKw * 100) / 100,
      flowWindToLoadsKw: Math.round(windToLoadsKw * 100) / 100,
      flowWindToBatteryKw: Math.round(windToBatteryKw * 100) / 100,
      flowBatteryToLoadsKw: Math.round(batteryToLoadsKw * 100) / 100,
      flowGridToLoadsKw: Math.round((gridToLoadsKw + gridToBatteryKw) * 100) / 100,
      flowGridExportKw: Math.round(gridExportKw * 100) / 100,
      totalDemandKw: pre.totalDemandKw,
      forecastDemandKw: pre.forecastDemandKw,
      totalServedKw,
      totalUnservedKw,
      p1DemandKw: Math.round(p1DemandKw * 100) / 100,
      p1ServedKw: Math.round(p1ServedKw * 100) / 100,
      p2DemandKw: Math.round(p2DemandKw * 100) / 100,
      p2ServedKw: Math.round(p2ServedKw * 100) / 100,
      p3DemandKw: Math.round(p3DemandKw * 100) / 100,
      p3ServedKw: Math.round(p3ServedKw * 100) / 100,
      transformerLoadingPct,
      busVoltagesPu: {
        B0_GRID: Math.round(vB0 * 1000) / 1000,
        B1_CRITICAL: Math.round(vB1 * 1000) / 1000,
        B2_COMMUNITY: Math.round(vB2 * 1000) / 1000,
        B3_RESIDENTIAL: Math.round(vB3 * 1000) / 1000,
      },
      distributionLossesKw,
      networkStatus,
      allocations,
      distributedPv,
    });
  }

  const summary = summarizeSimulation(steps, params);

  return {
    engineLabel: 'Prototype Physics & Equity-Dispatch Model (TS Solver)',
    isPrototypeModel: true,
    scenarioId,
    strategy: params.strategy,
    simulationDate: baseDateIso,
    weatherCondition: params.weatherCondition ?? 'automatic',
    weatherOperatingMode: params.weatherOperatingMode ?? 'scenario',
    steps,
    summary,
  };
}

function summarizeSimulation(
  steps: HourlySimulationStep[],
  params: SimulationParams
): SimulationSummaryMetrics {
  const totalDemandKwh = steps.reduce((s, st) => s + st.totalDemandKw, 0);
  const solarGenerationKwh = steps.reduce((s, st) => s + st.pvGenerationKw, 0);
  const windGenerationKwh = steps.reduce((s, st) => s + st.windGenerationKw, 0);
  const gridImportKwh = steps.reduce((s, st) => s + st.gridImportKw, 0);
  const gridExportKwh = steps.reduce((s, st) => s + st.gridExportKw, 0);
  const batteryThroughputKwh = steps.reduce((s, st) => s + Math.abs(st.batteryPowerKw), 0) / 2;
  const totalServedKwh = steps.reduce((s, st) => s + st.totalServedKw, 0);
  const energyNotSuppliedKwh = steps.reduce((s, st) => s + st.totalUnservedKw, 0);
  const distributionLossesKwh = steps.reduce((s, st) => s + st.distributionLossesKw, 0);

  const p1Demand = steps.reduce((s, st) => s + st.p1DemandKw, 0);
  const p1Served = steps.reduce((s, st) => s + st.p1ServedKw, 0);
  const p2Demand = steps.reduce((s, st) => s + st.p2DemandKw, 0);
  const p2Served = steps.reduce((s, st) => s + st.p2ServedKw, 0);
  const p3Demand = steps.reduce((s, st) => s + st.p3DemandKw, 0);
  const p3Served = steps.reduce((s, st) => s + st.p3ServedKw, 0);

  let hhDemand = 0;
  let hhServed = 0;
  for (const st of steps) {
    for (const a of st.allocations) {
      if (a.sector === 'residential') {
        hhDemand += a.demandKw;
        hhServed += a.allocatedKw;
      }
    }
  }

  const criticalLoadServedPct = p1Demand > 0 ? Math.round((p1Served / p1Demand) * 1000) / 10 : 100;
  const essentialServiceAccessPct = p2Demand > 0 ? Math.round((p2Served / p2Demand) * 1000) / 10 : 100;
  const householdAccessPct = hhDemand > 0 ? Math.round((hhServed / hhDemand) * 1000) / 10 : 100;
  const p3Pct = p3Demand > 0 ? Math.round((p3Served / p3Demand) * 1000) / 10 : 100;
  const totalCommunityDemandServedPct = totalDemandKwh > 0 ? Math.round((totalServedKwh / totalDemandKwh) * 1000) / 10 : 100;

  const sectorTotals = new Map<BuildingSector, { d: number; s: number }>();
  for (const st of steps) {
    for (const a of st.allocations) {
      if (a.status === 'Flood Isolated') continue;
      const cur = sectorTotals.get(a.sector) ?? { d: 0, s: 0 };
      cur.d += a.demandKw;
      cur.s += a.allocatedKw;
      sectorTotals.set(a.sector, cur);
    }
  }
  const sectorRatios = Array.from(sectorTotals.values())
    .filter((v) => v.d > 0)
    .map((v) => clamp(v.s / v.d, 0, 1));
  const jainsFairnessIndex = Math.round(computeJainsFairnessIndex(sectorRatios) * 1000) / 1000;

  const renewableSharePct =
    totalServedKwh > 0
      ? Math.round((clamp(totalServedKwh - gridImportKwh, 0, totalServedKwh) / totalServedKwh) * 1000) / 10
      : 0;

  let maxDevPct = 0;
  for (const st of steps) {
    const devs = [
      Math.abs(1 - st.busVoltagesPu.B1_CRITICAL) * 100,
      Math.abs(1 - st.busVoltagesPu.B2_COMMUNITY) * 100,
      st.busVoltagesPu.B3_RESIDENTIAL > 0 ? Math.abs(1 - st.busVoltagesPu.B3_RESIDENTIAL) * 100 : 0,
    ];
    maxDevPct = Math.max(maxDevPct, ...devs);
  }

  const distributedRooftopCapacityKwp = Math.round(getTotalInstalledRooftopPvKwp(params) * 10) / 10;
  const distributedRooftopGenerationKwh = steps.reduce(
    (s, st) => s + (st.distributedPv?.totalGenerationKw ?? 0),
    0
  );
  const distributedRooftopLocalConsumedKwh = steps.reduce(
    (s, st) => s + (st.distributedPv?.totalLocalConsumedKw ?? 0),
    0
  );
  const distributedRooftopExportedKwh = steps.reduce(
    (s, st) => s + (st.distributedPv?.totalExportedKw ?? 0),
    0
  );

  // Economic Calculations (Annualized from simulated horizon)
  const pvCapex = params.pvCapacityKwp * 950 + distributedRooftopCapacityKwp * 1120;
  const windCapex = (params.windCapacityKw ?? 0) * 1850;
  const bessCapex = params.batteryCapacityKwh * 320;
  const bosCapex = 52000; // Transformers, SCADA/AI hub, switchgear, smart meters, feeders
  const capexUsd = Math.round(pvCapex + windCapex + bessCapex + bosCapex);

  const crf = (0.08 * Math.pow(1.08, 20)) / (Math.pow(1.08, 20) - 1);
  const annualReplacementReserve = ((bessCapex * 0.65) / Math.pow(1.08, 10)) * crf;
  const annualOpexUsd = Math.round(pvCapex * 0.015 + windCapex * 0.025 + bessCapex * 0.012 + 3400);
  const scaleToYear = 365 / (steps.length / 24);
  const annualGridCostUsd = gridImportKwh * scaleToYear * 0.065 - gridExportKwh * scaleToYear * 0.04;
  const annualizedCostUsd = Math.round(capexUsd * crf + annualReplacementReserve + annualOpexUsd + Math.max(0, annualGridCostUsd));
  const annualServedKwh = Math.max(1, totalServedKwh * scaleToYear);
  const lcoeUsdPerKwh = Math.round((annualizedCostUsd / annualServedKwh) * 1000) / 1000;

  const annualRenewSelfConsumedKwh = Math.max(0, solarGenerationKwh + windGenerationKwh - gridExportKwh) * scaleToYear;
  const gridTariffSavingsUsdPerYr = Math.round(annualRenewSelfConsumedKwh * 0.065);
  const netAnnualCashflow = gridTariffSavingsUsdPerYr - annualOpexUsd;
  const estimatedPaybackYears = netAnnualCashflow > 500 ? Math.round((capexUsd / netAnnualCashflow) * 10) / 10 : null;

  const islandedSteps = steps.filter((s) => !s.gridConnected);
  const autonomousHours = islandedSteps.filter((s) => s.p1ServedKw >= s.p1DemandKw * 0.95).length;
  const recoveryTimeHours = params.outageDurationHours > 0 ? (params.gridConnected ? 0 : 0.25) : 0;

  return {
    totalDemandKwh: Math.round(totalDemandKwh * 10) / 10,
    solarGenerationKwh: Math.round(solarGenerationKwh * 10) / 10,
    distributedRooftopCapacityKwp,
    distributedRooftopGenerationKwh: Math.round(distributedRooftopGenerationKwh * 10) / 10,
    distributedRooftopLocalConsumedKwh: Math.round(distributedRooftopLocalConsumedKwh * 10) / 10,
    distributedRooftopExportedKwh: Math.round(distributedRooftopExportedKwh * 10) / 10,
    windGenerationKwh: Math.round(windGenerationKwh * 10) / 10,
    gridImportKwh: Math.round(gridImportKwh * 10) / 10,
    gridExportKwh: Math.round(gridExportKwh * 10) / 10,
    batteryThroughputKwh: Math.round(batteryThroughputKwh * 10) / 10,
    renewableSharePct,
    energyNotSuppliedKwh: Math.round(energyNotSuppliedKwh * 10) / 10,
    criticalLoadServedPct,
    maxVoltageDeviationPct: Math.round(maxDevPct * 10) / 10,
    distributionLossesKwh: Math.round(distributionLossesKwh * 10) / 10,
    finalSocPct: steps.length > 0 ? steps[steps.length - 1].batterySocPct : params.initialSocPct,

    capexUsd,
    annualOpexUsd,
    annualizedCostUsd,
    lcoeUsdPerKwh,
    gridTariffSavingsUsdPerYr,
    estimatedPaybackYears,
    batteryReplacementAssumption: 'Year 10 replacement at 65% of initial pack cost (8% discount rate)',

    autonomousHours,
    criticalServiceAvailabilityPct: criticalLoadServedPct,
    totalCommunityDemandServedPct,
    recoveryTimeHours,

    householdAccessPct,
    essentialServiceAccessPct,
    jainsFairnessIndex,
    categoryShares: {
      priority1Pct: criticalLoadServedPct,
      priority2Pct: essentialServiceAccessPct,
      priority3Pct: p3Pct,
    },
  };
}

export function compareDispatchStrategies(
  baseParams: SimulationParams,
  scenarioId: ScenarioId
): StrategyComparisonRow[] {
  const strategies: { id: DispatchStrategy; label: string }[] = [
    { id: 'rule_based', label: '1. Basic Rule-Based EMS' },
    { id: 'optimization', label: '2. Equity-Constrained Optimization' },
    { id: 'ai_optimization', label: '3. AI Forecast + Optimization' },
  ];

  return strategies.map((s) => {
    const res = runMicrogridSimulation({ ...baseParams, strategy: s.id }, scenarioId);
    return {
      strategy: s.id,
      label: s.label,
      criticalServedPct: res.summary.criticalLoadServedPct,
      householdAccessPct: res.summary.householdAccessPct,
      totalServedPct: res.summary.totalCommunityDemandServedPct,
      energyNotSuppliedKwh: res.summary.energyNotSuppliedKwh,
      jainsFairnessIndex: res.summary.jainsFairnessIndex,
      lcoeUsdPerKwh: res.summary.lcoeUsdPerKwh,
      annualizedCostUsd: res.summary.annualizedCostUsd,
      renewableSharePct: res.summary.renewableSharePct,
    };
  });
}

export function getRecommendedOptimalSizing(params: SimulationParams): {
  optimalPvKwp: number;
  optimalBatteryKwh: number;
  projectedCriticalAvailabilityPct: number;
  projectedLcoeUsd: number;
  rationale: string;
} {
  const pvCandidates = [240, 320, 400, 480];
  const bessCandidates = [480, 640, 800, 960];

  let bestScore = -Infinity;
  let bestPv = params.pvCapacityKwp;
  let bestBess = params.batteryCapacityKwh;
  let bestCrit = 100;
  let bestLcoe = 0.14;

  for (const pv of pvCandidates) {
    for (const bess of bessCandidates) {
      const testRes = runMicrogridSimulation(
        {
          ...params,
          pvCapacityKwp: pv,
          batteryCapacityKwh: bess,
          gridConnected: false,
          outageStartHour: 0,
          outageDurationHours: 24,
          durationHours: 24,
          strategy: 'ai_optimization',
        },
        'C'
      );
      const crit = testRes.summary.criticalLoadServedPct;
      const fair = testRes.summary.jainsFairnessIndex * 100;
      const lcoe = testRes.summary.lcoeUsdPerKwh;
      const score = crit * 2.2 + fair * 0.8 + testRes.summary.totalCommunityDemandServedPct * 0.6 - lcoe * 160;
      if (score > bestScore) {
        bestScore = score;
        bestPv = pv;
        bestBess = bess;
        bestCrit = crit;
        bestLcoe = lcoe;
      }
    }
  }

  return {
    optimalPvKwp: bestPv,
    optimalBatteryKwh: bestBess,
    projectedCriticalAvailabilityPct: bestCrit,
    projectedLcoeUsd: bestLcoe,
    rationale: `Grid-sweep across 16 PV/BESS pairs (+ ${params.windCapacityKw} kW wind) under 24h islanded stress balances 100% Priority-1 resilience, household equity, and LCOE minimization (Prototype sweep).`,
  };
}

export function getScenarioComparisonBaseline(
  params: SimulationParams,
  activeScenarioId: ScenarioId
): {
  normal: SimulationResult;
  active: SimulationResult;
  scenarioMeta: (typeof SCENARIOS)[number];
} {
  const scenarioA = SCENARIOS.find((s) => s.id === 'A')!;
  const scenarioActive = SCENARIOS.find((s) => s.id === activeScenarioId) ?? scenarioA;

  const normalParams: SimulationParams = {
    ...params,
    ...scenarioA.patchParams,
    durationHours: params.durationHours === 72 && activeScenarioId === 'D' ? 24 : 24,
  };
  const normal = runMicrogridSimulation(normalParams, 'A');
  const active = runMicrogridSimulation(params, activeScenarioId);

  return { normal, active, scenarioMeta: scenarioActive };
}
