import {
  DistributedPvCategoryBreakdown,
  DistributedPvStepSummary,
  HourlySimulationStep,
  RooftopPvCategory,
  RooftopPvInverterStatus,
  RooftopPvSiteSpec,
  RooftopPvSiteTelemetry,
  SimulationParams,
  WeatherCondition,
} from '../types/microgrid';

const DEG2RAD = Math.PI / 180;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const ROOFTOP_PV_CATEGORY_LABELS: Record<RooftopPvCategory, string> = {
  health: 'Health Clinic',
  civic: 'Public & Community Hall',
  school: 'Primary & Secondary Schools',
  university: 'Adama University Campus',
  daycare: 'Daycare & Kindergarten',
  apartment: 'Apartment Buildings',
  residential: 'Residential Houses & Villas',
  commercial: 'Commercial & Markets',
  stadium: 'Adama Stadium & Canopy',
};

/**
 * Representative (assumed) distributed community rooftop solar installations mounted on
 * 23 selected participating buildings (~38% adoption across suitable buildings in Adama).
 * Non-participating homes, apartments, university faculty/cafeteria, and neighboring clinics
 * remain ordinary grid consumers with 0 kWp rooftop PV.
 *
 * All capacities and electrical specs are representative research assumptions — not
 * verified EEU utility or building nameplate records.
 */
export const DISTRIBUTED_ROOFTOP_PV_SITES: RooftopPvSiteSpec[] = [
  // =========================================================================
  // MICROGRID CORE PARTICIPATING BUILDINGS (Island-Capable Direct Bus Tie)
  // =========================================================================
  {
    id: 'rpv_health_centre',
    buildingId: 'bldg_health_centre',
    buildingName: 'Adama District Health Centre',
    buildingTypeLabel: 'Priority-1 Clinic',
    category: 'health',
    defaultCapacityKwp: 14,
    inverterRatedKw: 15,
    tiltDeg: 10,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'microgrid_direct',
    busId: 'B1_CRITICAL',
    feederId: 'LV-MG-B1',
    smartMeterId: 'AMI-RPV-01',
    breakerId: 'CB-RPV-01 (DC/AC Iso)',
    estimatedBuildingPeakKw: 32,
    islandCapable: true,
    floodExposed: false,
    roofOriginWorld: [-46, 5.2, -23.2],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      'Flush roof-mounted 14 kWp PV array with grid-forming-compatible hybrid string inverter tied directly to Critical Bus B1.',
  },
  {
    id: 'rpv_community_centre',
    buildingId: 'bldg_community_centre',
    buildingName: 'Kebele Community Hall & Public Service',
    buildingTypeLabel: 'Microgrid Public Facility',
    category: 'civic',
    defaultCapacityKwp: 10,
    inverterRatedKw: 10,
    tiltDeg: 10,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'microgrid_direct',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-MG-B2',
    smartMeterId: 'AMI-RPV-02',
    breakerId: 'CB-RPV-02 (DC/AC Iso)',
    estimatedBuildingPeakKw: 18,
    islandCapable: true,
    floodExposed: false,
    roofOriginWorld: [-26, 4.2, 16],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      '10 kWp public service rooftop PV installation feeding daytime municipal hall offices and civic lighting on Bus B2.',
  },
  {
    id: 'rpv_primary_school',
    buildingId: 'bldg_school',
    buildingName: 'Neighborhood Primary School',
    buildingTypeLabel: 'Microgrid Primary School',
    category: 'school',
    defaultCapacityKwp: 12,
    inverterRatedKw: 12,
    tiltDeg: 10,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'microgrid_direct',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-MG-B2',
    smartMeterId: 'AMI-RPV-03',
    breakerId: 'CB-RPV-03 (DC/AC Iso)',
    estimatedBuildingPeakKw: 22,
    islandCapable: true,
    floodExposed: false,
    roofOriginWorld: [-35.6, 4.0, 39.8],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      'Daytime-aligned 12 kWp classroom rooftop PV array offsetting peak school load and exporting mid-day surplus to Bus B2.',
  },
  {
    id: 'rpv_res_north',
    buildingId: 'bldg_res_north',
    buildingName: 'Residential Cluster North (Selected Homes)',
    buildingTypeLabel: 'Microgrid Residential Prosumers',
    category: 'residential',
    defaultCapacityKwp: 8,
    inverterRatedKw: 10,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'microgrid_direct',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-MG-B2',
    smartMeterId: 'AMI-RPV-04',
    breakerId: 'CB-RPV-04 (DC/AC Iso)',
    estimatedBuildingPeakKw: 28,
    islandCapable: true,
    floodExposed: false,
    roofOriginWorld: [-13.8, 7.6, -54.6],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      'Selective residential rooftop PV installed on 2 participating compound houses in North Cluster (South & East clusters remain non-PV consumers).',
  },
  {
    id: 'rpv_marketplace',
    buildingId: 'bldg_marketplace',
    buildingName: 'Bole-Style Market & Grain Mill',
    buildingTypeLabel: 'Microgrid Commercial Market',
    category: 'commercial',
    defaultCapacityKwp: 18,
    inverterRatedKw: 20,
    tiltDeg: 8,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'microgrid_direct',
    busId: 'B3_RESIDENTIAL',
    feederId: 'LV-MG-B3',
    smartMeterId: 'AMI-RPV-05',
    breakerId: 'CB-RPV-05 (Flood Shunt Trip)',
    estimatedBuildingPeakKw: 38,
    islandCapable: true,
    floodExposed: true,
    roofOriginWorld: [42, 5.1, 37],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      '18 kWp corrugated-roof solar array serving daytime grain milling and refrigeration; trips via flood protection relay during Scenario G.',
  },

  // =========================================================================
  // SELECTED REAL-ESTATE VILLAS & DETACHED CONCRETE-ROOF HOUSES
  // =========================================================================
  {
    id: 'rpv_villa_corner',
    buildingId: 're_villa_corner_1',
    buildingName: 'Sunrise Real-Estate 3-Storey Villa B1',
    buildingTypeLabel: 'Participating Residential Villa',
    category: 'residential',
    defaultCapacityKwp: 6,
    inverterRatedKw: 6,
    tiltDeg: 10,
    azimuthDeg: 0,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-B1 · Solar Tie',
    smartMeterId: 'AMI-RPV-06',
    breakerId: 'CB-RPV-06 (IEEE 1547)',
    estimatedBuildingPeakKw: 8.5,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [28, 9.7, 130],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      'Selected Sunrise Real-Estate 3-storey villa equipped with 6 kWp roof panels, wall inverter, bidirectional PV meter, and IEEE 1547 anti-islanding relay.',
  },
  {
    id: 'rpv_villa_exec',
    buildingId: 're_villa_exec_2',
    buildingName: 'Executive 2-Storey Courtyard Villa B3',
    buildingTypeLabel: 'Flat-Roof Participating Villa',
    category: 'residential',
    defaultCapacityKwp: 8,
    inverterRatedKw: 8,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-B1 · Solar Tie',
    smartMeterId: 'AMI-RPV-07',
    breakerId: 'CB-RPV-07 (IEEE 1547)',
    estimatedBuildingPeakKw: 9.5,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [82, 7.2, 130],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      'Tilted concrete-deck 8 kWp solar rack installation on Executive Villa B3 (neighboring twin villas B2 and row houses B4 remain non-PV).',
  },
  {
    id: 'rpv_villa_garden',
    buildingId: 're_villa_garden_3',
    buildingName: 'East Real-Estate Garden Villa B5',
    buildingTypeLabel: 'Participating Garden Villa',
    category: 'residential',
    defaultCapacityKwp: 6,
    inverterRatedKw: 6,
    tiltDeg: 10,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-B2 · Solar Tie',
    smartMeterId: 'AMI-RPV-08',
    breakerId: 'CB-RPV-08 (IEEE 1547)',
    estimatedBuildingPeakKw: 7.5,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [148, 7.0, 30],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      'Flush-mounted 6 kWp residential solar array on Garden Villa B5 exporting daytime surplus to the community solar tie.',
  },
  {
    id: 'rpv_villa_3storey',
    buildingId: 're_villa_3storey_4',
    buildingName: 'East Real-Estate 3-Storey Villa B7',
    buildingTypeLabel: 'Flat-Roof Participating Villa',
    category: 'residential',
    defaultCapacityKwp: 8,
    inverterRatedKw: 8,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-B2 · Solar Tie',
    smartMeterId: 'AMI-RPV-09',
    breakerId: 'CB-RPV-09 (IEEE 1547)',
    estimatedBuildingPeakKw: 9.0,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [148, 10.0, 78],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      'Elevated 8 kWp tilted solar racking on Villa B7 flat terrace roof; neighboring East Duplex B6 & Townhouses B8 remain conventional consumers.',
  },
  {
    id: 'rpv_ord_west_n2',
    buildingId: 'ord_west_n2',
    buildingName: 'Two-Storey Neighborhood House C2 (G+1)',
    buildingTypeLabel: 'Detached Concrete-Roof Home',
    category: 'residential',
    defaultCapacityKwp: 5,
    inverterRatedKw: 5,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-W1 · Solar Tie',
    smartMeterId: 'AMI-RPV-10',
    breakerId: 'CB-RPV-10 (IEEE 1547)',
    estimatedBuildingPeakKw: 5.5,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [-182, 6.2, -82],
    collectorTargetWorld: [-87.5, 5.2, 44],
    description:
      'Selected G+1 detached flat concrete-roof family house with 5 kWp tilted solar rack while surrounding C1/C3–C13 neighborhood homes stay grid-only.',
  },

  // =========================================================================
  // SELECTED G+4 TO G+6 APARTMENT BUILDINGS (4 of 12 Apartments)
  // =========================================================================
  {
    id: 'rpv_apt_plaza',
    buildingId: 'apt_g6_adama_plaza',
    buildingName: 'G+6 Adama Corner Plaza Apartment A3',
    buildingTypeLabel: 'Participating G+6 Apartment',
    category: 'apartment',
    defaultCapacityKwp: 24,
    inverterRatedKw: 25,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-A1 · Solar Tie',
    smartMeterId: 'AMI-RPV-11',
    breakerId: 'CB-RPV-11 (IEEE 1547)',
    estimatedBuildingPeakKw: 42,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [24, 23.2, -135],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      'Tilted concrete-roof solar racking (24 kWp) on G+6 Apartment A3 serving ground-floor bank/arcade & common loads; neighboring A1/A2 remain non-PV.',
  },
  {
    id: 'rpv_apt_oasis',
    buildingId: 'apt_g5_oasis_res',
    buildingName: 'G+5 Oasis Condominium A4',
    buildingTypeLabel: 'Participating G+5 Apartment',
    category: 'apartment',
    defaultCapacityKwp: 20,
    inverterRatedKw: 22,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-A2 · Solar Tie',
    smartMeterId: 'AMI-RPV-12',
    breakerId: 'CB-RPV-12 (IEEE 1547)',
    estimatedBuildingPeakKw: 36,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [60, 19.8, -136],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      'Ballasted 20 kWp elevated rooftop solar arrays on G+5 Oasis Condominium A4 offsetting stairwell, corridor, and water booster loads.',
  },
  {
    id: 'rpv_apt_south_gateway',
    buildingId: 'apt_g6_south_gateway',
    buildingName: 'G+6 South Gateway Apartment A6',
    buildingTypeLabel: 'Participating G+6 Apartment',
    category: 'apartment',
    defaultCapacityKwp: 24,
    inverterRatedKw: 25,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-B1 · Solar Tie',
    smartMeterId: 'AMI-RPV-13',
    breakerId: 'CB-RPV-13 (IEEE 1547)',
    estimatedBuildingPeakKw: 40,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [-56, 22.8, 130],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      '24 kWp elevated rooftop solar arrays on G+6 South Gateway Apartment A6 supplying ground-floor cafe/lab and shared building loads.',
  },
  {
    id: 'rpv_apt_south',
    buildingId: 'apt_g4_south_parkview',
    buildingName: 'G+4 South Boulevard Apartment A10',
    buildingTypeLabel: 'Participating G+4 Apartment',
    category: 'apartment',
    defaultCapacityKwp: 18,
    inverterRatedKw: 20,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-STH · Solar Tie',
    smartMeterId: 'AMI-RPV-14',
    breakerId: 'CB-RPV-14 (IEEE 1547)',
    estimatedBuildingPeakKw: 32,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [106, 17.0, 169],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      'Ballasted 18 kWp tilted PV array on G+4 Apartment A10 parapet deck with smart export metering to the community collector.',
  },

  // =========================================================================
  // SCHOOLS & DAYCARE CENTERS
  // =========================================================================
  {
    id: 'rpv_daycare_kg',
    buildingId: 'edu_daycare_kg',
    buildingName: 'Bright-Start Daycare & Kindergarten',
    buildingTypeLabel: 'Daycare & Kindergarten',
    category: 'daycare',
    defaultCapacityKwp: 10,
    inverterRatedKw: 10,
    tiltDeg: 14,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-STH · Solar Tie',
    smartMeterId: 'AMI-RPV-15',
    breakerId: 'CB-RPV-15 (IEEE 1547)',
    estimatedBuildingPeakKw: 11,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [36, 4.8, 171],
    collectorTargetWorld: [10, 5.2, 10],
    description:
      '10 kWp multi-pod pitched-roof solar PV installation aligned with 07:30–16:30 childcare operating hours.',
  },
  {
    id: 'rpv_secondary_school',
    buildingId: 'edu_primary_secondary_school',
    buildingName: 'Adama Model Primary & Secondary School',
    buildingTypeLabel: 'Model Secondary School',
    category: 'school',
    defaultCapacityKwp: 28,
    inverterRatedKw: 30,
    tiltDeg: 14,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-SCH · Solar Tie',
    smartMeterId: 'AMI-RPV-16',
    breakerId: 'CB-RPV-16 (IEEE 1547)',
    estimatedBuildingPeakKw: 29,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [38, 8.6, -188],
    collectorTargetWorld: [-22, 4.5, -22],
    description:
      '28 kWp corrugated classroom-wing solar array supplying daytime ICT labs and lighting while exporting weekend surplus.',
  },

  // =========================================================================
  // ADAMA UNIVERSITY CAMPUS SOLAR ARRAYS (4 of 6 Campus Buildings)
  // =========================================================================
  {
    id: 'rpv_university_halls',
    buildingId: 'edu_university_halls_w',
    buildingName: 'Adama University Engineering Lecture Halls',
    buildingTypeLabel: 'University Lecture Wing',
    category: 'university',
    defaultCapacityKwp: 36,
    inverterRatedKw: 40,
    tiltDeg: 12,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-UNI · Solar Tie',
    smartMeterId: 'AMI-RPV-17',
    breakerId: 'CB-RPV-17 (IEEE 1547)',
    estimatedBuildingPeakKw: 48,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [167, 12.2, -214],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      '36 kWp shed-roof lecture hall solar arrays feeding daytime amphitheater HVAC & projection loads.',
  },
  {
    id: 'rpv_university_library',
    buildingId: 'edu_university_library',
    buildingName: 'Adama University Central Library & Rotunda',
    buildingTypeLabel: 'University Library & Reading Wing',
    category: 'university',
    defaultCapacityKwp: 36,
    inverterRatedKw: 40,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-UNI · Solar Tie',
    smartMeterId: 'AMI-RPV-18',
    breakerId: 'CB-RPV-18 (IEEE 1547)',
    estimatedBuildingPeakKw: 62,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [258, 17.8, -217],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      '36 kWp flat-roof tilted solar rack bank flanking the central library reading rotunda with smart bidirectional revenue meter.',
  },
  {
    id: 'rpv_university_admin',
    buildingId: 'edu_university_admin',
    buildingName: 'Adama University Administration & Senate Building',
    buildingTypeLabel: 'University Administration',
    category: 'university',
    defaultCapacityKwp: 24,
    inverterRatedKw: 25,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-UNI · Solar Tie',
    smartMeterId: 'AMI-RPV-19',
    breakerId: 'CB-RPV-19 (IEEE 1547)',
    estimatedBuildingPeakKw: 34,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [226, 14.6, -180],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      '24 kWp elevated flat-rack PV installation atop the Administration & Senate headquarters serving university offices and servers.',
  },
  {
    id: 'rpv_university_labs',
    buildingId: 'edu_university_labs_e',
    buildingName: 'Adama University Engineering & Science Laboratories',
    buildingTypeLabel: 'University Engineering Labs',
    category: 'university',
    defaultCapacityKwp: 28,
    inverterRatedKw: 30,
    tiltDeg: 16,
    azimuthDeg: 180,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-UNI · Solar Tie',
    smartMeterId: 'AMI-RPV-20',
    breakerId: 'CB-RPV-20 (IEEE 1547)',
    estimatedBuildingPeakKw: 45,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [288, 11.4, -180],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      '28 kWp rooftop solar array installed on the Engineering & Science laboratory roof bays (Faculty Block & Student Commons remain non-PV).',
  },

  // =========================================================================
  // COMMERCIAL, MARKET & STADIUM CANOPY
  // =========================================================================
  {
    id: 'rpv_bank_supermarket',
    buildingId: 'com_bank_supermarket',
    buildingName: 'Abay Supermarket & Commercial Bank',
    buildingTypeLabel: 'Commercial & Retail Center',
    category: 'commercial',
    defaultCapacityKwp: 22,
    inverterRatedKw: 25,
    tiltDeg: 16,
    azimuthDeg: 90,
    mountType: 'flat_rack',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-W1 · Solar Tie',
    smartMeterId: 'AMI-RPV-21',
    breakerId: 'CB-RPV-21 (IEEE 1547)',
    estimatedBuildingPeakKw: 34,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [-168, 10.6, -24],
    collectorTargetWorld: [-87.5, 5.2, 44],
    description:
      '22 kWp tilted commercial roof array serving supermarket cold-chain refrigeration and banking hall loads.',
  },
  {
    id: 'rpv_west_gebeya_market',
    buildingId: 'com_west_gebeya_market',
    buildingName: 'Adama Gebeya Covered Market Hall',
    buildingTypeLabel: 'Covered Market Hall',
    category: 'commercial',
    defaultCapacityKwp: 26,
    inverterRatedKw: 28,
    tiltDeg: 12,
    azimuthDeg: 180,
    mountType: 'pitched_flush',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-W2 · Solar Tie',
    smartMeterId: 'AMI-RPV-22',
    breakerId: 'CB-RPV-22 (IEEE 1547)',
    estimatedBuildingPeakKw: 36,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [-242, 6.8, -34],
    collectorTargetWorld: [-87.5, 5.2, 44],
    description:
      '26 kWp wide-span market roof solar PV array offsetting vendor refrigeration and daylight market hall demand.',
  },
  {
    id: 'rpv_adama_stadium',
    buildingId: 'civic_adama_stadium',
    buildingName: 'Adama Municipal Football Stadium (VIP + Parking Canopy)',
    buildingTypeLabel: 'Stadium VIP & Parking Canopy',
    category: 'stadium',
    defaultCapacityKwp: 54,
    inverterRatedKw: 55,
    tiltDeg: 6,
    azimuthDeg: 90,
    mountType: 'canopy_array',
    connectionScope: 'community_solar_feeder',
    busId: 'B2_COMMUNITY',
    feederId: 'LV-CITY-STADIUM · Solar Tie',
    smartMeterId: 'AMI-RPV-23',
    breakerId: 'CB-RPV-23 (IEEE 1547)',
    estimatedBuildingPeakKw: 48,
    islandCapable: false,
    floodExposed: false,
    roofOriginWorld: [230, 11.2, -56],
    collectorTargetWorld: [42, 4.5, 40],
    description:
      '54 kWp solar PV array integrated onto the West VIP grandstand roof canopy and West parking solar carport, exporting weekday surplus to the community network.',
  },
];

const SITE_BY_BUILDING_ID = new Map<string, RooftopPvSiteSpec>(
  DISTRIBUTED_ROOFTOP_PV_SITES.map((s) => [s.buildingId, s])
);

export function getRooftopPvSiteByBuildingId(buildingId: string): RooftopPvSiteSpec | undefined {
  return SITE_BY_BUILDING_ID.get(buildingId);
}

export function getDefaultRooftopPvCapacitiesMap(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of DISTRIBUTED_ROOFTOP_PV_SITES) {
    out[s.buildingId] = s.defaultCapacityKwp;
  }
  return out;
}

export function getSiteInstalledCapacityKwp(
  site: RooftopPvSiteSpec,
  params?: Pick<SimulationParams, 'rooftopPvCapacitiesKwp'>
): number {
  const override = params?.rooftopPvCapacitiesKwp?.[site.buildingId];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return override;
  }
  return site.defaultCapacityKwp;
}

export function getTotalInstalledRooftopPvKwp(
  params?: Pick<SimulationParams, 'rooftopPvCapacitiesKwp' | 'rooftopPvEnabled'>
): number {
  if (params?.rooftopPvEnabled === false) return 0;
  return DISTRIBUTED_ROOFTOP_PV_SITES.reduce(
    (sum, site) => sum + getSiteInstalledCapacityKwp(site, params),
    0
  );
}

const CATEGORY_HOUR_CURVES: Record<RooftopPvCategory, number[]> = {
  health: [
    0.55, 0.52, 0.50, 0.50, 0.52, 0.58, 0.68, 0.80, 0.92, 0.98, 1.00, 0.96,
    0.90, 0.92, 0.95, 0.90, 0.84, 0.78, 0.75, 0.72, 0.68, 0.64, 0.60, 0.56,
  ],
  civic: [
    0.12, 0.10, 0.10, 0.10, 0.12, 0.20, 0.36, 0.68, 0.90, 0.98, 1.00, 0.96,
    0.90, 0.92, 0.94, 0.88, 0.76, 0.62, 0.48, 0.36, 0.24, 0.18, 0.14, 0.12,
  ],
  school: [
    0.08, 0.08, 0.08, 0.08, 0.08, 0.12, 0.28, 0.72, 0.95, 1.00, 0.98, 0.92,
    0.80, 0.88, 0.92, 0.82, 0.48, 0.25, 0.16, 0.12, 0.10, 0.08, 0.08, 0.08,
  ],
  daycare: [
    0.08, 0.08, 0.08, 0.08, 0.10, 0.16, 0.36, 0.82, 0.98, 1.00, 0.96, 0.88,
    0.72, 0.82, 0.90, 0.84, 0.54, 0.22, 0.12, 0.10, 0.08, 0.08, 0.08, 0.08,
  ],
  university: [
    0.16, 0.14, 0.14, 0.14, 0.16, 0.22, 0.36, 0.64, 0.88, 0.96, 1.00, 0.96,
    0.88, 0.92, 0.95, 0.90, 0.78, 0.66, 0.58, 0.52, 0.42, 0.30, 0.22, 0.18,
  ],
  apartment: [
    0.26, 0.22, 0.20, 0.20, 0.24, 0.42, 0.66, 0.70, 0.54, 0.44, 0.40, 0.44,
    0.48, 0.46, 0.44, 0.48, 0.60, 0.80, 0.96, 1.00, 0.94, 0.78, 0.52, 0.34,
  ],
  residential: [
    0.26, 0.22, 0.20, 0.20, 0.24, 0.40, 0.64, 0.68, 0.52, 0.42, 0.38, 0.42,
    0.48, 0.45, 0.42, 0.46, 0.58, 0.78, 0.96, 1.00, 0.94, 0.78, 0.52, 0.34,
  ],
  commercial: [
    0.14, 0.12, 0.12, 0.12, 0.15, 0.24, 0.45, 0.70, 0.88, 0.96, 1.00, 0.98,
    0.92, 0.90, 0.94, 0.96, 0.92, 0.84, 0.72, 0.56, 0.38, 0.24, 0.16, 0.14,
  ],
  stadium: [
    0.12, 0.10, 0.10, 0.10, 0.10, 0.14, 0.22, 0.34, 0.44, 0.48, 0.50, 0.48,
    0.46, 0.48, 0.54, 0.64, 0.78, 0.92, 1.00, 0.94, 0.76, 0.48, 0.24, 0.14,
  ],
};

export interface ComputeDistributedPvInput {
  irradianceWm2: number;
  solarAzimuthDeg: number;
  ambientTempC: number;
  weatherCondition: Exclude<WeatherCondition, 'automatic'>;
  rainfallMmPerHr: number;
  hourOfDay: number;
  gridConnected: boolean;
  floodActive: boolean;
  params: SimulationParams;
  centralizedParkKw: number;
  /** Actual simulated building demands for microgrid_direct sites, if available */
  microgridBuildingDemandsKw?: Record<string, number>;
}

/**
 * Computes instantaneous or hourly distributed community rooftop PV generation,
 * inverter operating states, protection trips (anti-islanding & flood),
 * local building self-consumption, and surplus energy exported to the shared network.
 */
export function computeDistributedRooftopPvStep(
  input: ComputeDistributedPvInput
): DistributedPvStepSummary {
  const enabled = input.params.rooftopPvEnabled !== false;
  const effRatio = clamp((input.params.panelEfficiencyPct ?? 20.5) / 20.5, 0.65, 1.25);
  const dustFactor =
    input.weatherCondition === 'dusty' ? 0.94 : input.rainfallMmPerHr > 1 ? 0.99 : 0.975;
  const cellTempC =
    input.irradianceWm2 > 0
      ? input.ambientTempC + ((46 - 20) / 800) * input.irradianceWm2
      : input.ambientTempC;
  const tempFactor = clamp(1 - 0.0038 * (cellTempC - 25), 0.72, 1.08);
  const inverterEff = 0.955; // DC-to-AC inverter & wiring efficiency
  const heatCoolingMult = input.ambientTempC > 31 ? 1 + (input.ambientTempC - 31) * 0.015 : 1.0;

  const hIdx = ((Math.floor(input.hourOfDay) % 24) + 24) % 24;
  const sites: RooftopPvSiteTelemetry[] = [];

  for (const site of DISTRIBUTED_ROOFTOP_PV_SITES) {
    const installedCapacityKwp = enabled ? getSiteInstalledCapacityKwp(site, input.params) : 0;
    const baseDemand =
      input.microgridBuildingDemandsKw?.[site.buildingId] !== undefined
        ? input.microgridBuildingDemandsKw[site.buildingId]
        : site.estimatedBuildingPeakKw * CATEGORY_HOUR_CURVES[site.category][hIdx] * heatCoolingMult;

    const isFloodIsolated = Boolean(input.floodActive && site.floodExposed);
    const localDemandKw = isFloodIsolated ? 0 : Math.round(baseDemand * 100) / 100;

    // Orientation & tilt response relative to sun azimuth (Adama 8.54°N)
    const azDiffRad = (input.solarAzimuthDeg - site.azimuthDeg) * DEG2RAD;
    const tiltFactor = clamp(
      1 + (site.tiltDeg / 25) * 0.045 * Math.cos(azDiffRad),
      0.91,
      1.07
    );

    const rawPotentialKw =
      enabled && installedCapacityKwp > 0 && input.irradianceWm2 > 0
        ? Math.min(
            site.inverterRatedKw * (installedCapacityKwp / Math.max(1, site.defaultCapacityKwp)),
            installedCapacityKwp *
              (input.irradianceWm2 / 1000) *
              tiltFactor *
              effRatio *
              tempFactor *
              inverterEff *
              dustFactor
          )
        : 0;
    const potentialKw = Math.round(rawPotentialKw * 100) / 100;

    let inverterStatus: RooftopPvInverterStatus;
    let generationKw = 0;
    let breakerClosed = enabled && installedCapacityKwp > 0;

    if (!enabled || installedCapacityKwp <= 0) {
      inverterStatus = 'Zero Output (Curtailment)';
      breakerClosed = false;
      generationKw = 0;
    } else if (isFloodIsolated) {
      inverterStatus = 'Flood Isolated';
      breakerClosed = false;
      generationKw = 0;
    } else if (!input.gridConnected && !site.islandCapable) {
      // IEEE 1547 anti-islanding protection on utility-side community pilot inverters
      inverterStatus = 'Anti-Islanding Isolated';
      breakerClosed = false;
      generationKw = 0;
    } else if (input.irradianceWm2 <= 1 || potentialKw <= 0.05) {
      inverterStatus = 'Standby (Night)';
      generationKw = 0;
    } else if (!input.gridConnected && site.islandCapable) {
      inverterStatus = 'Islanded (Microgrid Sync)';
      generationKw = potentialKw;
    } else {
      inverterStatus = 'Generating (Grid-Tied)';
      generationKw = potentialKw;
    }

    const localConsumedKw = Math.round(Math.min(generationKw, localDemandKw) * 100) / 100;
    const exportedKw = Math.round(Math.max(0, generationKw - localConsumedKw) * 100) / 100;

    sites.push({
      siteId: site.id,
      buildingId: site.buildingId,
      buildingName: site.buildingName,
      buildingTypeLabel: site.buildingTypeLabel,
      category: site.category,
      connectionScope: site.connectionScope,
      busId: site.busId,
      feederId: site.feederId,
      smartMeterId: site.smartMeterId,
      breakerId: site.breakerId,
      installedCapacityKwp: Math.round(installedCapacityKwp * 10) / 10,
      potentialKw,
      generationKw,
      curtailedKw: 0,
      localDemandKw,
      localConsumedKw,
      exportedKw,
      inverterStatus,
      breakerClosed,
      smartMeterActive: !isFloodIsolated && enabled && installedCapacityKwp > 0,
    });
  }

  return aggregateDistributedPvSummary(sites, enabled, input.centralizedParkKw);
}

/**
 * Applies proportional curtailment across active rooftop sites when the microgrid
 * is islanded or export-restricted and total PV exceeds load + BESS charge capacity.
 */
export function applyDistributedPvCurtailment(
  summary: DistributedPvStepSummary,
  curtailmentFraction: number
): DistributedPvStepSummary {
  const frac = clamp(curtailmentFraction, 0, 1);
  if (frac <= 0.001 || summary.totalGenerationKw <= 0.01) return summary;

  const updatedSites: RooftopPvSiteTelemetry[] = summary.sites.map((s) => {
    if (s.generationKw <= 0.01) return s;
    const nextGen = Math.round(s.generationKw * (1 - frac) * 100) / 100;
    const curtailedKw = Math.round(Math.max(0, s.generationKw - nextGen) * 100) / 100;
    const localConsumedKw = Math.round(Math.min(nextGen, s.localDemandKw) * 100) / 100;
    const exportedKw = Math.round(Math.max(0, nextGen - localConsumedKw) * 100) / 100;
    const nextStatus: RooftopPvInverterStatus =
      nextGen <= 0.05 && s.potentialKw > 0.2 ? 'Zero Output (Curtailment)' : s.inverterStatus;
    return {
      ...s,
      generationKw: nextGen,
      curtailedKw,
      localConsumedKw,
      exportedKw,
      inverterStatus: nextStatus,
    };
  });

  return aggregateDistributedPvSummary(updatedSites, summary.enabled, summary.centralizedParkKw);
}

function aggregateDistributedPvSummary(
  sites: RooftopPvSiteTelemetry[],
  enabled: boolean,
  centralizedParkKw: number
): DistributedPvStepSummary {
  const categoryMap = new Map<RooftopPvCategory, DistributedPvCategoryBreakdown>();
  for (const s of sites) {
    const existing = categoryMap.get(s.category) ?? {
      category: s.category,
      label: ROOFTOP_PV_CATEGORY_LABELS[s.category],
      siteCount: 0,
      capacityKwp: 0,
      generationKw: 0,
      localConsumedKw: 0,
      exportedKw: 0,
    };
    existing.siteCount += 1;
    existing.capacityKwp = Math.round((existing.capacityKwp + s.installedCapacityKwp) * 10) / 10;
    existing.generationKw = Math.round((existing.generationKw + s.generationKw) * 100) / 100;
    existing.localConsumedKw = Math.round((existing.localConsumedKw + s.localConsumedKw) * 100) / 100;
    existing.exportedKw = Math.round((existing.exportedKw + s.exportedKw) * 100) / 100;
    categoryMap.set(s.category, existing);
  }

  const totalCapacityKwp =
    Math.round(sites.reduce((sum, s) => sum + s.installedCapacityKwp, 0) * 10) / 10;
  const totalPotentialKw =
    Math.round(sites.reduce((sum, s) => sum + s.potentialKw, 0) * 100) / 100;
  const totalGenerationKw =
    Math.round(sites.reduce((sum, s) => sum + s.generationKw, 0) * 100) / 100;
  const totalCurtailmentKw =
    Math.round(sites.reduce((sum, s) => sum + s.curtailedKw, 0) * 100) / 100;
  const totalLocalConsumedKw =
    Math.round(sites.reduce((sum, s) => sum + s.localConsumedKw, 0) * 100) / 100;
  const totalExportedKw =
    Math.round(sites.reduce((sum, s) => sum + s.exportedKw, 0) * 100) / 100;
  const participatingDemandKw =
    Math.round(sites.reduce((sum, s) => sum + s.localDemandKw, 0) * 100) / 100;
  const activeSiteCount = sites.filter((s) => s.generationKw > 0.05).length;

  return {
    enabled,
    centralizedParkKw: Math.round(centralizedParkKw * 100) / 100,
    totalCapacityKwp,
    totalPotentialKw,
    totalGenerationKw,
    totalCurtailmentKw,
    totalLocalConsumedKw,
    totalExportedKw,
    participatingDemandKw,
    activeSiteCount,
    totalSiteCount: sites.length,
    sites,
    byCategory: Array.from(categoryMap.values()).sort((a, b) => b.capacityKwp - a.capacityKwp),
  };
}

export function computeSiteDailyEnergyKwh(
  allSteps: HourlySimulationStep[],
  buildingId: string
): {
  dailyGenerationKwh: number;
  dailyLocalConsumedKwh: number;
  dailyExportedKwh: number;
} {
  let dailyGenerationKwh = 0;
  let dailyLocalConsumedKwh = 0;
  let dailyExportedKwh = 0;
  for (const st of allSteps.slice(0, 24)) {
    const found = st.distributedPv?.sites.find((s) => s.buildingId === buildingId);
    if (found) {
      dailyGenerationKwh += found.generationKw;
      dailyLocalConsumedKwh += found.localConsumedKw;
      dailyExportedKwh += found.exportedKw;
    }
  }
  return {
    dailyGenerationKwh: Math.round(dailyGenerationKwh * 10) / 10,
    dailyLocalConsumedKwh: Math.round(dailyLocalConsumedKwh * 10) / 10,
    dailyExportedKwh: Math.round(dailyExportedKwh * 10) / 10,
  };
}
