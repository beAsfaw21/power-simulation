import { ScenarioId, SimulationParams } from '../types/microgrid';

export type ExperienceMode = 'guided' | 'overview';

export type EpistemicTag =
  | 'Simulated Model'
  | 'Proposed Design'
  | 'Proposed Strategy Demo'
  | 'Illustrative Scenario';

export interface ExperienceStep {
  id: string;
  stepNumber: number;
  title: string;
  shortLabel: string;
  epistemicTag: EpistemicTag;
  durationSec: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  selectedAssetId: string;
  highlightedAssetIds: string[];
  showFlows: boolean;
  showLabels: boolean;
  showCommsNetwork: boolean;
  showMicrogridBoundary: boolean;
  scenarioId: ScenarioId;
  simParamsPatch: Partial<SimulationParams>;
  simStartSeconds: number;
  simEndSeconds: number;
  plainSummary: string;
  technicalContext: string;
  narrationText: string;
  priorityFocus?: 'all' | 'p1' | 'p2' | 'p3';
  transparencyNote: string;
}

/**
 * 8-Step Guided Educational Simulation ("Watch How the Microgrid Works")
 * Drives the real 3D scene and TypeScript simulation engine across a coherent story arc.
 */
export const GUIDED_SIMULATION_STEPS: ExperienceStep[] = [
  {
    id: 'step-1-infrastructure',
    stepNumber: 1,
    title: 'Community and Energy Infrastructure',
    shortLabel: 'Community & Grid',
    epistemicTag: 'Proposed Design',
    durationSec: 16,
    cameraPos: [-96, 76, 174],
    cameraTarget: [-12, 6, -6],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: [
      'substation_eeu',
      'pcc_microgrid',
      'solar_pv_park',
      'bess_container',
      'control_centre',
      'bldg_health_centre',
      'bldg_water_pump',
      'bldg_school',
    ],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: true,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      cloudCoverPct: 12,
      floodSeverityActive: false,
      emergencySurgeActive: false,
      strategy: 'ai_optimization',
      pvCapacityKwp: 360,
      batteryCapacityKwh: 720,
      initialSocPct: 68,
      gridImportLimitKw: 250,
    },
    simStartSeconds: 10 * 3600 + 30 * 60,
    simEndSeconds: 11 * 3600,
    plainSummary:
      'Meet the Adama community neighborhood. On the west sits the conventional city substation and transmission line. Inside the glowing cyan Zone E boundary is the proposed community microgrid—linking solar panels, battery storage, a central controller, clinics, water pumps, schools, and homes.',
    technicalContext:
      'Conventional EEU 15/11 kV feeder couples via the Point of Common Coupling (PCC) to the Zone E 11/0.4 kV radial/ring distribution network.',
    narrationText:
      'Welcome to the ResilientGrid-AI demonstration in Adama. On the left, the conventional utility substation brings power from the regional grid. Inside the highlighted Zone E boundary is the proposed community microgrid, connecting solar generation, battery storage, and neighborhood buildings so critical services can stay powered together.',
    transparencyNote:
      'Illustrative neighborhood model: building positions, Zone E boundary, and network capacities are synthetic research assumptions rather than verified utility blueprints.',
  },
  {
    id: 'step-2-solar',
    stepNumber: 2,
    title: 'Solar Energy Generation',
    shortLabel: 'Solar Generation',
    epistemicTag: 'Simulated Model',
    durationSec: 17,
    cameraPos: [-64, 34, 128],
    cameraTarget: [-14, 5, 42],
    selectedAssetId: 'solar_pv_park',
    highlightedAssetIds: ['solar_pv_park', 'bldg_health_centre', 'bldg_community_centre', 'bldg_school'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      cloudCoverPct: 8,
      ambientTempC: 25,
      pvCapacityKwp: 400,
      rooftopPvEnabled: true,
      floodSeverityActive: false,
      emergencySurgeActive: false,
      initialSocPct: 60,
    },
    simStartSeconds: 11 * 3600 + 45 * 60,
    simEndSeconds: 13 * 3600 + 15 * 60,
    plainSummary:
      'Midday sunlight strikes the ground solar array and participating building rooftops. Photovoltaic panels convert solar irradiance into clean electricity, flowing across the microgrid toward nearby buildings. Cloud cover, sun angle, and panel temperature dynamically change output.',
    technicalContext:
      'Simulated solar geometry for Adama (8.54°N) models irradiance (W/m²), temperature derating, and DC-to-AC inverter conversion across central and rooftop PV.',
    narrationText:
      'As the sun climbs near midday, sunlight reaches both the community solar park and participating building rooftops. Yellow energy pulses show solar electricity flowing directly into neighborhood loads. Cloud cover, time of day, and ambient heat immediately adjust how much solar power is generated.',
    transparencyNote:
      'Simulated output: solar production is calculated from analytical clear-sky astronomy and synthetic weather curves, not live field inverter meters.',
  },
  {
    id: 'step-3-battery',
    stepNumber: 3,
    title: 'Battery Energy Storage',
    shortLabel: 'Battery Storage',
    epistemicTag: 'Simulated Model',
    durationSec: 16,
    cameraPos: [-68, 22, 56],
    cameraTarget: [-44, 4, 24],
    selectedAssetId: 'bess_container',
    highlightedAssetIds: ['bess_container', 'solar_pv_park', 'control_centre'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      cloudCoverPct: 5,
      pvCapacityKwp: 460,
      batteryCapacityKwh: 960,
      batteryMaxChargeKw: 220,
      initialSocPct: 24,
      minSocPct: 15,
      floodSeverityActive: false,
      emergencySurgeActive: false,
    },
    simStartSeconds: 8 * 3600,
    simEndSeconds: 9 * 3600 + 50 * 60,
    plainSummary:
      'When solar panels produce more electricity than the neighborhood needs at midday, surplus renewable energy charges the Battery Energy Storage System (BESS). Watch the State of Charge climb—banking daytime sunshine so the community has reliable power after sunset.',
    technicalContext:
      'Proposed 720 kWh LiFePO4 BESS absorbs excess PV generation subject to inverter charge limits and round-trip efficiency losses.',
    narrationText:
      'During sunny midday hours, the microgrid often generates more electricity than the neighborhood uses right away. Instead of wasting that clean energy, surplus solar charges the central lithium-iron-phosphate battery container. Watch the battery state of charge rise, storing energy for evening peaks and unexpected outages.',
    transparencyNote:
      'Simulated storage behavior: battery sizing and round-trip efficiency use representative literature assumptions for a proposed container system.',
  },
  {
    id: 'step-4-grid-shortage',
    stepNumber: 4,
    title: 'Conventional Grid Shortage',
    shortLabel: 'Grid Shortage',
    epistemicTag: 'Illustrative Scenario',
    durationSec: 17,
    cameraPos: [-110, 32, 92],
    cameraTarget: [-78, 5, 36],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: ['substation_eeu', 'pcc_microgrid', 'tx_main_11_04', 'bess_container'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      gridImportLimitKw: 55,
      weatherProfile: 'partly_cloudy',
      weatherCondition: 'partly_cloudy',
      cloudCoverPct: 45,
      pvCapacityKwp: 360,
      initialSocPct: 74,
      floodSeverityActive: false,
      emergencySurgeActive: false,
    },
    simStartSeconds: 18 * 3600 + 15 * 60,
    simEndSeconds: 19 * 3600 + 15 * 60,
    plainSummary:
      'In late afternoon, demand rises while clouds reduce solar output and the conventional utility feeder restricts supply. While still grid-connected, the microgrid blends limited grid imports with local battery power—showing the bridge between grid-connected support and full islanding.',
    technicalContext:
      'Utility import cap tightened to 55 kW at the PCC; local BESS and wind generation offset the deficit to keep bus voltages within limits.',
    narrationText:
      'As evening approaches and clouds roll in, the conventional utility feeder experiences a supply constraint, limiting grid imports to just fifty-five kilowatts. Because the microgrid is still grid-connected, it supplements the weak utility supply using stored battery power—demonstrating the difference between grid-assisted support and full islanded operation.',
    transparencyNote:
      'Illustrative stress case: utility feeder curtailment limit is user-configured to demonstrate supply constraints.',
  },
  {
    id: 'step-5-outage',
    stepNumber: 5,
    title: 'Complete Grid Outage & Islanding',
    shortLabel: 'Grid Outage',
    epistemicTag: 'Proposed Design',
    durationSec: 17,
    cameraPos: [-100, 26, 84],
    cameraTarget: [-72, 5, 28],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: ['substation_eeu', 'hv_corridor_132', 'pcc_microgrid', 'control_centre', 'bess_container'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: true,
    showMicrogridBoundary: true,
    scenarioId: 'B',
    simParamsPatch: {
      gridConnected: false,
      outageStartHour: 17,
      outageDurationHours: 6,
      weatherProfile: 'clear_dry',
      weatherCondition: 'partly_cloudy',
      cloudCoverPct: 25,
      initialSocPct: 72,
      floodSeverityActive: false,
      emergencySurgeActive: false,
    },
    simStartSeconds: 18 * 3600 + 20 * 60,
    simEndSeconds: 19 * 3600,
    plainSummary:
      'Now the main regional grid fails completely. Notice the western substation and city grid go dark while the Point of Common Coupling (PCC) trips open. In the proposed microgrid design, protective isolation and grid-forming inverter controls let Zone E transition smoothly into islanded operation.',
    technicalContext:
      'PCC isolation breaker opens to prevent back-feeding into the de-energized utility line (anti-islanding protection), while BESS grid-forming inverters maintain 11/0.4 kV voltage & frequency.',
    narrationText:
      'A complete outage now strikes the conventional utility grid. The regional substation goes offline, and the conventional city blocks lose power. Inside the simulated microgrid, the Point of Common Coupling disconnects to safely isolate the community. Under the proposed architecture, protection relays and grid-forming battery inverters stabilize local voltage so essential buildings keep running.',
    transparencyNote:
      'Proposed protection & control concept: fast transient switching, harmonic stability, and hardware relay coordination are not modeled in this hourly energy-balance prototype.',
  },
  {
    id: 'step-6-prioritization',
    stepNumber: 6,
    title: 'Intelligent Energy Prioritization',
    shortLabel: 'Smart Priority',
    epistemicTag: 'Proposed Strategy Demo',
    durationSec: 20,
    cameraPos: [44, 58, 92],
    cameraTarget: [34, 4, 8],
    selectedAssetId: 'control_centre',
    highlightedAssetIds: [
      'control_centre',
      'bldg_health_centre',
      'bldg_water_pump',
      'bldg_school',
      'bldg_emergency_shelter',
      'bldg_community_centre',
      'bldg_marketplace',
      'bldg_res_north',
    ],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: true,
    showMicrogridBoundary: false,
    scenarioId: 'F',
    simParamsPatch: {
      gridConnected: false,
      outageStartHour: 16,
      outageDurationHours: 10,
      strategy: 'ai_optimization',
      emergencySurgeActive: true,
      floodSeverityActive: false,
      initialSocPct: 38,
      minSocPct: 15,
      batteryCapacityKwh: 520,
      minHouseholdEquityFloorPct: 30,
      weatherProfile: 'kiremt_overcast',
      weatherCondition: 'overcast',
    },
    simStartSeconds: 19 * 3600 + 15 * 60,
    simEndSeconds: 20 * 3600 + 15 * 60,
    priorityFocus: 'all',
    plainSummary:
      'When stored energy is tight during an emergency outage, the proposed Energy Management System allocates scarce power by community impact: (1) Critical services (healthcare, water pumping, emergency comms), (2) Important services (schools, food/relief storage, shelters), and (3) General consumers (households & businesses), while preserving a household lifeline floor.',
    technicalContext:
      'Demonstration of the proposed equity-constrained priority allocation logic (local TypeScript heuristic unless Python MILP solver is connected).',
    narrationText:
      'During a high-demand emergency outage with limited reserves, not every load can run at full capacity. Here we demonstrate our proposed energy management strategy. Priority one critical services—the health centre, clean water pumping, and emergency communications—receive power first. Priority two important services such as schools, shelter, and cold food storage come next, followed by general households and commercial loads with a protected minimum equity floor.',
    transparencyNote:
      'Proposed strategy demonstration: unless the external Python Pyomo optimization backend is connected, allocations shown here come from the prototype browser heuristic.',
  },
  {
    id: 'step-7-discharge',
    stepNumber: 7,
    title: 'Battery Discharge & Energy Conservation',
    shortLabel: 'Reserve & Limits',
    epistemicTag: 'Simulated Model',
    durationSec: 17,
    cameraPos: [-64, 24, 58],
    cameraTarget: [-26, 4, 12],
    selectedAssetId: 'bess_container',
    highlightedAssetIds: ['bess_container', 'bldg_health_centre', 'bldg_water_pump', 'control_centre'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'C',
    simParamsPatch: {
      gridConnected: false,
      outageStartHour: 18,
      outageDurationHours: 12,
      strategy: 'ai_optimization',
      initialSocPct: 26,
      minSocPct: 15,
      batteryCapacityKwh: 480,
      windCapacityKw: 20,
      emergencySurgeActive: false,
      floodSeverityActive: false,
    },
    simStartSeconds: 21 * 3600 + 15 * 60,
    simEndSeconds: 23 * 3600 + 30 * 60,
    plainSummary:
      'Through the night without sun, the battery discharges steadily to sustain essential loads. Demand management and reserve protection preserve energy down to the minimum safe floor (15% SoC). If an outage lasts beyond stored reserves, non-critical loads must curtail so life-critical healthcare stays protected as long as possible.',
    technicalContext:
      'Deep-night BESS discharge reaches minimum permitted SoC reserve; smart load conservation extends critical autonomy hours before exhaustion.',
    narrationText:
      'Late at night with zero solar input, the battery carries the community alone. As stored energy drains toward its fifteen-percent safety reserve, intelligent conservation trims discretionary demand to stretch remaining battery life. This also illustrates a physical reality: if an outage continues after reserves run low, even a microgrid reaches its capacity limit until sunlight or the utility grid returns.',
    transparencyNote:
      'Simulated reserve dynamics: demonstrates physical storage limits honestly—renewables and batteries cannot supply unlimited load indefinitely without recharge.',
  },
  {
    id: 'step-8-restoration',
    stepNumber: 8,
    title: 'Grid Restoration & Safe Reconnection',
    shortLabel: 'Grid Restoration',
    epistemicTag: 'Proposed Design',
    durationSec: 16,
    cameraPos: [-102, 42, 122],
    cameraTarget: [-46, 5, 22],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: ['hv_corridor_132', 'substation_eeu', 'pcc_microgrid', 'bess_container', 'solar_pv_park'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: true,
    scenarioId: 'I',
    simParamsPatch: {
      gridConnected: true,
      outageStartHour: 0,
      outageDurationHours: 7,
      strategy: 'ai_optimization',
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      cloudCoverPct: 10,
      initialSocPct: 36,
      minSocPct: 15,
      floodSeverityActive: false,
      emergencySurgeActive: false,
    },
    simStartSeconds: 6 * 3600 + 45 * 60,
    simEndSeconds: 8 * 3600 + 15 * 60,
    plainSummary:
      'Morning arrives and utility grid power returns. Before reconnecting, the controller verifies stable grid voltage, frequency, and phase alignment at the PCC—then smoothly closes the breaker, restores full community service, and recharges depleted batteries.',
    technicalContext:
      'Simulated recovery sequence across outage end (07:00 EAT): PCC synchro-check closes intertie, grid + morning PV restore 100% of loads and replenish BESS SoC.',
    narrationText:
      'When utility power returns in the morning, the microgrid does not snap back blindly. First, controllers verify that utility voltage, frequency, and phase match safely at the Point of Common Coupling. Once synchronized, the intertie closes, full community power is restored across every home and business, and morning solar begins recharging the battery for the next day.',
    transparencyNote:
      'Proposed recovery sequence: demonstrates the target synchronization workflow; exact utility protection settings remain under engineering study.',
  },
];

/**
 * 8-Shot In-App Cinematic Project Overview (~2m 15s at 1x speed)
 * Uses the exact same live 3D digital twin canvas with choreographed camera sweeps & subtitles.
 */
export const CINEMATIC_OVERVIEW_STEPS: ExperienceStep[] = [
  {
    id: 'film-1-challenge',
    stepNumber: 1,
    title: 'The Energy Reliability Challenge',
    shortLabel: 'Challenge',
    epistemicTag: 'Illustrative Scenario',
    durationSec: 16,
    cameraPos: [-122, 48, 138],
    cameraTarget: [-82, 6, 36],
    selectedAssetId: 'substation_eeu',
    highlightedAssetIds: ['hv_corridor_132', 'substation_eeu'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'B',
    simParamsPatch: {
      gridConnected: false,
      outageStartHour: 17,
      outageDurationHours: 8,
      weatherProfile: 'partly_cloudy',
      weatherCondition: 'partly_cloudy',
      initialSocPct: 68,
    },
    simStartSeconds: 18 * 3600 + 15 * 60,
    simEndSeconds: 18 * 3600 + 35 * 60,
    plainSummary:
      'Across rapidly growing cities, grid outages and extreme weather disrupt clinics, water stations, schools, and local livelihoods.',
    technicalContext: 'Demonstrating vulnerability of single-feeder conventional distribution during utility faults.',
    narrationText:
      'When urban neighborhoods rely solely on a central utility feeder, a single regional fault or severe storm can leave clinics, water pumps, schools, and homes in the dark for hours.',
    transparencyNote: 'Research prototype visualizing illustrative outage impacts in a modeled Adama neighborhood.',
  },
  {
    id: 'film-2-microgrid',
    stepNumber: 2,
    title: 'A Proposed Community Microgrid',
    shortLabel: 'Microgrid Concept',
    epistemicTag: 'Proposed Design',
    durationSec: 17,
    cameraPos: [-88, 72, 178],
    cameraTarget: [-4, 6, -4],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: ['pcc_microgrid', 'control_centre', 'solar_pv_park', 'bess_container'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: true,
    showMicrogridBoundary: true,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      initialSocPct: 70,
    },
    simStartSeconds: 10 * 3600,
    simEndSeconds: 10 * 3600 + 40 * 60,
    plainSummary:
      'ResilientGrid-AI models a localized community microgrid in Zone E—capable of sharing clean energy with the city or operating autonomously when the grid fails.',
    technicalContext: 'PCC isolation decouples Zone E microgrid from conventional zones A–D during disturbances.',
    narrationText:
      'ResilientGrid-AI explores a community-scale microgrid architecture. Connected through a single controlled intertie, the neighborhood works seamlessly with the city grid every day—yet can safely isolate and sustain itself during emergencies.',
    transparencyNote: 'Proposed spatial architecture and community microgrid boundary.',
  },
  {
    id: 'film-3-renewables',
    stepNumber: 3,
    title: 'Local Renewable Generation',
    shortLabel: 'Clean Energy',
    epistemicTag: 'Simulated Model',
    durationSec: 17,
    cameraPos: [-48, 34, 132],
    cameraTarget: [-4, 6, 38],
    selectedAssetId: 'solar_pv_park',
    highlightedAssetIds: ['solar_pv_park', 'wind_turbine_north', 'bldg_school', 'bldg_community_centre'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherProfile: 'clear_dry',
      weatherCondition: 'clear_sky',
      cloudCoverPct: 8,
      pvCapacityKwp: 420,
      rooftopPvEnabled: true,
    },
    simStartSeconds: 12 * 3600,
    simEndSeconds: 13 * 3600,
    plainSummary:
      'A central solar park, distributed building rooftops, and a proposed wind resource generate clean electricity right inside the neighborhood.',
    technicalContext: 'Analytical Rift-Valley solar irradiance + rooftop prosumer PV fleet.',
    narrationText:
      'Abundant Rift Valley sunlight powers both a shared ground-mounted solar park and rooftop installations across clinics, schools, and community halls—reducing fuel dependence and cutting distribution losses.',
    transparencyNote: 'Solar & wind curves are synthetic research simulations; wind viability requires local field mast data.',
  },
  {
    id: 'film-4-storage',
    stepNumber: 4,
    title: 'Battery Storage Buffers the Night',
    shortLabel: 'Energy Storage',
    epistemicTag: 'Simulated Model',
    durationSec: 16,
    cameraPos: [-68, 22, 54],
    cameraTarget: [-42, 4, 24],
    selectedAssetId: 'bess_container',
    highlightedAssetIds: ['bess_container', 'solar_pv_park'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      pvCapacityKwp: 450,
      initialSocPct: 54,
      weatherCondition: 'clear_sky',
    },
    simStartSeconds: 11 * 3600,
    simEndSeconds: 14 * 3600,
    plainSummary:
      'Surplus midday solar charges a shared lithium-iron-phosphate battery bank, preserving clean electricity for cloudy spells, evening cooking peaks, and overnight outages.',
    technicalContext: '720 kWh BESS state-of-charge cycling with protected reserve floor.',
    narrationText:
      'Midday surplus doesn’t go to waste. It charges a central lithium-iron-phosphate battery bank, creating a clean energy buffer that carries critical community services smoothly through the night.',
    transparencyNote: 'Simulated energy balance using literature-based battery efficiency parameters.',
  },
  {
    id: 'film-5-ai-ems',
    stepNumber: 5,
    title: 'Intelligent Energy Management (In Progress)',
    shortLabel: 'AI Forecasting',
    epistemicTag: 'Proposed Strategy Demo',
    durationSec: 17,
    cameraPos: [-10, 14, -4],
    cameraTarget: [-22, 4, -22],
    selectedAssetId: 'control_centre',
    highlightedAssetIds: ['control_centre'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: true,
    showMicrogridBoundary: false,
    scenarioId: 'A',
    simParamsPatch: {
      strategy: 'ai_optimization',
      gridConnected: true,
      outageDurationHours: 0,
      initialSocPct: 76,
    },
    simStartSeconds: 14 * 3600,
    simEndSeconds: 15 * 3600,
    plainSummary:
      'Our ongoing research pairs solar & demand forecasting with optimization models to pre-charge storage ahead of storms or peak loads—currently demonstrated via a transparent prototype.',
    technicalContext: 'Proposed forecasting + MILP dispatch architecture; Pyomo/ML engine under active validation.',
    narrationText:
      'At the heart of the proposed system sits an intelligent energy management controller. While full machine-learning and mathematical optimization models are still under active research and validation, this prototype demonstrates how weather and demand forecasts could guide smarter battery scheduling.',
    transparencyNote: 'Honest status: AI/MILP mathematical solvers remain under development; browser runs a transparent prototype heuristic.',
  },
  {
    id: 'film-6-priority',
    stepNumber: 6,
    title: 'Equitable & Critical Load Prioritization',
    shortLabel: 'Human Priorities',
    epistemicTag: 'Proposed Strategy Demo',
    durationSec: 18,
    cameraPos: [48, 52, 86],
    cameraTarget: [34, 4, 4],
    selectedAssetId: 'bldg_health_centre',
    highlightedAssetIds: [
      'bldg_health_centre',
      'bldg_water_pump',
      'bldg_school',
      'bldg_emergency_shelter',
      'bldg_res_north',
    ],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: true,
    showMicrogridBoundary: false,
    scenarioId: 'F',
    simParamsPatch: {
      gridConnected: false,
      outageStartHour: 16,
      outageDurationHours: 10,
      emergencySurgeActive: true,
      initialSocPct: 38,
      minHouseholdEquityFloorPct: 30,
      strategy: 'ai_optimization',
    },
    simStartSeconds: 19 * 3600 + 20 * 60,
    simEndSeconds: 20 * 3600,
    priorityFocus: 'all',
    plainSummary:
      'When disasters stretch reserves thin, life-critical clinics and clean water pumps stay 100% protected, schools and shelters come second, and households keep a fair baseline share.',
    technicalContext: 'Priority tiers P1 (Critical), P2 (Important), P3 (General) with Jain Fairness equity floor.',
    narrationText:
      'Resilience is also about fairness. During severe shortages, the proposed dispatch logic guarantees power for healthcare and clean water first, supports schools and emergency shelters second, and preserves a baseline lifeline for neighborhood households.',
    transparencyNote: 'Demonstrating the proposed priority & fairness concept using simulated building demands.',
  },
  {
    id: 'film-7-resilience',
    stepNumber: 7,
    title: 'Weathering Outages & Safe Recovery',
    shortLabel: 'Resilience',
    epistemicTag: 'Proposed Design',
    durationSec: 17,
    cameraPos: [-102, 42, 122],
    cameraTarget: [-44, 5, 18],
    selectedAssetId: 'pcc_microgrid',
    highlightedAssetIds: ['pcc_microgrid', 'substation_eeu', 'bess_container'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: true,
    scenarioId: 'I',
    simParamsPatch: {
      gridConnected: true,
      outageStartHour: 0,
      outageDurationHours: 7,
      initialSocPct: 36,
      weatherCondition: 'clear_sky',
    },
    simStartSeconds: 6 * 3600 + 45 * 60,
    simEndSeconds: 7 * 3600 + 45 * 60,
    plainSummary:
      'When utility service returns, safe synchronization reconnects the neighborhood seamlessly—returning full electricity to shops, homes, and public life.',
    technicalContext: 'Controlled PCC resynchronization transition from Islanded to Nominal grid-tied state.',
    narrationText:
      'Once the utility grid stabilizes, synchronization checks safely close the intertie breaker, restoring full power across every street and allowing batteries to recharge for future events.',
    transparencyNote: 'Proposed operational workflow; hardware synchronization and protection relays require field engineering.',
  },
  {
    id: 'film-8-goals',
    stepNumber: 8,
    title: 'Research Roadmap & Open Exploration',
    shortLabel: 'Research Goals',
    epistemicTag: 'Proposed Design',
    durationSec: 16,
    cameraPos: [-110, 62, 186],
    cameraTarget: [-4, 8, -16],
    selectedAssetId: 'solar_pv_park',
    highlightedAssetIds: ['solar_pv_park', 'bess_container', 'control_centre', 'bldg_health_centre'],
    showFlows: true,
    showLabels: true,
    showCommsNetwork: false,
    showMicrogridBoundary: true,
    scenarioId: 'A',
    simParamsPatch: {
      gridConnected: true,
      outageDurationHours: 0,
      weatherCondition: 'clear_sky',
      initialSocPct: 72,
    },
    simStartSeconds: 11 * 3600 + 30 * 60,
    simEndSeconds: 12 * 3600 + 15 * 60,
    plainSummary:
      'This interactive digital twin bridges research and public understanding while our team develops detailed optimization math, GIS grounding, and engineering validation. Click any building or open Scenarios to explore freely.',
    technicalContext: 'Open research platform supporting Scenarios A–I, GeoJSON import, and Python FastAPI solver coupling.',
    narrationText:
      'ResilientGrid-AI is an active research prototype designed to make clean energy resilience transparent and testable. Feel free to click any building, test disaster scenarios, or adjust solar and battery capacities as we continue validating the underlying engineering models.',
    transparencyNote: 'Thank you for exploring ResilientGrid-AI. You can now freely inspect any component or test your own outage scenarios.',
  },
];
