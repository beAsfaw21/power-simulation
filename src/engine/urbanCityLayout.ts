import {
  HourlySimulationStep,
  MicrogridAsset,
} from '../types/microgrid';
import {
  HV_TOWER_SPECS,
  RoadSegmentSpec,
  SITE_DIMENSIONS,
  SITE_ROADS,
  terrainHeightAt,
} from './spatialLayout';

export type UrbanZoneId =
  | 'zone_a_apartments'
  | 'zone_b_realestate'
  | 'zone_c_ordinary'
  | 'zone_d_commercial'
  | 'zone_e_education'
  | 'zone_f_sports_parks'
  | 'zone_g_transit_health';

export type UrbanBuildingCategory =
  | 'apartment_g6'
  | 'apartment_g5'
  | 'apartment_g4'
  | 'apartment_g3'
  | 'villa_3storey'
  | 'villa_2storey'
  | 'duplex_townhouse'
  | 'townhouse_row'
  | 'ordinary_g0'
  | 'ordinary_g1'
  | 'ordinary_mixed'
  | 'supermarket_bank'
  | 'shops_cafe'
  | 'commercial_plaza'
  | 'cultural_worship'
  | 'petrol_station'
  | 'stadium'
  | 'park_recreation'
  | 'university_building'
  | 'school_campus'
  | 'school_pitch'
  | 'daycare'
  | 'clinic_health'
  | 'hotel_restaurant'
  | 'bus_terminal'
  | 'market_hall'
  | 'orthodox_church';

export type UrbanRoofType =
  | 'parapet_slab'
  | 'hipped_corrugated'
  | 'gable_corrugated'
  | 'modern_pitched'
  | 'octagonal_dome';

export interface UrbanBuildingSpec {
  id: string;
  name: string;
  zone: UrbanZoneId;
  category: UrbanBuildingCategory;
  position: [number, number, number];
  footprint: [number, number, number];
  rotationY: number;
  floors: number;
  wallColor: string;
  accentColor: string;
  roofColor: string;
  roofType: UrbanRoofType;
  hasGroundRetail: boolean;
  shopSignText?: string;
  hasCompoundWall: boolean;
  hasParkingApron: boolean;
  gridType: 'conventional';
  feederId: string;
  hasSmartMeter: false;
  hasAiEms: false;
  description: string;
}

export interface ConventionalPoleSpec {
  id: string;
  label: string;
  kind: 'mv_conv_pole' | 'lv_conv_pole';
  position: [number, number, number];
  rotationY: number;
  feederId: string;
  voltageKv: 11 | 0.4;
}

export interface ConventionalTransformerSpec {
  id: string;
  name: string;
  position: [number, number, number];
  rotationY: number;
  ratedKva: number;
  feederId: string;
  servedZoneLabel: string;
  gridType: 'conventional';
  hasSmartMeter: false;
  hasAiEms: false;
  description: string;
}

export interface ConventionalSpanSpec {
  id: string;
  circuitKind: 'mv_3phase' | 'lv_4wire' | 'service_drop';
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromRotY: number;
  toRotY: number;
  sagM: number;
  feederId: string;
}

export interface UrbanRoundaboutSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  outerRadius: number;
  innerRadius: number;
}

export interface PointOfCommonCouplingSpec {
  id: string;
  name: string;
  position: [number, number, number];
  footprint: [number, number, number];
  rotationY: number;
  ratedKva: number;
  utilityFeederId: string;
  microgridFeederId: string;
  description: string;
}

export const PCC_INTERTIE_SPEC: PointOfCommonCouplingSpec = {
  id: 'pcc_microgrid',
  name: 'Point of Common Coupling (PCC · Auto-Recloser & Metering Bay)',
  position: [-87.5, 0, 44],
  footprint: [3.0, 6.2, 3.0],
  rotationY: Math.PI / 2,
  ratedKva: 1250,
  utilityFeederId: 'MV-CITY',
  microgridFeederId: 'MV-F1',
  description:
    'Utility-to-Microgrid Point of Common Coupling (PCC) motorized 11 kV auto-recloser and revenue-metering bay. Connects the proposed intelligent community microgrid to the conventional Adama utility feeder during grid-tied operation and automatically opens to island the microgrid during EEU utility outages.',
};

export const URBAN_ROUNDABOUTS: UrbanRoundaboutSpec[] = [
  {
    id: 'rb_south_gate',
    name: 'South Boulevard Roundabout',
    x: 0,
    z: 104,
    outerRadius: 11.2,
    innerRadius: 5.2,
  },
  {
    id: 'rb_east_gateway',
    name: 'East Kebele Gateway Roundabout',
    x: 124,
    z: 0,
    outerRadius: 10.2,
    innerRadius: 4.8,
  },
];

export const URBAN_BUILDINGS: UrbanBuildingSpec[] = [
  // =========================================================================
  // ZONE A: MODERN G+5 AND G+6 APARTMENT BUILDINGS (Conventional Grid)
  // =========================================================================
  {
    id: 'apt_g6_bole_north',
    name: 'G+6 Mixed-Use Apartment Block A1',
    zone: 'zone_a_apartments',
    category: 'apartment_g6',
    position: [-66, 0, -138],
    footprint: [24, 23.0, 18],
    rotationY: 0,
    floors: 7,
    wallColor: '#EAE2D6',
    accentColor: '#A64B35',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'ADAMA PHARMACY · MINI MART',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+6 (7-storey) reinforced-concrete Ethiopian urban apartment building with ground-floor commercial shops, protruding glass staircase core, stacked balconies, rooftop parapet, and water tanks. Powered via conventional utility feeder.',
  },
  {
    id: 'apt_g5_rift_tower',
    name: 'G+5 Rift Residence Apartment A2',
    zone: 'zone_a_apartments',
    category: 'apartment_g5',
    position: [-26, 0, -138],
    footprint: [24, 19.6, 18],
    rotationY: 0,
    floors: 6,
    wallColor: '#DDD6C7',
    accentColor: '#4A6B61',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'RIFT VALLEY CAFE & BAKERY',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+5 (6-storey) RC urban apartment block with cantilevered side balconies, shaded ground-floor cafe frontage, external stair bay, and conventional analog utility meter panel.',
  },
  {
    id: 'apt_g6_adama_plaza',
    name: 'G+6 Adama Corner Plaza Apartment A3',
    zone: 'zone_a_apartments',
    category: 'apartment_g6',
    position: [24, 0, -138],
    footprint: [24, 23.4, 18],
    rotationY: 0,
    floors: 7,
    wallColor: '#E5D5BA',
    accentColor: '#334155',
    roofColor: '#94A3B8',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'OROMIA COOP BANK · OPTICS',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+6 modern apartment & retail tower facing the North Ring Boulevard with double-height ground bank arcade, recessed loggias, elevator/stair penthouse, and conventional EEU meter room.',
  },
  {
    id: 'apt_g5_oasis_res',
    name: 'G+5 Oasis Condominium A4',
    zone: 'zone_a_apartments',
    category: 'apartment_g5',
    position: [60, 0, -138],
    footprint: [24, 19.6, 18],
    rotationY: 0,
    floors: 6,
    wallColor: '#E3DCD2',
    accentColor: '#9C5A3C',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+5 residential condominium complex with twin vertical stairwells, warm ochre/terracotta plaster bands, paved courtyard parking, and conventional utility supply.',
  },
  {
    id: 'apt_g5_east_heights',
    name: 'G+5 East Heights Condominium A5',
    zone: 'zone_a_apartments',
    category: 'apartment_g5',
    position: [96, 0, -138],
    footprint: [22, 19.6, 18],
    rotationY: 0,
    floors: 6,
    wallColor: '#D6DFD8',
    accentColor: '#475569',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'SOLOMON GROCERY & STATIONERY',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+5 urban condominium building in the northeast apartment district with ground-floor neighborhood retail and conventional utility power.',
  },
  {
    id: 'apt_g6_south_gateway',
    name: 'G+6 South Gateway Apartment A6',
    zone: 'zone_a_apartments',
    category: 'apartment_g6',
    position: [-56, 0, 132],
    footprint: [22, 22.8, 18],
    rotationY: Math.PI,
    floors: 7,
    wallColor: '#EAE0D2',
    accentColor: '#8B4513',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'BOLE CAFE · CLINIC LAB',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+6 residential-commercial apartment tower on the South Gateway Boulevard powered by the conventional 0.4 kV city distribution network.',
  },
  {
    id: 'apt_g5_south_view',
    name: 'G+5 South View Apartment A7',
    zone: 'zone_a_apartments',
    category: 'apartment_g5',
    position: [-26, 0, 132],
    footprint: [24, 19.4, 18],
    rotationY: Math.PI,
    floors: 6,
    wallColor: '#DCE2E6',
    accentColor: '#1E3A5F',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+5 multi-family urban apartment building adjacent to the South Boulevard Roundabout on conventional grid supply.',
  },

  // =========================================================================
  // ZONE B: MODERN REAL-ESTATE HOUSING DEVELOPMENT (Conventional Grid)
  // =========================================================================
  {
    id: 're_villa_corner_1',
    name: 'Sunrise Real-Estate 3-Storey Villa B1',
    zone: 'zone_b_realestate',
    category: 'villa_3storey',
    position: [28, 0, 130],
    footprint: [18, 9.8, 16],
    rotationY: Math.PI,
    floors: 3,
    wallColor: '#F3EFE8',
    accentColor: '#64748B',
    roofColor: '#334155',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Contemporary 3-storey gated Ethiopian real-estate villa with cantilevered terrace, glass/steel balcony railings, paved driveway, landscaped lawn, and conventional wall meter.',
  },
  {
    id: 're_duplex_row_1',
    name: 'Sunrise Semi-Detached Twin Villas B2',
    zone: 'zone_b_realestate',
    category: 'duplex_townhouse',
    position: [56, 0, 130],
    footprint: [20, 8.4, 16],
    rotationY: Math.PI,
    floors: 2,
    wallColor: '#EAE4DA',
    accentColor: '#92400E',
    roofColor: '#7C2D12',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Mirrored semi-detached contemporary real-estate townhouses inside private walled compounds with dual driveways and conventional utility service.',
  },
  {
    id: 're_villa_exec_2',
    name: 'Executive 2-Storey Courtyard Villa B3',
    zone: 'zone_b_realestate',
    category: 'villa_2storey',
    position: [82, 0, 130],
    footprint: [16, 7.2, 16],
    rotationY: Math.PI,
    floors: 2,
    wallColor: '#EDE6D8',
    accentColor: '#4B5563',
    roofColor: '#1E293B',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Modern 2-storey real-estate family home with flat parapet roof, wooden pergola carport, landscaped garden yard, and standard grid supply.',
  },
  {
    id: 're_townhouse_terrace_1',
    name: 'Modern 3-Unit Row Townhouses B4',
    zone: 'zone_b_realestate',
    category: 'townhouse_row',
    position: [106, 0, 130],
    footprint: [18, 9.2, 16],
    rotationY: Math.PI,
    floors: 3,
    wallColor: '#E6E2DC',
    accentColor: '#0F766E',
    roofColor: '#475569',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Three-unit stepped contemporary terrace townhouses with private front yards, upper balconies, and conventional analog utility metering.',
  },
  {
    id: 're_villa_garden_3',
    name: 'East Real-Estate Garden Villa B5',
    zone: 'zone_b_realestate',
    category: 'villa_2storey',
    position: [148, 0, 30],
    footprint: [18, 7.2, 16],
    rotationY: 0,
    floors: 2,
    wallColor: '#F1EBE1',
    accentColor: '#78350F',
    roofColor: '#7C2D12',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Gated 2-storey real-estate villa facing the East Real-Estate Cobblestone Lane with landscaped garden compound and conventional power supply.',
  },
  {
    id: 're_duplex_east_2',
    name: 'East Real-Estate Duplex Homes B6',
    zone: 'zone_b_realestate',
    category: 'duplex_townhouse',
    position: [176, 0, 30],
    footprint: [20, 8.4, 16],
    rotationY: 0,
    floors: 2,
    wallColor: '#E5E7EB',
    accentColor: '#374151',
    roofColor: '#334155',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Pair of semi-detached 2-storey modern residences inside walled compounds on conventional utility power.',
  },
  {
    id: 're_villa_3storey_4',
    name: 'East Real-Estate 3-Storey Villa B7',
    zone: 'zone_b_realestate',
    category: 'villa_3storey',
    position: [148, 0, 78],
    footprint: [18, 9.8, 16],
    rotationY: Math.PI,
    floors: 3,
    wallColor: '#EFE9DE',
    accentColor: '#1E293B',
    roofColor: '#475569',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Modern 3-storey real-estate family residence with double-height entry porch, rooftop water tank, and conventional 0.4 kV grid connection.',
  },
  {
    id: 're_townhouse_east_2',
    name: 'East Real-Estate Terrace Townhouses B8',
    zone: 'zone_b_realestate',
    category: 'townhouse_row',
    position: [176, 0, 78],
    footprint: [20, 9.2, 16],
    rotationY: Math.PI,
    floors: 3,
    wallColor: '#E8E0D5',
    accentColor: '#9A3412',
    roofColor: '#334155',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Contemporary 3-unit real-estate townhouses with gated driveways and conventional utility meters.',
  },

  // =========================================================================
  // ZONE C: ORDINARY ETHIOPIAN RESIDENTIAL NEIGHBORHOOD (Conventional Grid)
  // =========================================================================
  {
    id: 'ord_west_n1',
    name: 'Kebele Family Compound House C1 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [-162, 0, -82],
    footprint: [14, 3.6, 12],
    rotationY: Math.PI / 2,
    floors: 1,
    wallColor: '#D6C4AD',
    accentColor: '#78716C',
    roofColor: '#8B4513',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Single-storey plastered concrete Ethiopian family house with hipped corrugated iron (qorqoro) roof, veranda, courtyard wall, and ordinary wall meter.',
  },
  {
    id: 'ord_west_n2',
    name: 'Two-Storey Neighborhood House C2 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g1',
    position: [-182, 0, -82],
    footprint: [14, 6.2, 12],
    rotationY: Math.PI / 2,
    floors: 2,
    wallColor: '#CBD5E1',
    accentColor: '#475569',
    roofColor: '#475569',
    roofType: 'gable_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Two-storey ordinary concrete residential house with exterior concrete staircase and conventional overhead service drop.',
  },
  {
    id: 'ord_west_n3',
    name: 'Older Plaster Courtyard Home C3 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [-164, 0, -132],
    footprint: [16, 3.8, 14],
    rotationY: 0,
    floors: 1,
    wallColor: '#D4B89B',
    accentColor: '#6B4F3A',
    roofColor: '#9A3412',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Older weathered neighborhood compound residence with metal courtyard gate and corrugated sheet roof.',
  },
  {
    id: 'ord_west_n4',
    name: 'Mixed Residential-Corner Kiosk C4 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_mixed',
    position: [-184, 0, -132],
    footprint: [14, 6.4, 14],
    rotationY: 0,
    floors: 2,
    wallColor: '#DFD2C0',
    accentColor: '#0F766E',
    roofColor: '#334155',
    roofType: 'gable_corrugated',
    hasGroundRetail: true,
    shopSignText: 'SUQ · TELECOM KIOSK',
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Mixed residential-commercial Ethiopian corner building with ground-floor neighborhood suq (kiosk) and family residence upstairs.',
  },
  {
    id: 'ord_west_s1',
    name: 'Ordinary Courtyard House C5 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [-162, 0, 80],
    footprint: [14, 3.8, 12],
    rotationY: Math.PI / 2,
    floors: 1,
    wallColor: '#CBBBA6',
    accentColor: '#57534E',
    roofColor: '#78350F',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Single-storey ordinary neighborhood house on the southwest cobblestone lane served by conventional pole distribution.',
  },
  {
    id: 'ord_west_s2',
    name: 'Family Concrete House C6 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g1',
    position: [-182, 0, 80],
    footprint: [14, 6.4, 12],
    rotationY: Math.PI / 2,
    floors: 2,
    wallColor: '#D9CBB9',
    accentColor: '#1E3A8A',
    roofColor: '#475569',
    roofType: 'gable_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+1 Ethiopian residential house with balcony veranda, external steel gate, and standard analog electricity meter.',
  },
  {
    id: 'ord_west_s3',
    name: 'Southwest Compound Residence C7 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [-164, 0, 130],
    footprint: [16, 3.8, 14],
    rotationY: Math.PI,
    floors: 1,
    wallColor: '#C9C0B5',
    accentColor: '#64748B',
    roofColor: '#6B7280',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Traditional urban compound home with stone masonry plinth and corrugated metal roof.',
  },
  {
    id: 'ord_west_s4',
    name: 'Southwest Two-Storey Home C8 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g1',
    position: [-184, 0, 130],
    footprint: [14, 6.2, 14],
    rotationY: Math.PI,
    floors: 2,
    wallColor: '#E2D4C0',
    accentColor: '#7C2D12',
    roofColor: '#7C2D12',
    roofType: 'gable_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+1 family house on the southwest city block connected to the conventional grid.',
  },
  {
    id: 'ord_ne_1',
    name: 'Northeast Kebele House C9 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [146, 0, -80],
    footprint: [15, 3.8, 13],
    rotationY: 0,
    floors: 1,
    wallColor: '#D6C2AA',
    accentColor: '#78716C',
    roofColor: '#92400E',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Older single-storey plastered family house in the northeast ordinary kebele neighborhood.',
  },
  {
    id: 'ord_ne_2',
    name: 'Northeast Family Residence C10 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g1',
    position: [168, 0, -80],
    footprint: [15, 6.2, 13],
    rotationY: 0,
    floors: 2,
    wallColor: '#CBD5E1',
    accentColor: '#334155',
    roofColor: '#475569',
    roofType: 'gable_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Two-storey ordinary concrete home with corrugated gable roof and conventional wall meter.',
  },
  {
    id: 'ord_ne_3',
    name: 'Northeast Compound Home C11 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [188, 0, -80],
    footprint: [14, 3.8, 13],
    rotationY: 0,
    floors: 1,
    wallColor: '#DECAB2',
    accentColor: '#8B4513',
    roofColor: '#7C2D12',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Compact single-storey compound house with courtyard gate along the northeast laterite lane.',
  },
  {
    id: 'ord_ne_4',
    name: 'East Kebele Mixed Shop-House C12 (G+1)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_mixed',
    position: [146, 0, -34],
    footprint: [15, 6.4, 12],
    rotationY: Math.PI,
    floors: 2,
    wallColor: '#E4D8C8',
    accentColor: '#0369A1',
    roofColor: '#334155',
    roofType: 'gable_corrugated',
    hasGroundRetail: true,
    shopSignText: 'BERBERE MILL · SHIRO',
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Neighborhood grain-shop & residential G+1 building connected to the conventional grid.',
  },
  {
    id: 'ord_ne_5',
    name: 'East Kebele Courtyard House C13 (G+0)',
    zone: 'zone_c_ordinary',
    category: 'ordinary_g0',
    position: [170, 0, -34],
    footprint: [16, 3.8, 12],
    rotationY: Math.PI,
    floors: 1,
    wallColor: '#D4C3AD',
    accentColor: '#57534E',
    roofColor: '#64748B',
    roofType: 'hipped_corrugated',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Ordinary residential compound home in the northeast kebele block.',
  },

  // =========================================================================
  // ZONE D: COMMERCIAL, CIVIC & CULTURAL CORRIDORS (Conventional Grid)
  // =========================================================================
  {
    id: 'com_bank_supermarket',
    name: 'Abay Supermarket & Commercial Bank (G+2)',
    zone: 'zone_d_commercial',
    category: 'supermarket_bank',
    position: [-168, 0, -24],
    footprint: [22, 10.5, 15],
    rotationY: Math.PI / 2,
    floors: 3,
    wallColor: '#E8E4DC',
    accentColor: '#1E40AF',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'ABAY SUPERMARKET & BANK',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Three-storey neighborhood commercial center housing a ground-floor supermarket, bank branch with ATM portico, offices above, customer parking apron, and conventional utility connection.',
  },
  {
    id: 'com_shops_cafe_west',
    name: 'West Avenue Shops, Pharmacy & Cafe Row (G+1)',
    zone: 'zone_d_commercial',
    category: 'shops_cafe',
    position: [-168, 0, 24],
    footprint: [22, 7.2, 15],
    rotationY: Math.PI / 2,
    floors: 2,
    wallColor: '#EFE4D4',
    accentColor: '#0F766E',
    roofColor: '#7C2D12',
    roofType: 'modern_pitched',
    hasGroundRetail: true,
    shopSignText: 'PHARMACY · BUNA CAFE · GROCERY',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-W1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+1 commercial street row with pharmacy, Ethiopian coffee shop with shaded sidewalk terrace, grocery market, and conventional analog utility service.',
  },
  {
    id: 'com_east_plaza',
    name: 'East Kebele Commercial Plaza & Bakery (G+2)',
    zone: 'zone_d_commercial',
    category: 'commercial_plaza',
    position: [158, 0, -14],
    footprint: [24, 9.8, 11],
    rotationY: 0,
    floors: 3,
    wallColor: '#E5DDD0',
    accentColor: '#B45309',
    roofColor: '#475569',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'ADAMA HARDWARE · BAKERY · TAILOR',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Three-storey commercial building along the East Kebele Gateway with shaded colonnade shops, offices/apartments above, and conventional grid connection.',
  },
  {
    id: 'civic_cultural_hall',
    name: 'Ethiopian Cultural & Worship Hall Compound',
    zone: 'zone_d_commercial',
    category: 'cultural_worship',
    position: [156, 0, -138],
    footprint: [24, 11.5, 20],
    rotationY: 0,
    floors: 2,
    wallColor: '#F2ECE1',
    accentColor: '#92400E',
    roofColor: '#B45309',
    roofType: 'octagonal_dome',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-A2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Traditional Ethiopian octagonal-domed cultural & worship hall inside a walled landscaped stone-coping compound with arched windows and conventional grid service.',
  },
  {
    id: 'com_se_arcade',
    name: 'Southeast Neighborhood Shops & Cafe Arcade (G+1)',
    zone: 'zone_d_commercial',
    category: 'shops_cafe',
    position: [158, 0, 130],
    footprint: [24, 7.6, 16],
    rotationY: Math.PI,
    floors: 2,
    wallColor: '#EAE0D0',
    accentColor: '#1D4ED8',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'SUNRISE MINI MARKET · RESTAURANT',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+1 commercial retail arcade serving the Sunrise Real-Estate and East residential blocks on conventional utility power.',
  },
  {
    id: 'com_petrol_station',
    name: 'Adama Boulevard Fuel & Service Station',
    zone: 'zone_d_commercial',
    category: 'petrol_station',
    position: [-81, 0, 125],
    footprint: [18, 5.4, 18],
    rotationY: Math.PI,
    floors: 1,
    wallColor: '#F1F5F9',
    accentColor: '#DC2626',
    roofColor: '#1E3A8A',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'ADAMA ENERGY FUEL · MART',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-B1',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Roadside fuel and service station along South Boulevard featuring illuminated cantilevered pump canopy, fuel dispenser islands, convenience kiosk, price totem, and conventional utility supply.',
  },

  // =========================================================================
  // ZONE E: ADAMA UNIVERSITY CAMPUS, SCHOOLS & DAYCARE (Conventional Grid)
  // =========================================================================
  {
    id: 'edu_university_halls_w',
    name: 'Adama University Engineering Lecture Halls (G+2)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [167, 0, -217],
    footprint: [48, 12.0, 26],
    rotationY: 0,
    floors: 3,
    wallColor: '#EAE4D8',
    accentColor: '#0F766E',
    roofColor: '#475569',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    shopSignText: 'ENGINEERING LECTURE HALLS',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Stepped three-storey university engineering lecture hall complex with amphitheater auditorium wings, colonnaded concrete porch, south-facing shed roof PV arrays, and conventional utility service.',
  },
  {
    id: 'edu_university_faculty',
    name: 'Adama University Faculty & Computing Block (G+4)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [162, 0, -181],
    footprint: [34, 15.5, 22],
    rotationY: 0,
    floors: 5,
    wallColor: '#EDE7DB',
    accentColor: '#1E40AF',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    shopSignText: 'FACULTY OF COMPUTING & CIVIL ENG',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Five-storey academic faculty office and computing wing with sun-shading concrete louvers, exterior stairwell core, rooftop water tanks, and conventional EEU distribution.',
  },
  {
    id: 'edu_university_cafeteria',
    name: 'Adama University Student Commons & Cafeteria (G+1)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [222, 0, -221],
    footprint: [22, 7.5, 22],
    rotationY: 0,
    floors: 2,
    wallColor: '#F3EAD9',
    accentColor: '#D97706',
    roofColor: '#475569',
    roofType: 'modern_pitched',
    hasGroundRetail: true,
    shopSignText: 'STUDENT COMMONS · DINING HALL',
    hasCompoundWall: false,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Two-storey student union and cafeteria pavilion with shaded pergola courtyard terrace, glazed dining hall, and conventional grid supply.',
  },
  {
    id: 'edu_university_library',
    name: 'Adama University Central Library & Rotunda (G+4)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [258, 0, -221],
    footprint: [38, 18.0, 28],
    rotationY: 0,
    floors: 5,
    wallColor: '#EFECE6',
    accentColor: '#1E3A8A',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    shopSignText: 'ADAMA UNIVERSITY · CENTRAL LIBRARY',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Flagship five-storey university library featuring a glazed cylindrical reading rotunda, shaded louvered colonnade, tilted rooftop solar PV arrays, and conventional grid service.',
  },
  {
    id: 'edu_university_admin',
    name: 'Adama University Administration & Senate Building (G+3)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [226, 0, -182],
    footprint: [26, 14.5, 22],
    rotationY: 0,
    floors: 4,
    wallColor: '#F2ECE1',
    accentColor: '#0F766E',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    shopSignText: 'ADMINISTRATION & SENATE',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Four-storey university administration and senate headquarters facing the main campus entrance gate with grand stone portico, rooftop solar PV array, and conventional utility supply.',
  },
  {
    id: 'edu_university_labs_e',
    name: 'Adama University Engineering & Science Laboratories (G+2)',
    zone: 'zone_e_education',
    category: 'university_building',
    position: [288, 0, -182],
    footprint: [30, 12.5, 24],
    rotationY: 0,
    floors: 3,
    wallColor: '#E5E0D5',
    accentColor: '#9A3412',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    shopSignText: 'ENGINEERING & SCIENCE LABS',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-UNI',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Clerestory-lit engineering and applied science laboratory complex with rooftop HVAC chillers, outdoor equipment yard, rooftop solar PV arrays, and conventional distribution connection.',
  },
  {
    id: 'edu_primary_secondary_school',
    name: 'Adama Model Primary & Secondary School (G+1)',
    zone: 'zone_e_education',
    category: 'school_campus',
    position: [38, 0, -186],
    footprint: [54, 7.6, 28],
    rotationY: 0,
    floors: 2,
    wallColor: '#F3EAD8',
    accentColor: '#1D4ED8',
    roofColor: '#9A3412',
    roofType: 'gable_corrugated',
    hasGroundRetail: false,
    shopSignText: 'ADAMA MODEL SECONDARY SCHOOL',
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-SCH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Two-storey L-wing public school compound featuring classroom veranda corridors, central assembly courtyard with Ethiopian flagpole, and conventional power supply.',
  },
  {
    id: 'edu_school_sports_field',
    name: 'Adama School Football Field & Athletics Track',
    zone: 'zone_e_education',
    category: 'school_pitch',
    position: [-28, 0, -186],
    footprint: [54, 3.2, 28],
    rotationY: 0,
    floors: 1,
    wallColor: '#3F6E38',
    accentColor: '#D97706',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-SCH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Walled neighborhood school sports pitch with marked grass field, goalposts, athletics lane, and spectator bench.',
  },
  {
    id: 'edu_daycare_kg',
    name: 'Bright-Start Daycare & Kindergarten',
    zone: 'zone_e_education',
    category: 'daycare',
    position: [36, 0, 171],
    footprint: [30, 5.2, 22],
    rotationY: Math.PI,
    floors: 1,
    wallColor: '#FEF3C7',
    accentColor: '#E11D48',
    roofColor: '#0284C7',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    shopSignText: 'BRIGHT-START KINDERGARTEN',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Colorful single-storey early-childhood kindergarten with playful multi-tone facades, fenced outdoor playground (slides, swings, sandbox), and conventional utility supply.',
  },

  // =========================================================================
  // ZONE F: ADAMA STADIUM & RIFT-VALLEY PUBLIC PARKS (Conventional Grid)
  // =========================================================================
  {
    id: 'civic_adama_stadium',
    name: 'Adama Municipal Football Stadium',
    zone: 'zone_f_sports_parks',
    category: 'stadium',
    position: [260, 0, -56],
    footprint: [86, 17.0, 68],
    rotationY: 0,
    floors: 3,
    wallColor: '#E2E8F0',
    accentColor: '#047857',
    roofColor: '#1E293B',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    shopSignText: 'ADAMA MUNICIPAL STADIUM',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STADIUM',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Adama Stadium-inspired municipal football arena featuring full grass pitch with touchlines and goalposts, tiered concrete spectator stands, cantilevered VIP west roof canopy, 4 floodlight towers, and conventional utility supply.',
  },
  {
    id: 'civic_neighborhood_park',
    name: 'Adama Rift-Valley Public Park & Futsal Court',
    zone: 'zone_f_sports_parks',
    category: 'park_recreation',
    position: [258, 0, 44],
    footprint: [78, 5.5, 56],
    rotationY: 0,
    floors: 1,
    wallColor: '#4D7C40',
    accentColor: '#B45309',
    roofColor: '#0F766E',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-STADIUM',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Landscaped urban public park with paved radial walkways, central fountain plaza, children playground, mini neighborhood futsal pitch, café pavilion, and acacia shade groves.',
  },

  // =========================================================================
  // ZONE G: TRANSIT TERMINAL, CLINIC, MARKET, HOTEL & ORTHODOX CHURCH
  // =========================================================================
  {
    id: 'com_central_bus_terminal',
    name: 'Adama Central Bus & Taxi Terminal (Menahariya)',
    zone: 'zone_g_transit_health',
    category: 'bus_terminal',
    position: [-44, 0, 171],
    footprint: [46, 6.5, 24],
    rotationY: Math.PI,
    floors: 1,
    wallColor: '#E5E7EB',
    accentColor: '#0369A1',
    roofColor: '#1E3A8A',
    roofType: 'modern_pitched',
    hasGroundRetail: true,
    shopSignText: 'ADAMA MENAHARIYA · TRANSIT',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Regional bus and minibus taxi terminal with cantilevered boarding canopy, ticket office building, multiple bus bays with parked city coaches and blue minibuses, and conventional grid service.',
  },
  {
    id: 'com_adama_grand_hotel',
    name: 'Adama Rift Grand Hotel & Rooftop Cafe (G+4)',
    zone: 'zone_g_transit_health',
    category: 'hotel_restaurant',
    position: [-162, 0, 171],
    footprint: [28, 17.0, 22],
    rotationY: Math.PI,
    floors: 5,
    wallColor: '#F3EBDD',
    accentColor: '#B45309',
    roofColor: '#334155',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'RIFT GRAND HOTEL · BUNA TERRACE',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Five-storey urban hotel and restaurant featuring shaded street-level terrace seating, glass lobby porte-cochere, guest balconies, rooftop lounge pergola, and conventional utility supply.',
  },
  {
    id: 'health_adama_clinic_pharmacy',
    name: 'Adama General Clinic & Community Pharmacy (G+1)',
    zone: 'zone_g_transit_health',
    category: 'clinic_health',
    position: [-242, 0, -112],
    footprint: [34, 7.6, 26],
    rotationY: Math.PI / 2,
    floors: 2,
    wallColor: '#F8FAFC',
    accentColor: '#0D9488',
    roofColor: '#475569',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'ADAMA GENERAL CLINIC · PHARMACY',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-W2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Two-storey neighborhood clinic and attached pharmacy outside the microgrid boundary, with emergency ambulance bay, red medical cross emblem, and conventional grid connection (no microgrid backup).',
  },
  {
    id: 'com_west_gebeya_market',
    name: 'Adama Gebeya Covered Market & Shopping Center',
    zone: 'zone_d_commercial',
    category: 'market_hall',
    position: [-242, 0, -34],
    footprint: [34, 7.0, 32],
    rotationY: Math.PI / 2,
    floors: 1,
    wallColor: '#EFE3D0',
    accentColor: '#C2410C',
    roofColor: '#7C2D12',
    roofType: 'gable_corrugated',
    hasGroundRetail: true,
    shopSignText: 'ADAMA GEBEYA · CENTRAL MARKET',
    hasCompoundWall: false,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-W2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Bustling Ethiopian covered market hall and surrounding merchant stalls with corrugated clerestory roof, colorful vendor awnings, produce crates, and conventional EEU power.',
  },
  {
    id: 'civic_orthodox_church',
    name: 'St. Gabriel Ethiopian Orthodox Church Compound',
    zone: 'zone_d_commercial',
    category: 'orthodox_church',
    position: [-242, 0, 48],
    footprint: [30, 16.0, 28],
    rotationY: Math.PI / 2,
    floors: 2,
    wallColor: '#F6F2E9',
    accentColor: '#B45309',
    roofColor: '#0F766E',
    roofType: 'octagonal_dome',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: false,
    gridType: 'conventional',
    feederId: 'LV-CITY-W2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Traditional octagonal-plan Ethiopian Orthodox church sanctuary with stepped stone plinth, arched windows, gilded cross finial, bell tower, and walled landscaped churchyard.',
  },

  // =========================================================================
  // OUTER DISTRICT HERO APARTMENTS (G+3 & G+4) & VILLAS
  // =========================================================================
  {
    id: 'apt_g4_stadium_north',
    name: 'G+4 Stadium View Residence Apartment A8',
    zone: 'zone_a_apartments',
    category: 'apartment_g4',
    position: [256, 0, -124],
    footprint: [32, 16.5, 22],
    rotationY: 0,
    floors: 5,
    wallColor: '#E5DDD0',
    accentColor: '#0F766E',
    roofColor: '#94A3B8',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'STADIUM CAFE · SPORTS MART',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STADIUM',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+4 modern apartment complex north of Adama Stadium with ground-floor sports cafe and conventional EEU supply.',
  },
  {
    id: 'apt_g3_north_schoolview',
    name: 'G+3 Schoolview Condominium A9',
    zone: 'zone_a_apartments',
    category: 'apartment_g3',
    position: [92, 0, -186],
    footprint: [26, 13.5, 22],
    rotationY: 0,
    floors: 4,
    wallColor: '#DCE2E6',
    accentColor: '#9A3412',
    roofColor: '#64748B',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-SCH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Four-storey residential condominium east of Adama Model School with stacked balconies and conventional utility meter.',
  },
  {
    id: 'apt_g4_south_parkview',
    name: 'G+4 South Boulevard Apartment A10',
    zone: 'zone_a_apartments',
    category: 'apartment_g4',
    position: [106, 0, 171],
    footprint: [30, 16.5, 22],
    rotationY: Math.PI,
    floors: 5,
    wallColor: '#EAE0D2',
    accentColor: '#1D4ED8',
    roofColor: '#CBD5E1',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'MENAHARIYA PHARMACY · BAKERY',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+4 mixed-use residential apartment building on the South Transit Boulevard served by conventional power.',
  },
  {
    id: 'apt_g3_east_gateway',
    name: 'G+3 East Gateway Residence A11',
    zone: 'zone_a_apartments',
    category: 'apartment_g3',
    position: [164, 0, 171],
    footprint: [28, 13.5, 22],
    rotationY: Math.PI,
    floors: 4,
    wallColor: '#E3DCD2',
    accentColor: '#4A6B61',
    roofColor: '#94A3B8',
    roofType: 'parapet_slab',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STH',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Four-storey urban apartment building in the southeast district powered by the conventional EEU grid.',
  },
  {
    id: 'apt_g3_west_heights',
    name: 'G+3 West Heights Condominium A12',
    zone: 'zone_a_apartments',
    category: 'apartment_g3',
    position: [-242, 0, 114],
    footprint: [28, 13.5, 22],
    rotationY: Math.PI / 2,
    floors: 4,
    wallColor: '#E6DDD0',
    accentColor: '#7C2D12',
    roofColor: '#64748B',
    roofType: 'parapet_slab',
    hasGroundRetail: true,
    shopSignText: 'WEST KIOSK · TAILOR',
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-W2',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'G+3 apartment building on the outer west residential corridor with conventional utility metering.',
  },
  {
    id: 're_villa_stadium_view',
    name: 'East Parkview 3-Storey Real-Estate Villa B9',
    zone: 'zone_b_realestate',
    category: 'villa_3storey',
    position: [246, 0, 112],
    footprint: [24, 10.5, 20],
    rotationY: Math.PI,
    floors: 3,
    wallColor: '#F3EFE8',
    accentColor: '#0F766E',
    roofColor: '#334155',
    roofType: 'modern_pitched',
    hasGroundRetail: false,
    hasCompoundWall: true,
    hasParkingApron: true,
    gridType: 'conventional',
    feederId: 'LV-CITY-STADIUM',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Gated 3-storey contemporary villa overlooking the Rift-Valley Public Park on conventional utility service.',
  },
];

// =========================================================================
// CONVENTIONAL CITY UTILITY INFRASTRUCTURE (Taps UPSTREAM of Microgrid PCC)
// =========================================================================
export const CONVENTIONAL_TRANSFORMERS: ConventionalTransformerSpec[] = [
  {
    id: 'tx_conv_apt_north',
    name: 'Conventional Pole Tx C1 · North Apartments (160 kVA)',
    position: [8, 0, -118.5],
    rotationY: 0,
    ratedKva: 160,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone A North Apartments (A1–A3)',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional H-pole 11/0.4 kV utility transformer serving Zone A North Apartments. De-energizes during EEU utility outages (no microgrid islanding).',
  },
  {
    id: 'tx_conv_apt_east',
    name: 'Conventional Pole Tx C2 · NE Apartments & Hall (160 kVA)',
    position: [78, 0, -118.5],
    rotationY: 0,
    ratedKva: 160,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone A NE Apartments (A4–A5) & Cultural Hall',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV pole-mounted transformer supplying northeast condominiums and cultural hall.',
  },
  {
    id: 'tx_conv_west_comm',
    name: 'Conventional Pole Tx C3 · West Commercial & Kebele (100 kVA)',
    position: [-152.5, 0, -8],
    rotationY: Math.PI / 2,
    ratedKva: 100,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone C West Ordinary Homes & Zone D Bank/Shops',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV pole-mounted utility transformer supplying the western commercial corridor and ordinary residential homes.',
  },
  {
    id: 'tx_conv_re_south',
    name: 'Conventional Pole Tx C4 · South Apartments & Estate (160 kVA)',
    position: [12, 0, 110.5],
    rotationY: Math.PI,
    ratedKva: 160,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone A South Apartments & Zone B Real-Estate Villas',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV pole-mounted transformer feeding south boulevard apartments and the Sunrise Real-Estate villas.',
  },
  {
    id: 'tx_conv_east_estate',
    name: 'Conventional Pole Tx C5 · East Real-Estate & Kebele (100 kVA)',
    position: [131, 0, 14],
    rotationY: -Math.PI / 2,
    ratedKva: 100,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone B East Villas, Zone C East & Commercial Plaza',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV utility pole transformer serving the eastern real-estate enclave, kebele homes, and commercial plaza.',
  },
  {
    id: 'tx_conv_stadium_park',
    name: 'Conventional Pole Tx C6 · Adama Stadium & Public Park (315 kVA)',
    position: [211.5, 0, -14],
    rotationY: -Math.PI / 2,
    ratedKva: 315,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone F Adama Stadium, Public Park & East Condos',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV utility pole transformer serving Adama Municipal Stadium floodlights, public park, and adjacent east apartments.',
  },
  {
    id: 'tx_conv_university',
    name: 'Conventional Pole Tx C7 · Adama University Campus (315 kVA)',
    position: [211.5, 0, -162],
    rotationY: -Math.PI / 2,
    ratedKva: 315,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone E Adama University Library, Lecture Halls & Labs',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV utility distribution transformer serving the Adama University campus buildings outside the community microgrid.',
  },
  {
    id: 'tx_conv_school_north',
    name: 'Conventional Pole Tx C8 · North Schools & Homes (160 kVA)',
    position: [74, 0, -162],
    rotationY: 0,
    ratedKva: 160,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone E Model School, Pitch & North Condos',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV pole-mounted transformer feeding the northern primary/secondary school campus and G+3 condos.',
  },
  {
    id: 'tx_conv_west_clinic_market',
    name: 'Conventional Pole Tx C9 · West Clinic, Gebeya & Church (200 kVA)',
    position: [-212.5, 0, -14],
    rotationY: Math.PI / 2,
    ratedKva: 200,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone G Clinic/Pharmacy, West Gebeya Market & St. Gabriel Church',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV utility pole transformer feeding the outer west health clinic, covered market, Orthodox church, and outer west condos.',
  },
  {
    id: 'tx_conv_south_terminal',
    name: 'Conventional Pole Tx C10 · Bus Terminal, Hotel & Daycare (250 kVA)',
    position: [10, 0, 155.5],
    rotationY: Math.PI,
    ratedKva: 250,
    feederId: 'MV-CITY',
    servedZoneLabel: 'Zone G Menahariya Bus Terminal, Grand Hotel & Kindergarten',
    gridType: 'conventional',
    hasSmartMeter: false,
    hasAiEms: false,
    description:
      'Conventional 11/0.4 kV pole-mounted utility transformer serving the south transit hub, Rift Grand Hotel, daycare, and outer south condos.',
  },
];

export const CONVENTIONAL_POLES: ConventionalPoleSpec[] = [
  // Conventional 11 kV City Branch tapping from mv_p01 ([-92, 0, 44]) UPSTREAM of PCC ([-83.5, 0, 44])
  { id: 'conv_mv_w1', label: 'CONV-MV-W1', kind: 'mv_conv_pole', position: [-92, 0, 72], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w2', label: 'CONV-MV-W2', kind: 'mv_conv_pole', position: [-92, 0, 96], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w3', label: 'CONV-MV-W3', kind: 'mv_conv_pole', position: [-140.5, 0, 96], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w4', label: 'CONV-MV-W4', kind: 'mv_conv_pole', position: [-140.5, 0, 48], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w5', label: 'CONV-MV-W5', kind: 'mv_conv_pole', position: [-140.5, 0, -8], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w6', label: 'CONV-MV-W6', kind: 'mv_conv_pole', position: [-140.5, 0, -64], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_w7', label: 'CONV-MV-W7', kind: 'mv_conv_pole', position: [-140.5, 0, -118.5], rotationY: Math.PI / 4, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n1', label: 'CONV-MV-N1', kind: 'mv_conv_pole', position: [-88, 0, -118.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n2', label: 'CONV-MV-N2', kind: 'mv_conv_pole', position: [-42, 0, -118.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n3', label: 'CONV-MV-N3', kind: 'mv_conv_pole', position: [8, 0, -118.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n4', label: 'CONV-MV-N4', kind: 'mv_conv_pole', position: [44, 0, -118.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n5', label: 'CONV-MV-N5', kind: 'mv_conv_pole', position: [78, 0, -118.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_n6', label: 'CONV-MV-N6', kind: 'mv_conv_pole', position: [131, 0, -118.5], rotationY: -Math.PI / 4, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_e1', label: 'CONV-MV-E1', kind: 'mv_conv_pole', position: [131, 0, -64], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_e2', label: 'CONV-MV-E2', kind: 'mv_conv_pole', position: [131, 0, -16], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_e3', label: 'CONV-MV-E3', kind: 'mv_conv_pole', position: [131, 0, 14], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_s1', label: 'CONV-MV-S1', kind: 'mv_conv_pole', position: [-42, 0, 110.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_s2', label: 'CONV-MV-S2', kind: 'mv_conv_pole', position: [12, 0, 110.5], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },

  // Conventional 0.4 kV LV Distribution Poles serving Zones A–D buildings
  { id: 'conv_lv_a1', label: 'CONV-LV-A1', kind: 'lv_conv_pole', position: [-66, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A1', voltageKv: 0.4 },
  { id: 'conv_lv_a2', label: 'CONV-LV-A2', kind: 'lv_conv_pole', position: [-26, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A1', voltageKv: 0.4 },
  { id: 'conv_lv_a3', label: 'CONV-LV-A3', kind: 'lv_conv_pole', position: [24, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A1', voltageKv: 0.4 },
  { id: 'conv_lv_a4', label: 'CONV-LV-A4', kind: 'lv_conv_pole', position: [60, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A2', voltageKv: 0.4 },
  { id: 'conv_lv_a5', label: 'CONV-LV-A5', kind: 'lv_conv_pole', position: [96, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A2', voltageKv: 0.4 },
  { id: 'conv_lv_a6', label: 'CONV-LV-A6', kind: 'lv_conv_pole', position: [152, 0, -120.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-A2', voltageKv: 0.4 },

  { id: 'conv_lv_w1', label: 'CONV-LV-W1', kind: 'lv_conv_pole', position: [-152.5, 0, -24], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },
  { id: 'conv_lv_w2', label: 'CONV-LV-W2', kind: 'lv_conv_pole', position: [-152.5, 0, -68], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },
  { id: 'conv_lv_w3', label: 'CONV-LV-W3', kind: 'lv_conv_pole', position: [-152.5, 0, -118], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },
  { id: 'conv_lv_w4', label: 'CONV-LV-W4', kind: 'lv_conv_pole', position: [-152.5, 0, 24], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },
  { id: 'conv_lv_w5', label: 'CONV-LV-W5', kind: 'lv_conv_pole', position: [-152.5, 0, 74], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },
  { id: 'conv_lv_w6', label: 'CONV-LV-W6', kind: 'lv_conv_pole', position: [-152.5, 0, 118], rotationY: 0, feederId: 'LV-CITY-W1', voltageKv: 0.4 },

  { id: 'conv_lv_b0', label: 'CONV-LV-B0', kind: 'lv_conv_pole', position: [-81, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b1', label: 'CONV-LV-B1', kind: 'lv_conv_pole', position: [-60, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b2', label: 'CONV-LV-B2', kind: 'lv_conv_pole', position: [-26, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b3', label: 'CONV-LV-B3', kind: 'lv_conv_pole', position: [28, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b4', label: 'CONV-LV-B4', kind: 'lv_conv_pole', position: [56, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b5', label: 'CONV-LV-B5', kind: 'lv_conv_pole', position: [82, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },
  { id: 'conv_lv_b6', label: 'CONV-LV-B6', kind: 'lv_conv_pole', position: [99, 0, 112], rotationY: Math.PI / 2, feederId: 'LV-CITY-B1', voltageKv: 0.4 },

  { id: 'conv_lv_e1', label: 'CONV-LV-E1', kind: 'lv_conv_pole', position: [133, 0, -14], rotationY: 0, feederId: 'LV-CITY-B2', voltageKv: 0.4 },
  { id: 'conv_lv_e2', label: 'CONV-LV-E2', kind: 'lv_conv_pole', position: [133, 0, -42], rotationY: 0, feederId: 'LV-CITY-B2', voltageKv: 0.4 },
  { id: 'conv_lv_e3', label: 'CONV-LV-E3', kind: 'lv_conv_pole', position: [133, 0, -78], rotationY: 0, feederId: 'LV-CITY-B2', voltageKv: 0.4 },
  { id: 'conv_lv_e4', label: 'CONV-LV-E4', kind: 'lv_conv_pole', position: [133, 0, 48], rotationY: 0, feederId: 'LV-CITY-B2', voltageKv: 0.4 },
  { id: 'conv_lv_e5', label: 'CONV-LV-E5', kind: 'lv_conv_pole', position: [162, 0, 48], rotationY: Math.PI / 2, feederId: 'LV-CITY-B2', voltageKv: 0.4 },
  { id: 'conv_lv_e6', label: 'CONV-LV-E6', kind: 'lv_conv_pole', position: [133, 0, 114], rotationY: 0, feederId: 'LV-CITY-B2', voltageKv: 0.4 },

  // Outer Civic, University, Stadium, West Market/Clinic & South Transit MV/LV Poles
  { id: 'conv_mv_oe0', label: 'CONV-MV-OE0', kind: 'mv_conv_pole', position: [188, 0, -14], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_oe1', label: 'CONV-MV-OE1', kind: 'mv_conv_pole', position: [211.5, 0, -14], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_oe2', label: 'CONV-MV-OE2', kind: 'mv_conv_pole', position: [211.5, 0, -88], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_oe3', label: 'CONV-MV-OE3', kind: 'mv_conv_pole', position: [211.5, 0, -162], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_sch1', label: 'CONV-MV-SCH1', kind: 'mv_conv_pole', position: [74, 0, -162], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },

  { id: 'conv_mv_ow0', label: 'CONV-MV-OW0', kind: 'mv_conv_pole', position: [-186, 0, -8], rotationY: Math.PI / 2, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_ow1', label: 'CONV-MV-OW1', kind: 'mv_conv_pole', position: [-212.5, 0, -14], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_sth1', label: 'CONV-MV-STH1', kind: 'mv_conv_pole', position: [10, 0, 138], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },
  { id: 'conv_mv_sth2', label: 'CONV-MV-STH2', kind: 'mv_conv_pole', position: [10, 0, 155.5], rotationY: 0, feederId: 'MV-CITY', voltageKv: 11 },

  { id: 'conv_lv_st1', label: 'CONV-LV-ST1', kind: 'lv_conv_pole', position: [211.5, 0, -56], rotationY: 0, feederId: 'LV-CITY-STADIUM', voltageKv: 0.4 },
  { id: 'conv_lv_st2', label: 'CONV-LV-ST2', kind: 'lv_conv_pole', position: [211.5, 0, -124], rotationY: 0, feederId: 'LV-CITY-STADIUM', voltageKv: 0.4 },
  { id: 'conv_lv_pk1', label: 'CONV-LV-PK1', kind: 'lv_conv_pole', position: [211.5, 0, 44], rotationY: 0, feederId: 'LV-CITY-STADIUM', voltageKv: 0.4 },
  { id: 'conv_lv_ev1', label: 'CONV-LV-EV1', kind: 'lv_conv_pole', position: [211.5, 0, 112], rotationY: 0, feederId: 'LV-CITY-STADIUM', voltageKv: 0.4 },

  { id: 'conv_lv_uni1', label: 'CONV-LV-UNI1', kind: 'lv_conv_pole', position: [168, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-UNI', voltageKv: 0.4 },
  { id: 'conv_lv_uni2', label: 'CONV-LV-UNI2', kind: 'lv_conv_pole', position: [240, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-UNI', voltageKv: 0.4 },
  { id: 'conv_lv_uni3', label: 'CONV-LV-UNI3', kind: 'lv_conv_pole', position: [286, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-UNI', voltageKv: 0.4 },

  { id: 'conv_lv_sch1', label: 'CONV-LV-SCH1', kind: 'lv_conv_pole', position: [38, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-SCH', voltageKv: 0.4 },
  { id: 'conv_lv_sch2', label: 'CONV-LV-SCH2', kind: 'lv_conv_pole', position: [-28, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-SCH', voltageKv: 0.4 },
  { id: 'conv_lv_sch3', label: 'CONV-LV-SCH3', kind: 'lv_conv_pole', position: [92, 0, -162], rotationY: Math.PI / 2, feederId: 'LV-CITY-SCH', voltageKv: 0.4 },

  { id: 'conv_lv_w2a', label: 'CONV-LV-W2A', kind: 'lv_conv_pole', position: [-212.5, 0, -112], rotationY: 0, feederId: 'LV-CITY-W2', voltageKv: 0.4 },
  { id: 'conv_lv_w2b', label: 'CONV-LV-W2B', kind: 'lv_conv_pole', position: [-212.5, 0, -34], rotationY: 0, feederId: 'LV-CITY-W2', voltageKv: 0.4 },
  { id: 'conv_lv_w2c', label: 'CONV-LV-W2C', kind: 'lv_conv_pole', position: [-212.5, 0, 48], rotationY: 0, feederId: 'LV-CITY-W2', voltageKv: 0.4 },
  { id: 'conv_lv_w2d', label: 'CONV-LV-W2D', kind: 'lv_conv_pole', position: [-212.5, 0, 114], rotationY: 0, feederId: 'LV-CITY-W2', voltageKv: 0.4 },

  { id: 'conv_lv_sth1', label: 'CONV-LV-STH1', kind: 'lv_conv_pole', position: [-44, 0, 155.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-STH', voltageKv: 0.4 },
  { id: 'conv_lv_sth2', label: 'CONV-LV-STH2', kind: 'lv_conv_pole', position: [-162, 0, 155.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-STH', voltageKv: 0.4 },
  { id: 'conv_lv_sth3', label: 'CONV-LV-STH3', kind: 'lv_conv_pole', position: [36, 0, 155.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-STH', voltageKv: 0.4 },
  { id: 'conv_lv_sth4', label: 'CONV-LV-STH4', kind: 'lv_conv_pole', position: [106, 0, 155.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-STH', voltageKv: 0.4 },
  { id: 'conv_lv_sth5', label: 'CONV-LV-STH5', kind: 'lv_conv_pole', position: [164, 0, 155.5], rotationY: Math.PI / 2, feederId: 'LV-CITY-STH', voltageKv: 0.4 },
];

export const CONVENTIONAL_SPANS: ConventionalSpanSpec[] = (() => {
  const poleById = new Map(CONVENTIONAL_POLES.map((p) => [p.id, p]));
  const spans: ConventionalSpanSpec[] = [];

  const addMv = (id: string, a: [number, number, number], aRot: number, b: [number, number, number], bRot: number) => {
    const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
    spans.push({
      id,
      circuitKind: 'mv_3phase',
      fromPos: a,
      toPos: b,
      fromRotY: aRot,
      toRotY: bRot,
      sagM: Math.max(0.28, dist * 0.015),
      feederId: 'MV-CITY',
    });
  };

  // Utility tap from mv_p01 ([-92, 0, 44]) UPSTREAM of PCC ([-83.5, 0, 44])
  const mvChain = [
    { pos: [-92, 0, 44] as [number, number, number], rot: Math.PI / 2 },
    ...['conv_mv_w1', 'conv_mv_w2', 'conv_mv_w3', 'conv_mv_w4', 'conv_mv_w5', 'conv_mv_w6', 'conv_mv_w7',
        'conv_mv_n1', 'conv_mv_n2', 'conv_mv_n3', 'conv_mv_n4', 'conv_mv_n5', 'conv_mv_n6',
        'conv_mv_e1', 'conv_mv_e2', 'conv_mv_e3'].map((id) => {
      const p = poleById.get(id)!;
      return { pos: p.position, rot: p.rotationY };
    }),
  ];
  for (let i = 0; i < mvChain.length - 1; i++) {
    addMv(`conv_seg_mv_${i + 1}`, mvChain[i].pos, mvChain[i].rot, mvChain[i + 1].pos, mvChain[i + 1].rot);
  }
  // South Boulevard MV spur from conv_mv_w2 -> conv_mv_s1 -> conv_mv_s2 -> South Transit spur
  const w2 = poleById.get('conv_mv_w2')!;
  const s1 = poleById.get('conv_mv_s1')!;
  const s2 = poleById.get('conv_mv_s2')!;
  const sth1 = poleById.get('conv_mv_sth1')!;
  const sth2 = poleById.get('conv_mv_sth2')!;
  addMv('conv_seg_mv_s1', w2.position, w2.rotationY, s1.position, s1.rotationY);
  addMv('conv_seg_mv_s2', s1.position, s1.rotationY, s2.position, s2.rotationY);
  addMv('conv_seg_mv_sth1', s2.position, s2.rotationY, sth1.position, sth1.rotationY);
  addMv('conv_seg_mv_sth2', sth1.position, sth1.rotationY, sth2.position, sth2.rotationY);

  // Outer East Stadium + University MV branch from conv_mv_e2 -> oe0 -> oe1 -> oe2 -> oe3 -> sch1
  const e2 = poleById.get('conv_mv_e2')!;
  const oe0 = poleById.get('conv_mv_oe0')!;
  const oe1 = poleById.get('conv_mv_oe1')!;
  const oe2 = poleById.get('conv_mv_oe2')!;
  const oe3 = poleById.get('conv_mv_oe3')!;
  const sch1 = poleById.get('conv_mv_sch1')!;
  addMv('conv_seg_mv_oe0', e2.position, e2.rotationY, oe0.position, oe0.rotationY);
  addMv('conv_seg_mv_oe1', oe0.position, oe0.rotationY, oe1.position, oe1.rotationY);
  addMv('conv_seg_mv_oe2', oe1.position, oe1.rotationY, oe2.position, oe2.rotationY);
  addMv('conv_seg_mv_oe3', oe2.position, oe2.rotationY, oe3.position, oe3.rotationY);
  addMv('conv_seg_mv_sch1', poleById.get('conv_mv_n5')!.position, poleById.get('conv_mv_n5')!.rotationY, sch1.position, sch1.rotationY);

  // Outer West Clinic/Market/Church MV branch from conv_mv_w5 -> ow0 -> ow1
  const w5 = poleById.get('conv_mv_w5')!;
  const ow0 = poleById.get('conv_mv_ow0')!;
  const ow1 = poleById.get('conv_mv_ow1')!;
  addMv('conv_seg_mv_ow0', w5.position, w5.rotationY, ow0.position, ow0.rotationY);
  addMv('conv_seg_mv_ow1', ow0.position, ow0.rotationY, ow1.position, ow1.rotationY);

  const addLvChain = (prefix: string, feederId: string, start: [number, number, number], ids: string[]) => {
    let prevPos = start;
    let prevRot = 0;
    ids.forEach((id, idx) => {
      const p = poleById.get(id)!;
      const dist = Math.hypot(p.position[0] - prevPos[0], p.position[2] - prevPos[2]);
      spans.push({
        id: `${prefix}_${idx + 1}`,
        circuitKind: 'lv_4wire',
        fromPos: prevPos,
        toPos: p.position,
        fromRotY: prevRot,
        toRotY: p.rotationY,
        sagM: Math.max(0.2, dist * 0.014),
        feederId,
      });
      prevPos = p.position;
      prevRot = p.rotationY;
    });
  };

  addLvChain('conv_lv_na', 'LV-CITY-A1', [8, 0, -118.5], ['conv_lv_a3', 'conv_lv_a2', 'conv_lv_a1']);
  addLvChain('conv_lv_ne', 'LV-CITY-A2', [78, 0, -118.5], ['conv_lv_a4', 'conv_lv_a5', 'conv_lv_a6']);
  addLvChain('conv_lv_wn', 'LV-CITY-W1', [-152.5, 0, -8], ['conv_lv_w1', 'conv_lv_w2', 'conv_lv_w3']);
  addLvChain('conv_lv_ws', 'LV-CITY-W1', [-152.5, 0, -8], ['conv_lv_w4', 'conv_lv_w5', 'conv_lv_w6']);
  addLvChain('conv_lv_sbw', 'LV-CITY-B1', [12, 0, 110.5], ['conv_lv_b2', 'conv_lv_b1', 'conv_lv_b0']);
  addLvChain('conv_lv_sbe', 'LV-CITY-B1', [12, 0, 110.5], ['conv_lv_b3', 'conv_lv_b4', 'conv_lv_b5', 'conv_lv_b6']);
  addLvChain('conv_lv_en', 'LV-CITY-B2', [131, 0, 14], ['conv_lv_e1', 'conv_lv_e2', 'conv_lv_e3']);
  addLvChain('conv_lv_es', 'LV-CITY-B2', [131, 0, 14], ['conv_lv_e4', 'conv_lv_e5']);
  addLvChain('conv_lv_es2', 'LV-CITY-B2', [131, 0, 14], ['conv_lv_e4', 'conv_lv_e6']);

  // Outer LV feeders
  addLvChain('conv_lv_stad_n', 'LV-CITY-STADIUM', [211.5, 0, -14], ['conv_lv_st1', 'conv_lv_st2']);
  addLvChain('conv_lv_stad_s', 'LV-CITY-STADIUM', [211.5, 0, -14], ['conv_lv_pk1', 'conv_lv_ev1']);
  addLvChain('conv_lv_uni_w', 'LV-CITY-UNI', [211.5, 0, -162], ['conv_lv_uni1']);
  addLvChain('conv_lv_uni_e', 'LV-CITY-UNI', [211.5, 0, -162], ['conv_lv_uni2', 'conv_lv_uni3']);
  addLvChain('conv_lv_sch_w', 'LV-CITY-SCH', [74, 0, -162], ['conv_lv_sch1', 'conv_lv_sch2']);
  addLvChain('conv_lv_sch_e', 'LV-CITY-SCH', [74, 0, -162], ['conv_lv_sch3']);
  addLvChain('conv_lv_w2n', 'LV-CITY-W2', [-212.5, 0, -14], ['conv_lv_w2b', 'conv_lv_w2a']);
  addLvChain('conv_lv_w2s', 'LV-CITY-W2', [-212.5, 0, -14], ['conv_lv_w2c', 'conv_lv_w2d']);
  addLvChain('conv_lv_sthw', 'LV-CITY-STH', [10, 0, 155.5], ['conv_lv_sth1', 'conv_lv_sth2']);
  addLvChain('conv_lv_sthe', 'LV-CITY-STH', [10, 0, 155.5], ['conv_lv_sth3', 'conv_lv_sth4', 'conv_lv_sth5']);

  // Service drops from nearest LV pole to each conventional city building wall meter height
  const bldgDropTargets: [string, string][] = [
    ['conv_lv_a1', 'apt_g6_bole_north'],
    ['conv_lv_a2', 'apt_g5_rift_tower'],
    ['conv_lv_a3', 'apt_g6_adama_plaza'],
    ['conv_lv_a4', 'apt_g5_oasis_res'],
    ['conv_lv_a5', 'apt_g5_east_heights'],
    ['conv_lv_a6', 'civic_cultural_hall'],
    ['conv_lv_b0', 'com_petrol_station'],
    ['conv_lv_b1', 'apt_g6_south_gateway'],
    ['conv_lv_b2', 'apt_g5_south_view'],
    ['conv_lv_b3', 're_villa_corner_1'],
    ['conv_lv_b4', 're_duplex_row_1'],
    ['conv_lv_b5', 're_villa_exec_2'],
    ['conv_lv_b6', 're_townhouse_terrace_1'],
    ['conv_lv_w1', 'com_bank_supermarket'],
    ['conv_lv_w2', 'ord_west_n1'],
    ['conv_lv_w2', 'ord_west_n2'],
    ['conv_lv_w3', 'ord_west_n3'],
    ['conv_lv_w3', 'ord_west_n4'],
    ['conv_lv_w4', 'com_shops_cafe_west'],
    ['conv_lv_w5', 'ord_west_s1'],
    ['conv_lv_w5', 'ord_west_s2'],
    ['conv_lv_w6', 'ord_west_s3'],
    ['conv_lv_w6', 'ord_west_s4'],
    ['conv_lv_e1', 'com_east_plaza'],
    ['conv_lv_e2', 'ord_ne_4'],
    ['conv_lv_e2', 'ord_ne_5'],
    ['conv_lv_e3', 'ord_ne_1'],
    ['conv_lv_e3', 'ord_ne_2'],
    ['conv_lv_e4', 're_villa_garden_3'],
    ['conv_lv_e5', 're_duplex_east_2'],
    ['conv_lv_e4', 're_villa_3storey_4'],
    ['conv_lv_e5', 're_townhouse_east_2'],
    ['conv_lv_e6', 'com_se_arcade'],
    // Outer civic, university, stadium & outer apartments
    ['conv_lv_st1', 'civic_adama_stadium'],
    ['conv_lv_st2', 'apt_g4_stadium_north'],
    ['conv_lv_pk1', 'civic_neighborhood_park'],
    ['conv_lv_ev1', 're_villa_stadium_view'],
    ['conv_lv_uni1', 'edu_university_halls_w'],
    ['conv_lv_uni1', 'edu_university_faculty'],
    ['conv_lv_uni2', 'edu_university_cafeteria'],
    ['conv_lv_uni2', 'edu_university_library'],
    ['conv_lv_uni2', 'edu_university_admin'],
    ['conv_lv_uni3', 'edu_university_labs_e'],
    ['conv_lv_sch1', 'edu_primary_secondary_school'],
    ['conv_lv_sch2', 'edu_school_sports_field'],
    ['conv_lv_sch3', 'apt_g3_north_schoolview'],
    ['conv_lv_w2a', 'health_adama_clinic_pharmacy'],
    ['conv_lv_w2b', 'com_west_gebeya_market'],
    ['conv_lv_w2c', 'civic_orthodox_church'],
    ['conv_lv_w2d', 'apt_g3_west_heights'],
    ['conv_lv_sth1', 'com_central_bus_terminal'],
    ['conv_lv_sth2', 'com_adama_grand_hotel'],
    ['conv_lv_sth3', 'edu_daycare_kg'],
    ['conv_lv_sth4', 'apt_g4_south_parkview'],
    ['conv_lv_sth5', 'apt_g3_east_gateway'],
  ];

  const bldgById = new Map(URBAN_BUILDINGS.map((b) => [b.id, b]));
  bldgDropTargets.forEach(([poleId, bldgId], idx) => {
    const p = poleById.get(poleId);
    const b = bldgById.get(bldgId);
    if (!p || !b) return;
    spans.push({
      id: `conv_drop_${idx + 1}`,
      circuitKind: 'service_drop',
      fromPos: p.position,
      toPos: [b.position[0], 3.4, b.position[2]],
      fromRotY: p.rotationY,
      toRotY: 0,
      sagM: 0.24,
      feederId: b.feederId,
    });
  });

  return spans;
})();

export interface UrbanTelemetrySnapshot {
  id: string;
  name: string;
  badge: string;
  gridDomain: 'Point of Common Coupling (PCC)' | 'Conventional City Grid';
  statusLabel: string;
  isEnergized: boolean;
  voltageLabel: string;
  feederId: string;
  details: string[];
  description: string;
}

export function computeUrbanElementTelemetry(
  id: string,
  step: HourlySimulationStep
): UrbanTelemetrySnapshot | null {
  if (id === PCC_INTERTIE_SPEC.id) {
    const p1Pct = step.p1DemandKw > 0 ? Math.min(100, (step.p1ServedKw / step.p1DemandKw) * 100) : 100;
    return {
      id: PCC_INTERTIE_SPEC.id,
      name: PCC_INTERTIE_SPEC.name,
      badge: step.gridConnected ? 'PCC CLOSED · GRID-TIED' : 'PCC OPEN · ISLANDED',
      gridDomain: 'Point of Common Coupling (PCC)',
      statusLabel: step.gridConnected
        ? `Synchronized · Utility Import ${step.gridImportKw.toFixed(1)} kW`
        : 'Isolated · Microgrid Autonomous (City Grid Outage)',
      isEnergized: true,
      voltageLabel: '11.0 kV 3-Phase Intertie (1,250 kVA)',
      feederId: 'MV-CITY ↔ MV-F1',
      details: [
        `Breaker State: ${step.gridConnected ? 'CLOSED (Synchronized to EEU Feeder)' : 'OPEN (Islanded from Outaged City Feeder)'}`,
        `Surrounding City Zones (A–D): ${step.gridConnected ? 'Energized via Conventional Grid' : 'De-Energized (No Islanding Backup)'}`,
        `Microgrid Served Load: ${step.totalServedKw.toFixed(1)} kW (${p1Pct.toFixed(0)}% P1 Critical)`,
      ],
      description: PCC_INTERTIE_SPEC.description,
    };
  }

  const tx = CONVENTIONAL_TRANSFORMERS.find((t) => t.id === id);
  if (tx) {
    return {
      id: tx.id,
      name: tx.name,
      badge: step.gridConnected ? 'CONVENTIONAL · ENERGIZED' : 'CONVENTIONAL · OUTAGE DARK',
      gridDomain: 'Conventional City Grid',
      statusLabel: step.gridConnected ? 'Nominal Utility Feed' : 'De-Energized (Grid Outage)',
      isEnergized: step.gridConnected,
      voltageLabel: `11 / 0.4 kV · ${tx.ratedKva} kVA`,
      feederId: tx.feederId,
      details: [
        `Served District: ${tx.servedZoneLabel}`,
        'Control Architecture: Conventional Passive Utility Tap (No Smart Grid / No AI-EMS)',
        `Metering: Standard Analog Utility Meters`,
      ],
      description: tx.description,
    };
  }

  const bldg = URBAN_BUILDINGS.find((b) => b.id === id);
  if (bldg) {
    return {
      id: bldg.id,
      name: bldg.name,
      badge: step.gridConnected ? 'CONVENTIONAL GRID · POWERED' : 'CONVENTIONAL GRID · NO POWER',
      gridDomain: 'Conventional City Grid',
      statusLabel: step.gridConnected ? 'Powered by Utility Feeder' : 'Outage (Outside Microgrid PCC)',
      isEnergized: step.gridConnected,
      voltageLabel: '0.4 / 0.23 kV Utility Service',
      feederId: bldg.feederId,
      details: [
        `Urban District: ${
          bldg.zone === 'zone_a_apartments'
            ? 'Zone A · Modern G+3 to G+6 Apartments'
            : bldg.zone === 'zone_b_realestate'
            ? 'Zone B · Modern Real-Estate Estate'
            : bldg.zone === 'zone_c_ordinary'
            ? 'Zone C · Ordinary Ethiopian Neighborhood'
            : bldg.zone === 'zone_e_education'
            ? 'Zone E · Adama University & Public Schools'
            : bldg.zone === 'zone_f_sports_parks'
            ? 'Zone F · Adama Stadium & Public Parks'
            : bldg.zone === 'zone_g_transit_health'
            ? 'Zone G · Transit Terminal, Clinic & Hospitality'
            : 'Zone D · Commercial, Market & Civic Street'
        }`,
        `Storeys: G+${Math.max(0, bldg.floors - 1)} (${bldg.floors} floors)`,
        'Grid Type: Conventional EEU Distribution (Standard Meter · No Smart Grid)',
      ],
      description: bldg.description,
    };
  }

  return null;
}

function boxesOverlap2D(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  margin = 0
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) / 2 + margin &&
    Math.abs(az - bz) < (ad + bd) / 2 + margin
  );
}

export interface UrbanValidationReport {
  valid: boolean;
  errors: string[];
  checkedBuildings: number;
  checkedPoles: number;
}

export function validateUrbanCityLayout(
  assets: MicrogridAsset[],
  roads: RoadSegmentSpec[] = SITE_ROADS
): UrbanValidationReport {
  const errors: string[] = [];

  // 1. No overlap between urban buildings themselves
  for (let i = 0; i < URBAN_BUILDINGS.length; i++) {
    const a = URBAN_BUILDINGS[i];
    if (a.gridType !== 'conventional' || a.hasSmartMeter || a.hasAiEms) {
      errors.push(`Urban building ${a.id} must remain conventional without smart meter or AI EMS`);
    }
    for (let j = i + 1; j < URBAN_BUILDINGS.length; j++) {
      const b = URBAN_BUILDINGS[j];
      if (
        boxesOverlap2D(
          a.position[0],
          a.position[2],
          a.footprint[0],
          a.footprint[2],
          b.position[0],
          b.position[2],
          b.footprint[0],
          b.footprint[2],
          1.5
        )
      ) {
        errors.push(`Urban building overlap between ${a.id} and ${b.id}`);
      }
    }

    // 2. No overlap with microgrid assets
    for (const ma of assets) {
      if (ma.type === 'hv_transmission') continue;
      if (
        boxesOverlap2D(
          a.position[0],
          a.position[2],
          a.footprint[0],
          a.footprint[2],
          ma.position[0],
          ma.position[2],
          ma.footprint[0],
          ma.footprint[2],
          2.0
        )
      ) {
        errors.push(`Urban building ${a.id} overlaps microgrid asset ${ma.id}`);
      }
    }

    // 3. No overlap with roads or drainage channel
    for (const r of roads) {
      if (
        boxesOverlap2D(
          a.position[0],
          a.position[2],
          a.footprint[0],
          a.footprint[2],
          r.x,
          r.z,
          r.width,
          r.length,
          0.5
        )
      ) {
        errors.push(`Urban building ${a.id} encroaches on road ${r.id}`);
      }
    }

    // 4. HV Corridor ROW protection
    const rowMin = SITE_DIMENSIONS.hvCorridorCenterX - SITE_DIMENSIONS.hvRowHalfWidthM;
    const rowMax = SITE_DIMENSIONS.hvCorridorCenterX + SITE_DIMENSIONS.hvRowHalfWidthM;
    const minX = a.position[0] - a.footprint[0] / 2;
    const maxX = a.position[0] + a.footprint[0] / 2;
    if (maxX > rowMin && minX < rowMax) {
      errors.push(`Urban building ${a.id} violates HV transmission ROW`);
    }

    // 5. Flat urban grounding check
    const expectedY = terrainHeightAt(a.position[0], a.position[2]);
    if (Math.abs(a.position[1] - expectedY) > 0.2) {
      errors.push(`Urban building ${a.id} does not sit flush on terrain`);
    }
  }

  // 6. Conventional poles clear of roads & buildings
  for (const pole of CONVENTIONAL_POLES) {
    for (const r of roads) {
      if (boxesOverlap2D(pole.position[0], pole.position[2], 0.8, 0.8, r.x, r.z, r.width, r.length, 0)) {
        errors.push(`Conventional pole ${pole.id} placed inside road ${r.id}`);
      }
    }
    for (const b of URBAN_BUILDINGS) {
      if (
        boxesOverlap2D(
          pole.position[0],
          pole.position[2],
          0.9,
          0.9,
          b.position[0],
          b.position[2],
          b.footprint[0],
          b.footprint[2],
          0.3
        )
      ) {
        errors.push(`Conventional pole ${pole.id} intersects urban building ${b.id}`);
      }
    }
  }

  // 7. Conventional transformers clear of roads & HV towers
  for (const tx of CONVENTIONAL_TRANSFORMERS) {
    for (const r of roads) {
      if (boxesOverlap2D(tx.position[0], tx.position[2], 2.2, 1.8, r.x, r.z, r.width, r.length, 0.2)) {
        errors.push(`Conventional transformer ${tx.id} encroaches on road ${r.id}`);
      }
    }
    for (const twr of HV_TOWER_SPECS) {
      if (boxesOverlap2D(tx.position[0], tx.position[2], 2.4, 2.4, twr.position[0], twr.position[2], twr.baseWidthM, twr.baseWidthM, 2.0)) {
        errors.push(`Conventional transformer ${tx.id} too close to HV tower ${twr.id}`);
      }
    }
  }

  // 8. PCC sits cleanly between utility feeder (X=-92) and microgrid tap (X=-75), clear of roads and buildings
  for (const r of roads) {
    if (
      boxesOverlap2D(
        PCC_INTERTIE_SPEC.position[0],
        PCC_INTERTIE_SPEC.position[2],
        PCC_INTERTIE_SPEC.footprint[0],
        PCC_INTERTIE_SPEC.footprint[2],
        r.x,
        r.z,
        r.width,
        r.length,
        0.5
      )
    ) {
      errors.push(`PCC bay overlaps road ${r.id}`);
    }
  }
  for (const ma of assets) {
    if (ma.type === 'hv_transmission') continue;
    if (
      boxesOverlap2D(
        PCC_INTERTIE_SPEC.position[0],
        PCC_INTERTIE_SPEC.position[2],
        PCC_INTERTIE_SPEC.footprint[0],
        PCC_INTERTIE_SPEC.footprint[2],
        ma.position[0],
        ma.position[2],
        ma.footprint[0],
        ma.footprint[2],
        0.5
      )
    ) {
      errors.push(`PCC bay overlaps microgrid asset ${ma.id}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    checkedBuildings: URBAN_BUILDINGS.length,
    checkedPoles: CONVENTIONAL_POLES.length,
  };
}
