import { ScenarioId, SimulationParams } from '../types/microgrid';

export type ExperienceMode = 'guided' | 'overview';

export type EpistemicTag =
  | 'Simulated Model'
  | 'Proposed Design'
  | 'Proposed Strategy Demo'
  | 'Illustrative Scenario';

export interface ExperienceKeyTerm {
  term: string;
  definition: string;
}

export interface ExperienceStep {
  id: string;
  stepNumber: number;
  title: string;
  shortLabel: string;
  epistemicTag: EpistemicTag;
  durationSec: number;
  minReadSec: number;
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
  whatYouAreSeeing: string;
  howItWorks: string;
  whyItMatters: string;
  whatHappensNext: string;
  keyTerms: ExperienceKeyTerm[];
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'On the left stands the regional utility substation feeding the main city lines. Inside the glowing cyan Zone E boundary sit the community solar park, battery container, control centre, health clinic, water pump, school, and homes.',
    howItWorks:
      'A single Point of Common Coupling (PCC) switch connects Zone E to the wider utility grid so electricity can flow smoothly into—or safely separate from—the neighborhood.',
    whyItMatters:
      'Grouping essential buildings alongside local generation allows the neighborhood to act as one coordinated energy community instead of isolated customers.',
    whatHappensNext:
      'Next, we zoom into the solar arrays and rooftops to watch how midday sunlight becomes clean electricity.',
    keyTerms: [
      {
        term: 'Microgrid',
        definition: 'A localized group of power sources and loads that can operate connected to the city grid or on its own.',
      },
      {
        term: 'Point of Common Coupling (PCC)',
        definition: 'The main smart breaker gateway linking the community microgrid to the regional utility feeder.',
      },
    ],
    technicalContext:
      'Conventional EEU 15/11 kV feeder couples via the Point of Common Coupling (PCC) to the Zone E 11/0.4 kV radial/ring distribution network.',
    narrationText:
      'Welcome to ResilientGrid-AI in Adama. On the left, the regional substation supplies power from the main grid. Inside the glowing cyan Zone E boundary sits the proposed community microgrid—linking solar generation, battery storage, clinics, water pumps, and homes through a single smart intertie.',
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'Bright yellow energy pulses travel from the ground solar park and participating school, clinic, and community rooftops straight into neighborhood distribution lines.',
    howItWorks:
      'Photovoltaic cells convert Rift Valley sunlight into DC power, which grid inverters convert into standard AC electricity; rising clouds or panel heat immediately reduce output.',
    whyItMatters:
      'Generating electricity right where people live and work cuts line losses and reduces reliance on costly backup diesel generators.',
    whatHappensNext:
      'Next, watch where extra midday solar electricity goes when panels generate more than the community uses.',
    keyTerms: [
      {
        term: 'Photovoltaic (PV)',
        definition: 'Solar panels that convert sunlight directly into electrical current with no moving parts.',
      },
      {
        term: 'Solar Irradiance',
        definition: 'The intensity of sunlight hitting each square meter of solar panels, measured in W/m².',
      },
    ],
    technicalContext:
      'Simulated solar geometry for Adama (8.54°N) models irradiance (W/m²), temperature derating, and DC-to-AC inverter conversion across central and rooftop PV.',
    narrationText:
      'At midday, Rift Valley sunlight illuminates both the central solar park and participating rooftops. Yellow flow pulses show clean solar electricity feeding neighborhood buildings in real time, while sun angle, cloud cover, and heat continuously adjust total output.',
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'Green charging energy streams into the Battery Energy Storage System (BESS) container beside the solar park while its State of Charge indicator climbs upward.',
    howItWorks:
      'Bidirectional battery inverters store surplus solar electricity chemically inside lithium-iron-phosphate cells, respecting maximum charge power and round-trip efficiency.',
    whyItMatters:
      'Sunlight peaks at noon while neighborhood electricity demand peaks in the evening—storage bridges that gap so clean daytime energy works after dark.',
    whatHappensNext:
      'Next, see how stored battery energy helps when evening clouds hit and the regional grid restricts supply.',
    keyTerms: [
      {
        term: 'BESS',
        definition: 'Battery Energy Storage System—a containerized battery bank plus smart power inverter.',
      },
      {
        term: 'State of Charge (SoC)',
        definition: 'The percentage of usable energy currently stored inside the battery bank (0% empty to 100% full).',
      },
    ],
    technicalContext:
      'Proposed 720 kWh LiFePO4 BESS absorbs excess PV generation subject to inverter charge limits and round-trip efficiency losses.',
    narrationText:
      'When morning solar panels produce more electricity than the neighborhood needs, surplus clean energy charges the lithium-iron-phosphate battery container. Watch the State of Charge climb—banking daytime sunshine so clinics and homes have reliable power after sunset.',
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'Clouds dim late-afternoon sunlight and only a constrained blue power stream arrives from the city substation, while the battery discharges smoothly to fill the shortfall.',
    howItWorks:
      'With utility imports capped at 55 kW at the Point of Common Coupling, the microgrid remains synchronized with the city feeder while dispatching stored energy locally.',
    whyItMatters:
      'Even before a blackout occurs, local storage relieves overloaded neighborhood transformers and prevents brownouts during evening peaks.',
    whatHappensNext:
      'Next, the main grid fails completely—watch how the community isolates safely into islanded mode.',
    keyTerms: [
      {
        term: 'Peak Shaving',
        definition: 'Using stored battery power during high-demand hours so the utility line is not overloaded.',
      },
      {
        term: 'Grid-Assisted Mode',
        definition: 'Operating connected to a weakened utility feeder while supplementing deficits with local energy.',
      },
    ],
    technicalContext:
      'Utility import cap tightened to 55 kW at the PCC; local BESS and wind generation offset the deficit to keep bus voltages within limits.',
    narrationText:
      'In the evening, rising demand and passing clouds meet a strained utility feeder capped at fifty-five kilowatts. Still connected to the city grid, the microgrid blends limited utility imports with stored battery power—relieving feeder stress before any total blackout hits.',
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
    minReadSec: 12,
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
    whatYouAreSeeing:
      'The western utility substation and outer city lines go dark while the Point of Common Coupling opens. Inside Zone E, glowing telemetry links show the microgrid running as an autonomous island.',
    howItWorks:
      'Protection relays open the PCC breaker so energy never back-feeds onto a de-energized utility line, while battery grid-forming inverters establish local voltage and frequency.',
    whyItMatters:
      'Safe islanding protects utility repair crews outside the neighborhood while keeping vital community buildings energized inside.',
    whatHappensNext:
      'Next, see how the proposed smart controller decides which buildings receive power first when reserves get tight.',
    keyTerms: [
      {
        term: 'Islanding',
        definition: 'Safely disconnecting a microgrid from a failed utility grid so it can power itself independently.',
      },
      {
        term: 'Grid-Forming Inverter',
        definition: 'A battery inverter capable of creating steady AC voltage and frequency on its own without a utility reference.',
      },
    ],
    technicalContext:
      'PCC isolation breaker opens to prevent back-feeding into the de-energized utility line (anti-islanding protection), while BESS grid-forming inverters maintain 11/0.4 kV voltage & frequency.',
    narrationText:
      'Now a full outage hits the conventional grid. The western substation goes dark and the Point of Common Coupling trips open for safety. Inside Zone E, battery grid-forming inverters stabilize local voltage so the community transitions cleanly into autonomous islanded mode.',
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
    minReadSec: 13,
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
    whatYouAreSeeing:
      'Telemetry lines link the Control Centre to every neighborhood building: the health clinic and clean water station remain brightly lit at 100%, shelters and schools stay supported, and households keep a protected baseline.',
    howItWorks:
      'The proposed dispatch controller ranks loads into Critical (P1), Important (P2), and General (P3) tiers while enforcing a minimum equity floor so homes are never totally cut off unless reserves face exhaustion.',
    whyItMatters:
      'Fair prioritization saves lives in clinics and water stations while ensuring vulnerable households still have basic lighting and phone charging.',
    whatHappensNext:
      'Next, watch what happens deep in the night as battery reserves approach their safe lower limit.',
    keyTerms: [
      {
        term: 'Load Prioritization (P1–P3)',
        definition: 'Ranking electricity users by human urgency: health/water first, schools/shelters second, general loads third.',
      },
      {
        term: 'Equity Lifeline Floor',
        definition: 'A guaranteed minimum fraction of household power preserved whenever physically sustainable.',
      },
    ],
    technicalContext:
      'Demonstration of the proposed equity-constrained priority allocation logic (local TypeScript heuristic unless Python MILP solver is connected).',
    narrationText:
      'During a strained emergency outage, scarce stored energy must be shared wisely. Under our proposed strategy, Priority One clinics and water pumps receive full power first, Priority Two schools and shelters follow, and households retain a protected baseline equity floor.',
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'Under the night sky with zero solar output, the battery steadily discharges toward its 15% safety floor while non-essential loads taper back to keep the clinic and water pump alive.',
    howItWorks:
      'Stopping discharge above 15% State of Charge protects battery hardware health and reserves emergency energy; if an outage outlasts stored kilowatt-hours, discretionary demand must shed.',
    whyItMatters:
      'Honest energy resilience recognizes physical limits—knowing when batteries run low lets operators stretch vital services until sunrise or grid repair.',
    whatHappensNext:
      'Finally, morning returns and the regional utility grid comes back online—watch safe reconnection in action.',
    keyTerms: [
      {
        term: 'Reserve Floor (15% SoC)',
        definition: 'The minimum battery charge level kept untouched to prevent cell damage and preserve emergency backup.',
      },
      {
        term: 'Load Curtailment',
        definition: 'Intentionally reducing non-critical electricity demand so life-safety services last longer.',
      },
    ],
    technicalContext:
      'Deep-night BESS discharge reaches minimum permitted SoC reserve; smart load conservation extends critical autonomy hours before exhaustion.',
    narrationText:
      'Deep in the night without sunlight, the battery carries critical services alone down toward its fifteen-percent safety reserve. Intelligent conservation trims discretionary loads to stretch battery life, illustrating a real physical boundary until morning sun or utility power returns.',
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
    minReadSec: 11,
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
    whatYouAreSeeing:
      'As dawn breaks across Adama, the western substation re-energizes, the PCC breaker closes smoothly, full service returns to every street, and morning sun starts recharging the battery.',
    howItWorks:
      'A synchro-check controller matches the microgrid AC waveform in voltage, frequency, and phase angle with the utility feeder before closing the intertie.',
    whyItMatters:
      'Controlled resynchronization avoids dangerous electrical surges and prepares battery reserves for future storms or grid faults.',
    whatHappensNext:
      'Demonstration complete—you can replay any step or exit to click buildings, edit solar/battery capacity, and test Scenarios A–I freely.',
    keyTerms: [
      {
        term: 'Synchro-Check',
        definition: 'Safety verification ensuring voltage, frequency, and phase match before two AC grids reconnect.',
      },
      {
        term: 'Black-Start / Recovery',
        definition: 'Safely bringing an isolated grid section back into normal synchronized utility service.',
      },
    ],
    technicalContext:
      'Simulated recovery sequence across outage end (07:00 EAT): PCC synchro-check closes intertie, grid + morning PV restore 100% of loads and replenish BESS SoC.',
    narrationText:
      'At sunrise, utility power returns. Instead of snapping back abruptly, controllers verify stable voltage, frequency, and phase at the Point of Common Coupling. Once synchronized, the intertie closes, full neighborhood service resumes, and morning solar begins recharging the battery.',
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
    minReadSec: 10,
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
    whatYouAreSeeing:
      'The regional substation and high-voltage corridor stand de-energized during an evening outage, leaving conventional blocks without supply.',
    howItWorks:
      'In traditional single-feeder neighborhoods, any upstream transformer or transmission fault cuts electricity to every connected street simultaneously.',
    whyItMatters:
      'Reliable electricity is essential for clinic refrigeration, clean water pumping, evening study, and small businesses.',
    whatHappensNext:
      'Next, see how a localized community microgrid rethinks that vulnerability.',
    keyTerms: [
      {
        term: 'Single-Feeder Vulnerability',
        definition: 'Dependency on one upstream utility line where a single fault disconnects an entire district.',
      },
    ],
    technicalContext: 'Demonstrating vulnerability of single-feeder conventional distribution during utility faults.',
    narrationText:
      'When urban neighborhoods rely solely on a single utility feeder, one regional fault or severe storm can leave clinics, water pumps, schools, and homes in the dark for hours.',
    transparencyNote: 'Research prototype visualizing illustrative outage impacts in a modeled Adama neighborhood.',
  },
  {
    id: 'film-2-microgrid',
    stepNumber: 2,
    title: 'A Proposed Community Microgrid',
    shortLabel: 'Microgrid Concept',
    epistemicTag: 'Proposed Design',
    durationSec: 17,
    minReadSec: 10,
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
    whatYouAreSeeing:
      'An aerial view highlights the Zone E microgrid boundary, Point of Common Coupling, control centre, solar park, and battery bank.',
    howItWorks:
      'Local generation, storage, and smart switching stay grid-tied every normal day while remaining ready to isolate cleanly during disturbances.',
    whyItMatters:
      'Communities gain backup resilience without giving up the economic benefits of being connected to the national grid.',
    whatHappensNext:
      'Next, explore the renewable sources generating power inside the neighborhood.',
    keyTerms: [
      {
        term: 'Zone E Digital Twin',
        definition: 'Our 3D research model representing a proposed Ethiopian urban microgrid district.',
      },
    ],
    technicalContext: 'PCC isolation decouples Zone E microgrid from conventional zones A–D during disturbances.',
    narrationText:
      'ResilientGrid-AI explores a community-scale microgrid architecture. Connected through a single controlled intertie, Zone E works alongside the city grid every day—yet can safely isolate and sustain itself during emergencies.',
    transparencyNote: 'Proposed spatial architecture and community microgrid boundary.',
  },
  {
    id: 'film-3-renewables',
    stepNumber: 3,
    title: 'Local Renewable Generation',
    shortLabel: 'Clean Energy',
    epistemicTag: 'Simulated Model',
    durationSec: 17,
    minReadSec: 10,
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
    whatYouAreSeeing:
      'Midday power streams leave both the ground solar array and rooftop PV panels atop the school and community hall.',
    howItWorks:
      'Distributed rooftop panels complement the central solar park and northern wind turbine to diversify clean local supply.',
    whyItMatters:
      'Producing power locally replaces imported diesel fuel and lowers everyday transmission losses.',
    whatHappensNext:
      'Next, see how battery storage saves daytime solar energy for nightfall.',
    keyTerms: [
      {
        term: 'Prosumer Rooftops',
        definition: 'Buildings that both consume electricity and produce solar power back into the neighborhood grid.',
      },
    ],
    technicalContext: 'Analytical Rift-Valley solar irradiance + rooftop prosumer PV fleet.',
    narrationText:
      'Abundant Rift Valley sunlight powers both a shared ground solar park and rooftop arrays on schools and community halls—cutting distribution losses and fossil-fuel dependence.',
    transparencyNote: 'Solar & wind curves are synthetic research simulations; wind viability requires local field mast data.',
  },
  {
    id: 'film-4-storage',
    stepNumber: 4,
    title: 'Battery Storage Buffers the Night',
    shortLabel: 'Energy Storage',
    epistemicTag: 'Simulated Model',
    durationSec: 16,
    minReadSec: 10,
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
    whatYouAreSeeing:
      'Charging energy flows into the battery container as solar output exceeds daytime demand.',
    howItWorks:
      'The battery banks excess kilowatt-hours during sunny hours and discharges smoothly whenever clouds or evening peaks arrive.',
    whyItMatters:
      'Storage turns intermittent sunshine into dependable 24-hour community power.',
    whatHappensNext:
      'Next, inspect the control centre where forecasting and dispatch research happens.',
    keyTerms: [
      {
        term: 'LiFePO4 Storage',
        definition: 'Lithium-iron-phosphate battery chemistry prized for thermal safety and long cycle life.',
      },
    ],
    technicalContext: '720 kWh BESS state-of-charge cycling with protected reserve floor.',
    narrationText:
      'Midday surplus doesn’t go to waste. It charges a central lithium-iron-phosphate battery bank, building a clean reserve that supports clinics and homes long after sunset.',
    transparencyNote: 'Simulated energy balance using literature-based battery efficiency parameters.',
  },
  {
    id: 'film-5-ai-ems',
    stepNumber: 5,
    title: 'Intelligent Energy Management (In Progress)',
    shortLabel: 'AI Forecasting',
    epistemicTag: 'Proposed Strategy Demo',
    durationSec: 17,
    minReadSec: 11,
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
    whatYouAreSeeing:
      'Live telemetry arcs converge on the Microgrid Control Centre as sensor nodes report weather, load, and storage status.',
    howItWorks:
      'Weather and load forecasts help schedule when to charge, discharge, or conserve reserves—currently driven by a browser prototype while MILP solvers remain under validation.',
    whyItMatters:
      'Proactive scheduling prepares battery reserves before storms hit rather than reacting after power drops.',
    whatHappensNext:
      'Next, see how equitable load prioritization protects human life during severe emergencies.',
    keyTerms: [
      {
        term: 'EMS (Energy Management System)',
        definition: 'Supervisory software coordinating solar, batteries, grid imports, and building loads.',
      },
    ],
    technicalContext: 'Proposed forecasting + MILP dispatch architecture; Pyomo/ML engine under active validation.',
    narrationText:
      'At the heart of the proposed system sits an intelligent energy management controller. While full machine-learning and mathematical optimization models remain under active research, this prototype shows how forecasts could guide smarter battery scheduling.',
    transparencyNote: 'Honest status: AI/MILP mathematical solvers remain under development; browser runs a transparent prototype heuristic.',
  },
  {
    id: 'film-6-priority',
    stepNumber: 6,
    title: 'Equitable & Critical Load Prioritization',
    shortLabel: 'Human Priorities',
    epistemicTag: 'Proposed Strategy Demo',
    durationSec: 18,
    minReadSec: 11,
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
    whatYouAreSeeing:
      'During a high-demand islanded emergency, critical clinics and water pumping stay brightly energized while residential zones share a protected equity floor.',
    howItWorks:
      'The priority engine protects P1 life-safety loads first, P2 public shelter/education second, and distributes remaining capacity fairly to homes.',
    whyItMatters:
      'Clean energy engineering must serve human equity—protecting medical care and drinking water without leaving households in total blackout.',
    whatHappensNext:
      'Next, watch how the community safely reconnects when utility service returns.',
    keyTerms: [
      {
        term: 'Jain Fairness Equity Floor',
        definition: 'A fairness metric ensuring residential areas receive balanced baseline electricity during shortages.',
      },
    ],
    technicalContext: 'Priority tiers P1 (Critical), P2 (Important), P3 (General) with Jain Fairness equity floor.',
    narrationText:
      'Resilience is also about fairness. During severe shortages, the proposed dispatch logic guarantees power for clinics and clean water first, supports schools and shelters second, and preserves a baseline lifeline for neighborhood homes.',
    transparencyNote: 'Demonstrating the proposed priority & fairness concept using simulated building demands.',
  },
  {
    id: 'film-7-resilience',
    stepNumber: 7,
    title: 'Weathering Outages & Safe Recovery',
    shortLabel: 'Resilience',
    epistemicTag: 'Proposed Design',
    durationSec: 17,
    minReadSec: 10,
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
    whatYouAreSeeing:
      'Morning light hits the substation and PCC gateway as normal city grid flow resumes and batteries start recharging.',
    howItWorks:
      'Synchronization checks verify frequency and voltage alignment before reclosing the intertie breaker.',
    whyItMatters:
      'Smooth recovery restores full commerce and refills storage without damaging neighborhood appliances.',
    whatHappensNext:
      'Finally, discover how you can explore the full interactive digital twin yourself.',
    keyTerms: [
      {
        term: 'Resynchronization',
        definition: 'Safely matching phase and frequency to reunite an islanded microgrid with the main utility grid.',
      },
    ],
    technicalContext: 'Controlled PCC resynchronization transition from Islanded to Nominal grid-tied state.',
    narrationText:
      'Once the utility grid stabilizes, synchronization checks safely close the intertie breaker, restoring full power across every street and allowing batteries to recharge for future outages.',
    transparencyNote: 'Proposed operational workflow; hardware synchronization and protection relays require field engineering.',
  },
  {
    id: 'film-8-goals',
    stepNumber: 8,
    title: 'Research Roadmap & Open Exploration',
    shortLabel: 'Research Goals',
    epistemicTag: 'Proposed Design',
    durationSec: 16,
    minReadSec: 10,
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
    whatYouAreSeeing:
      'A sweeping overview of the full Adama digital twin with live solar, wind, storage, and neighborhood building loads.',
    howItWorks:
      'Every parameter—sunlight, cloud cover, battery capacity, outages, and dispatch strategy—is interactively adjustable in real time.',
    whyItMatters:
      'Transparent interactive tools help students, researchers, and community stakeholders evaluate clean microgrid trade-offs together.',
    whatHappensNext:
      'Exit the overview anytime to click any 3D asset, test Scenarios A–I, or inspect engineering telemetry.',
    keyTerms: [
      {
        term: 'Research Prototype',
        definition: 'An evolving interactive model used to communicate and test design ideas while field validation continues.',
      },
    ],
    technicalContext: 'Open research platform supporting Scenarios A–I, GeoJSON import, and Python FastAPI solver coupling.',
    narrationText:
      'ResilientGrid-AI is an active research prototype making clean energy resilience transparent and testable. Click any building, test disaster scenarios, or adjust solar and battery sizes as our engineering validation continues.',
    transparencyNote: 'Thank you for exploring ResilientGrid-AI. You can now freely inspect any component or test your own outage scenarios.',
  },
];
