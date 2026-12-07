export type DataProvenance =
  | 'Measured data'
  | 'Published research data'
  | 'GIS-derived data'
  | 'Forecasted data'
  | 'Synthetic data'
  | 'User-defined assumptions';

export type SpatialLayerClass =
  | 'Actual geographic data'
  | 'Modelled infrastructure'
  | 'Assumed buildings and loads'
  | 'Proposed future infrastructure';

export type ScientificClassificationLabel =
  | 'Existing infrastructure — verified data'
  | 'Proposed infrastructure — research design'
  | 'Assumed infrastructure — illustrative model'
  | 'Simulated values — model output'
  | 'Measured values — actual measurements';

export type LoadPriority = 1 | 2 | 3;

export type BuildingSector =
  | 'health'
  | 'water'
  | 'shelter'
  | 'community'
  | 'school'
  | 'residential'
  | 'business';

export type EngineeringClassification =
  | 'Verified existing infrastructure'
  | 'Proposed new microgrid equipment'
  | 'Assumed electrical connections'
  | 'Synthetic or illustrative buildings';

export type InfrastructureType =
  | 'hv_transmission'
  | 'substation'
  | 'transformer'
  | 'pole_transformer'
  | 'solar_pv'
  | 'wind_turbine'
  | 'bess'
  | 'control_centre'
  | 'sensor'
  | 'building';

export type SensorKind =
  | 'weather_station'
  | 'transformer_monitor'
  | 'feeder_pq_monitor'
  | 'bess_bms_monitor'
  | 'smart_meter'
  | 'wind_anemometer';

export type DispatchStrategy = 'rule_based' | 'optimization' | 'ai_optimization';

export type WeatherProfile = 'clear_dry' | 'partly_cloudy' | 'kiremt_overcast';

export type WeatherCondition =
  | 'automatic'
  | 'clear_sky'
  | 'partly_cloudy'
  | 'overcast'
  | 'light_rain'
  | 'heavy_rain'
  | 'thunderstorm'
  | 'fog'
  | 'dusty'
  | 'hot_dry'
  | 'windy';

export type WeatherOperatingMode = 'live' | 'scenario';

export type WeatherPresetId =
  | 'clear_sunny'
  | 'partly_cloudy'
  | 'overcast'
  | 'rainy'
  | 'strong_wind'
  | 'thunderstorm'
  | 'fog_mist'
  | 'dusty_hazy'
  | 'hot_dry'
  | 'low_solar_shortfall';

export const SIMULATION_SPEED_OPTIONS = [0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600] as const;
export type SimulationSpeed = (typeof SIMULATION_SPEED_OPTIONS)[number];

export type WeatherProvenanceLabel =
  | 'Live observed/analysis weather'
  | 'Forecast weather'
  | 'Synthetic scenario weather';

export interface SolarGeometry {
  dateIso: string;
  timeSecondsOfDay: number;
  formattedTime: string;
  timezone: 'Africa/Addis_Ababa';
  sunriseSeconds: number;
  solarNoonSeconds: number;
  sunsetSeconds: number;
  sunriseFormatted: string;
  solarNoonFormatted: string;
  sunsetFormatted: string;
  elevationDeg: number;
  azimuthDeg: number;
  sunVector: [number, number, number];
  moonVector: [number, number, number];
  daylightFactor: number;
  twilightFactor: number;
  streetlightDimFactor: number;
  isNight: boolean;
  phaseLabel: string;
}

export interface InstantWeatherState {
  condition: Exclude<WeatherCondition, 'automatic'>;
  selectedCondition: WeatherCondition;
  conditionLabel: string;
  mode: WeatherOperatingMode;
  presetId?: WeatherPresetId;
  temperatureC: number;
  relativeHumidityPct: number;
  windSpeedMs: number;
  windDirectionDeg: number;
  windDirectionCardinal: string;
  solarIrradianceWm2: number;
  clearSkyIrradianceWm2: number;
  cloudCoverPct: number;
  rainfallMmPerHr: number;
  visibilityKm: number;
  dustAod: number;
  floodRiskLevel: 'None' | 'Watch' | 'Warning' | 'Severe';
  weatherAlert?: string;
  provenanceLabel: WeatherProvenanceLabel;
  sourceAttribution: string;
  observedTimestamp?: string;
  isFallback?: boolean;
}

export interface LiveWeatherHourlyPoint {
  timeIso: string;
  hourOfDay: number;
  dayOffset: number;
  temperatureC: number;
  relativeHumidityPct: number;
  windSpeedMs: number;
  windDirectionDeg: number;
  cloudCoverPct: number;
  rainfallMmPerHr: number;
  shortwaveRadiationWm2: number;
  visibilityKm: number;
  weatherCode: number;
  condition: Exclude<WeatherCondition, 'automatic'>;
}

export interface LiveWeatherPayload {
  available: boolean;
  source: string;
  locationName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  fetchedAt: string;
  observedAt: string | null;
  provenanceLabel: WeatherProvenanceLabel;
  current: {
    temperatureC: number;
    relativeHumidityPct: number;
    windSpeedMs: number;
    windDirectionDeg: number;
    cloudCoverPct: number;
    rainfallMmPerHr: number;
    shortwaveRadiationWm2: number;
    visibilityKm: number;
    weatherCode: number;
    condition: Exclude<WeatherCondition, 'automatic'>;
  } | null;
  hourly: LiveWeatherHourlyPoint[];
  error?: string;
}

export type ScenarioId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';

export interface MicrogridAsset {
  id: string;
  name: string;
  type: InfrastructureType;
  sector?: BuildingSector;
  priority?: LoadPriority;
  layerClass: SpatialLayerClass;
  scientificLabel: ScientificClassificationLabel;
  provenance: DataProvenance;
  busId: 'B1_CRITICAL' | 'B2_COMMUNITY' | 'B3_RESIDENTIAL' | 'B0_GRID';
  position: [number, number, number];
  footprint: [number, number, number]; // width, height, depth in meters
  rotationY?: number;
  basePeakLoadKw: number;
  floodExposed: boolean;
  description: string;
  sourceNote: string;
  engineeringClass?: EngineeringClassification;
  ratedKva?: number;
  primaryVoltageKv?: number;
  secondaryVoltageKv?: number;
  isRepresentativeRating?: boolean;
  circuitConfig?: string;
  phaseCount?: number;
  conductorType?: string;
  lineLengthM?: number;
  upstreamIds?: string[];
  downstreamIds?: string[];
  commsConnected?: boolean;
  // Wind turbine spec
  windRatedKw?: number;
  hubHeightM?: number;
  rotorDiameterM?: number;
  // Sensor spec
  sensorKind?: SensorKind;
  measuredVariable?: string;
  sensorUnit?: string;
  connectedAssetId?: string;
}

export interface SimulationParams {
  // Solar parameters
  pvCapacityKwp: number;
  irradianceScale: number; // multiplier 0.2 - 1.3 (1.0 = Adama clear sky ~960 W/m2 peak)
  panelEfficiencyPct: number; // e.g. 20.5%
  cloudCoverPct: number; // 0 - 100%
  ambientTempC: number; // e.g. 25°C daytime baseline

  // Wind turbine parameters (Proposed research design)
  windCapacityKw: number; // e.g. 60 kW community-scale wind turbine
  windSpeedScale: number; // multiplier 0.3 - 1.6 (1.0 = Adama Rift Valley diurnal breeze)
  windCutInMs: number; // 3.0 m/s
  windRatedMs: number; // 11.5 m/s
  windCutOutMs: number; // 22.0 m/s

  // Battery parameters
  batteryCapacityKwh: number;
  batteryMaxChargeKw: number;
  batteryMaxDischargeKw: number;
  initialSocPct: number;
  minSocPct: number;
  roundTripEfficiencyPct: number;
  batteryHealthPct: number; // 100% nominal, reduced in Scenario F

  // Community demand scaling (kW peak per sector)
  householdPeakKw: number;
  healthCentrePeakKw: number;
  schoolPeakKw: number;
  waterPumpingPeakKw: number;
  communityCentrePeakKw: number;
  businessPeakKw: number;
  emergencyShelterPeakKw: number;

  // Grid conditions
  gridConnected: boolean;
  gridImportLimitKw: number;
  gridExportPermitted: boolean;
  gridAvailabilityPct: number;
  gridRestorationHour: number; // hour at which grid reconnects if outage scheduled

  // Simulation horizon & mode
  durationHours: 24 | 72;
  weatherProfile: WeatherProfile;
  strategy: DispatchStrategy;
  minHouseholdEquityFloorPct: number; // minimum household share protected during outages when feasible
  floodSeverityActive: boolean;
  emergencySurgeActive: boolean;
  outageStartHour: number;
  outageDurationHours: number;
  distributionTopology?: 'radial' | 'ring';

  // 24-Hour Time & Dynamic Weather Extensions
  simulationDate?: string; // YYYY-MM-DD (Africa/Addis_Ababa)
  weatherCondition?: WeatherCondition;
  weatherOperatingMode?: WeatherOperatingMode;
  weatherPresetId?: WeatherPresetId;
  windDirectionDeg?: number; // 0 = N, 90 = E, 180 = S, 270 = W
  rainfallMmPerHr?: number;
  relativeHumidityPct?: number;
  visibilityKm?: number;
  streetLightingPeakKw?: number;

  // Distributed Community Rooftop PV Extensions
  rooftopPvEnabled?: boolean;
  rooftopPvCapacitiesKwp?: Record<string, number>;
}

export type RooftopPvCategory =
  | 'residential'
  | 'apartment'
  | 'daycare'
  | 'school'
  | 'university'
  | 'commercial'
  | 'stadium'
  | 'health'
  | 'civic';

export type RooftopPvInverterStatus =
  | 'Generating (Grid-Tied)'
  | 'Islanded (Microgrid Sync)'
  | 'Anti-Islanding Isolated'
  | 'Flood Isolated'
  | 'Standby (Night)'
  | 'Zero Output (Curtailment)';

export type RooftopPvMountType = 'pitched_flush' | 'flat_rack' | 'canopy_array';

export type RooftopPvConnectionScope = 'microgrid_direct' | 'community_solar_feeder';

export interface RooftopPvSiteSpec {
  id: string;
  buildingId: string;
  buildingName: string;
  buildingTypeLabel: string;
  category: RooftopPvCategory;
  defaultCapacityKwp: number;
  inverterRatedKw: number;
  tiltDeg: number;
  azimuthDeg: number;
  mountType: RooftopPvMountType;
  connectionScope: RooftopPvConnectionScope;
  busId: 'B1_CRITICAL' | 'B2_COMMUNITY' | 'B3_RESIDENTIAL';
  feederId: string;
  smartMeterId: string;
  breakerId: string;
  estimatedBuildingPeakKw: number;
  islandCapable: boolean;
  floodExposed: boolean;
  /** World-space position of the building center / collector tap point for export particle routing */
  collectorTargetWorld: [number, number, number];
  /** World-space roof center for power-flow origin */
  roofOriginWorld: [number, number, number];
  description: string;
}

export interface RooftopPvSiteTelemetry {
  siteId: string;
  buildingId: string;
  buildingName: string;
  buildingTypeLabel: string;
  category: RooftopPvCategory;
  connectionScope: RooftopPvConnectionScope;
  busId: 'B1_CRITICAL' | 'B2_COMMUNITY' | 'B3_RESIDENTIAL';
  feederId: string;
  smartMeterId: string;
  breakerId: string;
  installedCapacityKwp: number;
  potentialKw: number;
  generationKw: number;
  curtailedKw: number;
  localDemandKw: number;
  localConsumedKw: number;
  exportedKw: number;
  inverterStatus: RooftopPvInverterStatus;
  breakerClosed: boolean;
  smartMeterActive: boolean;
}

export interface DistributedPvCategoryBreakdown {
  category: RooftopPvCategory;
  label: string;
  siteCount: number;
  capacityKwp: number;
  generationKw: number;
  localConsumedKw: number;
  exportedKw: number;
}

export interface DistributedPvStepSummary {
  enabled: boolean;
  centralizedParkKw: number;
  totalCapacityKwp: number;
  totalPotentialKw: number;
  totalGenerationKw: number;
  totalCurtailmentKw: number;
  totalLocalConsumedKw: number;
  totalExportedKw: number;
  participatingDemandKw: number;
  activeSiteCount: number;
  totalSiteCount: number;
  sites: RooftopPvSiteTelemetry[];
  byCategory: DistributedPvCategoryBreakdown[];
}

export interface AssetHourAllocation {
  assetId: string;
  assetName: string;
  sector: BuildingSector;
  priority: LoadPriority;
  busId: string;
  demandKw: number;
  allocatedKw: number;
  unservedKw: number;
  servedPct: number;
  status: 'Supplied' | 'Curtailed' | 'Disconnected' | 'Flood Isolated';
  reason: string;
}

export interface HourlySimulationStep {
  hourIndex: number; // 0 .. durationHours-1
  hourOfDay: number; // 0 .. 23
  dayNumber: number; // 1 .. 3
  label: string;

  // Weather & Solar
  solarElevationDeg: number;
  solarAzimuthDeg?: number;
  irradianceWm2: number;
  forecastIrradianceWm2: number;
  cellTempC: number;
  pvPotentialKw: number;
  pvGenerationKw: number;
  pvForecastKw: number;
  pvCurtailmentKw: number;

  // Dynamic Environmental Conditions (24-Hour Upgrade)
  weatherCondition?: Exclude<WeatherCondition, 'automatic'>;
  airTempC?: number;
  relativeHumidityPct?: number;
  windDirectionDeg?: number;
  cloudCoverPct?: number;
  rainfallMmPerHr?: number;
  visibilityKm?: number;
  streetLightingLoadKw?: number;
  sunriseFormatted?: string;
  sunsetFormatted?: string;
  weatherProvenance?: WeatherProvenanceLabel;

  // Wind (Proposed infrastructure — simulated model output)
  windSpeedMs: number;
  windRotorRpm: number;
  windPotentialKw: number;
  windGenerationKw: number;
  windForecastKw: number;
  windStatus: 'Generating' | 'Below Cut-In' | 'Cut-Out Brake' | 'Offline';

  // Battery
  batteryPowerKw: number; // + charging, - discharging
  batterySocPct: number;
  batteryBackupHours: number;

  // Grid
  gridConnected: boolean;
  gridImportKw: number;
  gridExportKw: number;

  // Flows (kW) for 3D particle visualization
  flowPvToLoadsKw: number;
  flowPvToBatteryKw: number;
  flowWindToLoadsKw: number;
  flowWindToBatteryKw: number;
  flowBatteryToLoadsKw: number;
  flowGridToLoadsKw: number;
  flowGridExportKw: number;

  // Demand & Allocation
  totalDemandKw: number;
  forecastDemandKw: number;
  totalServedKw: number;
  totalUnservedKw: number;
  p1DemandKw: number;
  p1ServedKw: number;
  p2DemandKw: number;
  p2ServedKw: number;
  p3DemandKw: number;
  p3ServedKw: number;

  // Electrical Network
  transformerLoadingPct: number;
  busVoltagesPu: {
    B0_GRID: number;
    B1_CRITICAL: number;
    B2_COMMUNITY: number;
    B3_RESIDENTIAL: number;
  };
  distributionLossesKw: number;
  networkStatus: 'Nominal' | 'High Load' | 'Undervoltage' | 'Islanded' | 'Flood Isolation';

  // Per-asset breakdown
  allocations: AssetHourAllocation[];

  // Distributed Community Rooftop PV breakdown
  distributedPv?: DistributedPvStepSummary;
}

export interface SimulationSummaryMetrics {
  // Technical
  totalDemandKwh: number;
  solarGenerationKwh: number;
  windGenerationKwh: number;
  gridImportKwh: number;
  gridExportKwh: number;
  batteryThroughputKwh: number;
  renewableSharePct: number;
  energyNotSuppliedKwh: number;
  criticalLoadServedPct: number;
  maxVoltageDeviationPct: number;
  distributionLossesKwh: number;
  finalSocPct: number;

  // Economic (Prototype assumptions clearly flagged)
  capexUsd: number;
  annualOpexUsd: number;
  annualizedCostUsd: number;
  lcoeUsdPerKwh: number;
  gridTariffSavingsUsdPerYr: number;
  estimatedPaybackYears: number | null;
  batteryReplacementAssumption: string;

  // Resilience
  autonomousHours: number;
  criticalServiceAvailabilityPct: number;
  totalCommunityDemandServedPct: number;
  recoveryTimeHours: number;

  // Equity
  householdAccessPct: number;
  essentialServiceAccessPct: number;
  jainsFairnessIndex: number; // 0 to 1
  categoryShares: {
    priority1Pct: number;
    priority2Pct: number;
    priority3Pct: number;
  };
  distributedRooftopCapacityKwp?: number;
  distributedRooftopGenerationKwh?: number;
  distributedRooftopLocalConsumedKwh?: number;
  distributedRooftopExportedKwh?: number;
}

export interface PythonBackendLibraries {
  pypsa: boolean;
  pandapower: boolean;
  pyomo: boolean;
  highspy?: boolean;
  sklearn: boolean;
}

export interface PythonBackendStatus {
  connected: boolean;
  backendUrl: string;
  defaultDevUrl: string;
  pythonFastApiConfigured: boolean;
  activeEngine: string;
  libraries: PythonBackendLibraries | null;
  message: string;
}

export interface PandapowerCheckResponse {
  engine: string;
  results: {
    solver: string;
    pandapower_active: boolean;
    v_b0_pu?: number;
    v_b1_pu: number;
    v_b2_pu: number;
    v_b3_pu: number;
    losses_kw: number;
  };
}

export interface SimulationResult {
  engineLabel: string;
  isPrototypeModel: boolean;
  pythonBackendConnected?: boolean;
  scenarioId: ScenarioId;
  strategy: DispatchStrategy;
  simulationDate?: string;
  weatherCondition?: WeatherCondition;
  weatherOperatingMode?: WeatherOperatingMode;
  simulationSpeed?: number;
  steps: HourlySimulationStep[];
  summary: SimulationSummaryMetrics;
}

export interface ScenarioDefinition {
  id: ScenarioId;
  code: string;
  name: string;
  shortTitle: string;
  summary: string;
  hazardAssumption: string;
  provenance: DataProvenance;
  patchParams: Partial<SimulationParams>;
}

export interface StrategyComparisonRow {
  strategy: DispatchStrategy;
  label: string;
  criticalServedPct: number;
  householdAccessPct: number;
  totalServedPct: number;
  energyNotSuppliedKwh: number;
  jainsFairnessIndex: number;
  lcoeUsdPerKwh: number;
  annualizedCostUsd: number;
  renewableSharePct: number;
}

export type TaskStatus = 'Not started' | 'In progress' | 'Completed' | 'Needs validation';

export interface ResearchTask {
  id: string;
  memberId: 'member_1' | 'member_2' | 'member_3';
  title: string;
  category: string;
  status: TaskStatus;
  notes: string;
  datasetLink: string;
  resultSummary: string;
  updatedAt: string;
}

export interface ResearchMember {
  id: 'member_1' | 'member_2' | 'member_3';
  name: string;
  role: string;
  focus: string;
}

export interface AssumptionEntry {
  id: string;
  parameter: string;
  value: string;
  unit: string;
  provenance: DataProvenance;
  basis: string;
  limitation: string;
}

export interface DataSourceEntry {
  id: string;
  dataset: string;
  domain: string;
  provenance: DataProvenance;
  citationOrOrigin: string;
  spatialOrTemporalResolution: string;
  validationStatus: string;
}

export interface ImportedGeoFeature {
  id: string;
  name: string;
  featureType: 'building' | 'road' | 'boundary' | 'infrastructure';
  layerClass: SpatialLayerClass;
  polygonCoords: [number, number][]; // local X, Z meters
  heightM: number;
  properties: Record<string, string | number | boolean>;
}

export type AppView =
  | 'twin_3d'
  | 'rooftop_solar'
  | 'gis_map'
  | 'network'
  | 'scenarios'
  | 'ai_optimization'
  | 'analytics'
  | 'team_progress'
  | 'scientific_register';
