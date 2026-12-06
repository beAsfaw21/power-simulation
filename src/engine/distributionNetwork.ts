import {
  HourlySimulationStep,
  MicrogridAsset,
  SimulationParams,
} from '../types/microgrid';
import type {
  PoleSpec,
  RoadSegmentSpec,
  RoutedFeederSpan,
} from './spatialLayout';

/**
 * Representative distribution engineering geometry & clearance assumptions.
 * Explicitly configurable and flagged as representative study assumptions
 * (not verified official Ethiopian Electric Utility specification).
 */
export interface DistributionDesignConfig {
  voltageMvKv: number;
  voltageLvKv: number;
  mvPoleHeightM: number;
  lvPoleHeightM: number;
  mvCrossarmHeightM: number;
  mvPhaseOffsetsM: [number, number, number];
  lvRackTopHeightM: number;
  lvSpoolSpacingM: number;
  mvConductorRadiusM: number;
  lvConductorRadiusM: number;
  serviceDropRadiusM: number;
  mvMaxSpanM: number;
  lvMaxSpanM: number;
  mvSagRatio: number;
  lvSagRatio: number;
  serviceSagM: number;
  isRepresentativeAssumption: boolean;
  designBasisNote: string;
}

export const DEFAULT_DISTRIBUTION_DESIGN_CONFIG: DistributionDesignConfig = {
  voltageMvKv: 11,
  voltageLvKv: 0.4,
  mvPoleHeightM: 8.6,
  lvPoleHeightM: 6.2,
  mvCrossarmHeightM: 7.85,
  mvPhaseOffsetsM: [-0.78, 0, 0.78],
  lvRackTopHeightM: 5.45,
  lvSpoolSpacingM: 0.22,
  mvConductorRadiusM: 0.018,
  lvConductorRadiusM: 0.01,
  serviceDropRadiusM: 0.008,
  mvMaxSpanM: 38,
  lvMaxSpanM: 28,
  mvSagRatio: 0.016,
  lvSagRatio: 0.014,
  serviceSagM: 0.16,
  isRepresentativeAssumption: true,
  designBasisNote:
    'Representative 11 kV / 0.4 kV pole spacing, crossarm offsets, and AAC/ABC conductor dimensions assumed for engineering research modeling; not verified official EEU utility specifications.',
};

export type DistributionNodeKind =
  | 'substation_bay'
  | 'mv_pole'
  | 'lv_pole'
  | 'transformer'
  | 'gen_intertie'
  | 'building_service';

export type ConductorCircuitKind = 'mv_3phase' | 'lv_3phase_neutral' | 'service_drop';

export interface DistributionNode {
  id: string;
  label: string;
  kind: DistributionNodeKind;
  position: [number, number, number];
  rotationY: number;
  voltageKv: number;
  feederId: string;
  underbuiltLv?: boolean;
  isAngleStay?: boolean;
  hasDisconnectSwitch?: boolean;
  switchId?: string;
  earthing?: boolean;
  assetId?: string;
  serviceTargetPos?: [number, number, number];
  upstreamNodeIds: string[];
  downstreamNodeIds: string[];
  ringBackupOnly?: boolean;
}

export interface DistributionSegment {
  id: string;
  label: string;
  feederId: string;
  circuitKind: ConductorCircuitKind;
  voltageKv: number;
  fromNodeId: string;
  toNodeId: string;
  sagM: number;
  lengthM: number;
  conductorSpec: string;
  ringBackupOnly?: boolean;
  fromAssetId?: string;
  toAssetId?: string;
}

export interface DistributionNetworkGraph {
  topologyMode: 'radial' | 'ring';
  config: DistributionDesignConfig;
  nodes: DistributionNode[];
  segments: DistributionSegment[];
  mvPoleSpecs: PoleSpec[];
  lvPoleSpecs: PoleSpec[];
  routedFeederSpans: RoutedFeederSpan[];
}

export interface DistributionTelemetry {
  id: string;
  name: string;
  category:
    | 'MV Utility Pole'
    | 'LV Utility Pole'
    | 'MV 11 kV Feeder Span'
    | 'LV 0.4 kV Feeder Span'
    | 'Building Service Drop'
    | 'Distribution Junction'
    | 'Distribution Transformer';
  voltageKvLabel: string;
  topologyLabel: 'Radial' | 'Ring Backup';
  feederId: string;
  conductorSpec: string;
  spanLengthM: number;
  connectedEquipment: string[];
  upstreamLabels: string[];
  downstreamLabels: string[];
  currentAmps: number;
  activePowerKw: number;
  reactivePowerKvar: number;
  loadingPct: number;
  operationalStatus: 'Energized' | 'High Load' | 'Disconnected' | 'Flood Isolated' | 'Standby Ring Tie';
  isRepresentativeAssumption: boolean;
}

interface RawNodeDef {
  id: string;
  label: string;
  kind: DistributionNodeKind;
  position: [number, number, number];
  rotationY: number;
  voltageKv: number;
  feederId: string;
  underbuiltLv?: boolean;
  isAngleStay?: boolean;
  hasDisconnectSwitch?: boolean;
  switchId?: string;
  earthing?: boolean;
  assetId?: string;
  serviceTargetPos?: [number, number, number];
  ringBackupOnly?: boolean;
}

interface RawEdgeDef {
  id: string;
  label: string;
  feederId: string;
  circuitKind: ConductorCircuitKind;
  from: string;
  to: string;
  sagOverrideM?: number;
  ringBackupOnly?: boolean;
  fromAssetId?: string;
  toAssetId?: string;
}

const RAW_NODES: RawNodeDef[] = [
  // Substation & Pad-Mounted Transformer
  {
    id: 'substation_mv_bay',
    label: 'EEU Substation 11 kV Outgoing Gantry',
    kind: 'substation_bay',
    position: [-101.4, 0, 44],
    rotationY: Math.PI / 2,
    voltageKv: 11,
    feederId: 'MV-F1',
    assetId: 'substation_eeu',
  },
  {
    id: 'tx_main_node',
    label: 'Main Ground Transformer (500 kVA)',
    kind: 'transformer',
    position: [-80, 0, 38],
    rotationY: 0,
    voltageKv: 11,
    feederId: 'MV-F1',
    assetId: 'tx_main_11_04',
  },
  {
    id: 'tx_t2_node',
    label: 'Pole Transformer T2 (160 kVA)',
    kind: 'transformer',
    position: [10, 0, 10],
    rotationY: 0,
    voltageKv: 11,
    feederId: 'MV-F1',
    assetId: 'tx_pole_b2_community',
  },
  {
    id: 'tx_t3_node',
    label: 'Pole Transformer T3 (100 kVA)',
    kind: 'transformer',
    position: [68, 0, -10],
    rotationY: 0,
    voltageKv: 11,
    feederId: 'MV-F1',
    assetId: 'tx_pole_b3_east',
  },

  // 11 kV MV Spun-Concrete Poles along Road Verges (strictly outside road asphalt & buildings)
  { id: 'mv_p01', label: 'MV-P01', kind: 'mv_pole', position: [-92, 0, 44], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', earthing: true },
  { id: 'mv_p02', label: 'MV-P02 (Tap T1 / SW-01)', kind: 'mv_pole', position: [-75, 0, 44], rotationY: 0, voltageKv: 11, feederId: 'MV-F1', isAngleStay: true, hasDisconnectSwitch: true, switchId: 'SW-01', earthing: true },
  { id: 'mv_p02b', label: 'MV-P02B (T1 Drop)', kind: 'mv_pole', position: [-75, 0, 38], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1' },
  { id: 'mv_p03', label: 'MV-P03', kind: 'mv_pole', position: [-75, 0, 26], rotationY: 0, voltageKv: 11, feederId: 'MV-F1' },
  { id: 'mv_p04', label: 'MV-P04 (West Corner)', kind: 'mv_pole', position: [-75, 0, 7.5], rotationY: Math.PI / 4, voltageKv: 11, feederId: 'MV-F1', isAngleStay: true, earthing: true },
  { id: 'mv_p05', label: 'MV-P05 (Shared MV/LV)', kind: 'mv_pole', position: [-52, 0, 7.5], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true },
  { id: 'mv_p06', label: 'MV-P06 (Shared MV/LV · SW-02)', kind: 'mv_pole', position: [-28, 0, 7.5], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true, hasDisconnectSwitch: true, switchId: 'SW-02' },
  { id: 'mv_p07', label: 'MV-P07 (Central Blvd Junction)', kind: 'mv_pole', position: [-7.2, 0, 7.5], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true, isAngleStay: true, earthing: true },
  { id: 'mv_p08', label: 'MV-P08 (T2 Tap Junction)', kind: 'mv_pole', position: [10, 0, 7.5], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true },
  { id: 'mv_p09', label: 'MV-P09 (Shared MV/LV)', kind: 'mv_pole', position: [33, 0, 7.5], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true },
  { id: 'mv_p10', label: 'MV-P10 (East Corner)', kind: 'mv_pole', position: [57, 0, 7.5], rotationY: Math.PI / 4, voltageKv: 11, feederId: 'MV-F1', underbuiltLv: true, isAngleStay: true, earthing: true },
  { id: 'mv_p11', label: 'MV-P11 (T3 Feeder Crossing)', kind: 'mv_pole', position: [57, 0, -10], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-F1', hasDisconnectSwitch: true, switchId: 'SW-03' },

  // Optional 11 kV Ring Backup Tie Poles (North St + West Access Loop)
  { id: 'mv_r01', label: 'MV-R01 (Ring Tie)', kind: 'mv_pole', position: [57, 0, -27], rotationY: 0, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r02', label: 'MV-R02 (Ring NE Corner)', kind: 'mv_pole', position: [57, 0, -43], rotationY: Math.PI / 4, voltageKv: 11, feederId: 'MV-RING', isAngleStay: true, ringBackupOnly: true },
  { id: 'mv_r03', label: 'MV-R03 (Ring Tie)', kind: 'mv_pole', position: [30, 0, -43], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r04', label: 'MV-R04 (Ring Tie)', kind: 'mv_pole', position: [7.2, 0, -43], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r05', label: 'MV-R05 (Ring Tie)', kind: 'mv_pole', position: [-7.2, 0, -43], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r06', label: 'MV-R06 (Ring Tie)', kind: 'mv_pole', position: [-34, 0, -43], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r07', label: 'MV-R07 (Ring Tie)', kind: 'mv_pole', position: [-62, 0, -43], rotationY: Math.PI / 2, voltageKv: 11, feederId: 'MV-RING', ringBackupOnly: true },
  { id: 'mv_r08', label: 'MV-R08 (Ring NW Corner)', kind: 'mv_pole', position: [-75, 0, -43], rotationY: -Math.PI / 4, voltageKv: 11, feederId: 'MV-RING', isAngleStay: true, ringBackupOnly: true },
  { id: 'mv_r09', label: 'MV-R09 (Ring Tie Switch)', kind: 'mv_pole', position: [-75, 0, -18], rotationY: 0, voltageKv: 11, feederId: 'MV-RING', hasDisconnectSwitch: true, switchId: 'SW-RING', ringBackupOnly: true },

  // 0.4 kV Standalone LV Poles (West, Control, Solar, BESS, North, Wind)
  { id: 'lv_w_01', label: 'LV-W01 (T1 Bus Junction)', kind: 'lv_pole', position: [-65, 0, 38], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_pv_02', label: 'LV-PV02 (PV Corner)', kind: 'lv_pole', position: [-65, 0, 53.5], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-GEN-PV' },
  { id: 'lv_pv_01', label: 'LV-PV01 (PV Intertie)', kind: 'lv_pole', position: [-40, 0, 53.5], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-GEN-PV' },
  { id: 'lv_w_02', label: 'LV-W02 (BESS Junction)', kind: 'lv_pole', position: [-65, 0, 24], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_w_03', label: 'LV-W03 (West Ave Corner)', kind: 'lv_pole', position: [-65, 0, 7.5], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_w_n0', label: 'LV-WN0', kind: 'lv_pole', position: [-65, 0, -7.5], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_w_n1', label: 'LV-WN1 (Shelter Tap)', kind: 'lv_pole', position: [-65, 0, -22.8], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },

  { id: 'lv_ns_01', label: 'LV-NS01', kind: 'lv_pole', position: [-7.2, 0, -7.5], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_ns_02', label: 'LV-NS02 (Control & Health Junction)', kind: 'lv_pole', position: [-7.2, 0, -22], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_hc_01', label: 'LV-HC01 (Health Centre Tap)', kind: 'lv_pole', position: [7.2, 0, -23.2], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_ns_03', label: 'LV-NS03 (North Blvd Junction)', kind: 'lv_pole', position: [-7.2, 0, -43], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_n_res1', label: 'LV-NR01', kind: 'lv_pole', position: [-7.2, 0, -53.5], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1' },
  { id: 'lv_n_res2', label: 'LV-NR02 (North Res Tap)', kind: 'lv_pole', position: [-28, 0, -53.5], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-F1' },

  // Wind Intertie LV Poles (North St -> East West-Verge X=57 -> Wind Pad)
  { id: 'lv_n_e1', label: 'LV-NE01', kind: 'lv_pole', position: [12, 0, -43], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },
  { id: 'lv_n_e2', label: 'LV-NE02', kind: 'lv_pole', position: [34, 0, -43], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },
  { id: 'lv_n_e3', label: 'LV-NE03 (Wind Corner)', kind: 'lv_pole', position: [57, 0, -43], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },
  { id: 'lv_wind_03', label: 'LV-WD03', kind: 'lv_pole', position: [57, 0, -68], rotationY: 0, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },
  { id: 'lv_wind_02', label: 'LV-WD02', kind: 'lv_pole', position: [57, 0, -92], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },
  { id: 'lv_wind_01', label: 'LV-WD01 (Wind Intertie)', kind: 'lv_pole', position: [72, 0, -92], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-GEN-WIND' },

  // Bus B2 LV Poles (from T2 160 kVA)
  { id: 'lv_t2_01', label: 'LV-T2-01 (T2 Take-Off)', kind: 'lv_pole', position: [7.2, 0, 10], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_t2_02', label: 'LV-T2-02 (Community Tap)', kind: 'lv_pole', position: [7.2, 0, 25], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_t2_03', label: 'LV-T2-03', kind: 'lv_pole', position: [7.2, 0, 42.5], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_t2_04', label: 'LV-T2-04 (South St Corner)', kind: 'lv_pole', position: [7.2, 0, 53.5], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_s_01', label: 'LV-S01 (South Res Tap)', kind: 'lv_pole', position: [24, 0, 53.5], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_s_02', label: 'LV-S02', kind: 'lv_pole', position: [46, 0, 53.5], rotationY: Math.PI / 2, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_s_03', label: 'LV-S03 (SE Corner)', kind: 'lv_pole', position: [67.2, 0, 53.5], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_e_s2', label: 'LV-ES02 (School Tap)', kind: 'lv_pole', position: [67.2, 0, 72.4], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_e_m1', label: 'LV-EM01 (East Ave Corner)', kind: 'lv_pole', position: [67.2, 0, 7.5], rotationY: Math.PI / 4, voltageKv: 0.4, feederId: 'LV-F2' },
  { id: 'lv_e_m2', label: 'LV-EM02 (Market Tap)', kind: 'lv_pole', position: [67.2, 0, 22.4], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2' },

  // Bus B3 LV Poles (from T3 100 kVA — Flood-Isolated in Scenario G)
  { id: 'lv_e_n1', label: 'LV-EN01 (East Res Tap)', kind: 'lv_pole', position: [67.2, 0, -24], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F3' },
  { id: 'lv_e_n2', label: 'LV-EN02', kind: 'lv_pole', position: [67.2, 0, -43], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F3' },
  { id: 'lv_e_n3', label: 'LV-EN03 (Water Pump Tap)', kind: 'lv_pole', position: [67.2, 0, -63], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F3' },

  // Generation & Control Intertie Terminals
  { id: 'gen_pv_kiosk', label: 'Solar PV AC Inverter Kiosk', kind: 'gen_intertie', position: [-40, 2.2, 64.4], rotationY: 0, voltageKv: 0.4, feederId: 'LV-GEN-PV', assetId: 'solar_pv_park' },
  { id: 'gen_bess_pcs', label: 'BESS Bidirectional PCS', kind: 'gen_intertie', position: [-52.4, 2.8, 24], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1', assetId: 'bess_container' },
  { id: 'gen_wind_kiosk', label: 'Wind Turbine Step-Up Kiosk', kind: 'gen_intertie', position: [86, 2.0, -92], rotationY: 0, voltageKv: 0.4, feederId: 'LV-GEN-WIND', assetId: 'wind_turbine_north' },
  { id: 'ctrl_bus_entry', label: 'AI-EMS Control Station AC Bus', kind: 'gen_intertie', position: [-17.35, 3.6, -22], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1', assetId: 'control_centre' },

  // Building Street-Facing Weatherhead & AMI Smart Meter Service Terminals
  { id: 'svc_health_centre', label: 'Health Centre Service Weatherhead', kind: 'building_service', position: [19.54, 2.7, -23.2], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1', assetId: 'bldg_health_centre' },
  { id: 'svc_emergency_shelter', label: 'Emergency Shelter Weatherhead', kind: 'building_service', position: [-53.45, 2.6, -22.8], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1', assetId: 'bldg_emergency_shelter' },
  { id: 'svc_res_north', label: 'North Residential Weatherhead', kind: 'building_service', position: [-28, 2.6, -70.18], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F1', assetId: 'bldg_res_north' },
  { id: 'svc_community_centre', label: 'Community Centre Weatherhead', kind: 'building_service', position: [22.84, 2.6, 25.0], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2', assetId: 'bldg_community_centre' },
  { id: 'svc_res_south', label: 'South Residential Weatherhead', kind: 'building_service', position: [24, 2.6, 68.18], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2', assetId: 'bldg_res_south' },
  { id: 'svc_school', label: 'Primary School Weatherhead', kind: 'building_service', position: [74.65, 2.6, 72.4], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2', assetId: 'bldg_school' },
  { id: 'svc_marketplace', label: 'Marketplace Weatherhead', kind: 'building_service', position: [74.84, 2.6, 22.4], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F2', assetId: 'bldg_marketplace' },
  { id: 'svc_res_east', label: 'East Residential Weatherhead', kind: 'building_service', position: [75.18, 2.6, -24], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F3', assetId: 'bldg_res_east' },
  { id: 'svc_water_pump', label: 'Water Pumping Station Weatherhead', kind: 'building_service', position: [77.75, 2.6, -63.0], rotationY: 0, voltageKv: 0.4, feederId: 'LV-F3', assetId: 'bldg_water_pump' },
];

const RAW_EDGES: RawEdgeDef[] = [
  // MV 11 kV Primary Radial Feeder (3 bare metallic aluminum conductors)
  { id: 'seg_mv_01', label: 'MV-F1 Bay → P01', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'substation_mv_bay', to: 'mv_p01', fromAssetId: 'substation_eeu' },
  { id: 'seg_mv_02', label: 'MV-F1 P01 → P02', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p01', to: 'mv_p02' },
  { id: 'seg_mv_t1_a', label: 'MV-T1 Tap P02 → P02B', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p02', to: 'mv_p02b', sagOverrideM: 0.08 },
  { id: 'seg_mv_t1_b', label: 'MV-T1 Drop P02B → Main Tx', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p02b', to: 'tx_main_node', sagOverrideM: 0.08, toAssetId: 'tx_main_11_04' },
  { id: 'seg_mv_03', label: 'MV-F1 P02 → P03', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p02', to: 'mv_p03' },
  { id: 'seg_mv_04', label: 'MV-F1 P03 → P04', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p03', to: 'mv_p04' },
  { id: 'seg_mv_05', label: 'MV-F1 P04 → P05', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p04', to: 'mv_p05' },
  { id: 'seg_mv_06', label: 'MV-F1 P05 → P06', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p05', to: 'mv_p06' },
  { id: 'seg_mv_07', label: 'MV-F1 P06 → P07', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p06', to: 'mv_p07' },
  { id: 'seg_mv_08', label: 'MV-F1 P07 → P08', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p07', to: 'mv_p08' },
  { id: 'seg_mv_t2', label: 'MV-T2 Tap P08 → Pole Tx T2', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p08', to: 'tx_t2_node', sagOverrideM: 0.08, toAssetId: 'tx_pole_b2_community' },
  { id: 'seg_mv_09', label: 'MV-F1 P08 → P09', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p08', to: 'mv_p09' },
  { id: 'seg_mv_10', label: 'MV-F1 P09 → P10', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p09', to: 'mv_p10' },
  { id: 'seg_mv_11', label: 'MV-F1 P10 → P11', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p10', to: 'mv_p11' },
  { id: 'seg_mv_t3', label: 'MV-T3 Crossing P11 → Pole Tx T3', feederId: 'MV-F1', circuitKind: 'mv_3phase', from: 'mv_p11', to: 'tx_t3_node', sagOverrideM: 0.14, toAssetId: 'tx_pole_b3_east' },

  // Optional 11 kV Ring Backup Tie
  { id: 'seg_ring_01', label: 'MV-RING P11 → R01', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_p11', to: 'mv_r01', ringBackupOnly: true },
  { id: 'seg_ring_02', label: 'MV-RING R01 → R02', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r01', to: 'mv_r02', ringBackupOnly: true },
  { id: 'seg_ring_03', label: 'MV-RING R02 → R03', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r02', to: 'mv_r03', ringBackupOnly: true },
  { id: 'seg_ring_04', label: 'MV-RING R03 → R04', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r03', to: 'mv_r04', ringBackupOnly: true },
  { id: 'seg_ring_05', label: 'MV-RING R04 → R05', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r04', to: 'mv_r05', ringBackupOnly: true },
  { id: 'seg_ring_06', label: 'MV-RING R05 → R06', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r05', to: 'mv_r06', ringBackupOnly: true },
  { id: 'seg_ring_07', label: 'MV-RING R06 → R07', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r06', to: 'mv_r07', ringBackupOnly: true },
  { id: 'seg_ring_08', label: 'MV-RING R07 → R08', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r07', to: 'mv_r08', ringBackupOnly: true },
  { id: 'seg_ring_09', label: 'MV-RING R08 → R09', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r08', to: 'mv_r09', ringBackupOnly: true },
  { id: 'seg_ring_10', label: 'MV-RING R09 → P04 Tie', feederId: 'MV-RING', circuitKind: 'mv_3phase', from: 'mv_r09', to: 'mv_p04', ringBackupOnly: true },

  // LV-F1 & Microgrid Generation Interties (4-wire: 3 phases + neutral)
  { id: 'seg_lv_t1_w01', label: 'LV-F1 Main Tx → LV-W01', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'tx_main_node', to: 'lv_w_01', fromAssetId: 'tx_main_11_04' },
  { id: 'seg_lv_pv_01', label: 'LV-PV Kiosk → PV01', feederId: 'LV-GEN-PV', circuitKind: 'lv_3phase_neutral', from: 'gen_pv_kiosk', to: 'lv_pv_01', fromAssetId: 'solar_pv_park' },
  { id: 'seg_lv_pv_02', label: 'LV-PV PV01 → PV02', feederId: 'LV-GEN-PV', circuitKind: 'lv_3phase_neutral', from: 'lv_pv_01', to: 'lv_pv_02' },
  { id: 'seg_lv_pv_03', label: 'LV-PV PV02 → LV-W01', feederId: 'LV-GEN-PV', circuitKind: 'lv_3phase_neutral', from: 'lv_pv_02', to: 'lv_w_01' },
  { id: 'seg_lv_w_01_02', label: 'LV-F1 LV-W01 → LV-W02', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_w_01', to: 'lv_w_02' },
  { id: 'seg_lv_bess', label: 'LV-F1 BESS PCS ↔ LV-W02', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'gen_bess_pcs', to: 'lv_w_02', fromAssetId: 'bess_container' },
  { id: 'seg_lv_w_02_03', label: 'LV-F1 LV-W02 → LV-W03', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_w_02', to: 'lv_w_03' },
  { id: 'seg_lv_w_n0', label: 'LV-F1 LV-W03 → LV-WN0', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_w_03', to: 'lv_w_n0' },
  { id: 'seg_lv_w_n1', label: 'LV-F1 LV-WN0 → LV-WN1', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_w_n0', to: 'lv_w_n1' },
  { id: 'seg_svc_shelter', label: 'Service Drop → Emergency Shelter', feederId: 'LV-F1', circuitKind: 'service_drop', from: 'lv_w_n1', to: 'svc_emergency_shelter', toAssetId: 'bldg_emergency_shelter' },

  // Shared Underbuilt LV on MV-P05..MV-P07
  { id: 'seg_lv_u_01', label: 'LV-F1 LV-W03 → MV-P05 Rack', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_w_03', to: 'mv_p05' },
  { id: 'seg_lv_u_02', label: 'LV-F1 MV-P05 → MV-P06 Rack', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'mv_p05', to: 'mv_p06' },
  { id: 'seg_lv_u_03', label: 'LV-F1 MV-P06 → MV-P07 Rack', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'mv_p06', to: 'mv_p07' },
  { id: 'seg_lv_ns_01', label: 'LV-F1 MV-P07 → LV-NS01', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'mv_p07', to: 'lv_ns_01' },
  { id: 'seg_lv_ns_02', label: 'LV-F1 LV-NS01 → LV-NS02', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_ns_01', to: 'lv_ns_02' },
  { id: 'seg_lv_ctrl', label: 'LV-F1 LV-NS02 ↔ Control Bus', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_ns_02', to: 'ctrl_bus_entry', toAssetId: 'control_centre' },
  { id: 'seg_lv_hc_01', label: 'LV-F1 LV-NS02 → LV-HC01', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_ns_02', to: 'lv_hc_01' },
  { id: 'seg_svc_health', label: 'Service Drop → Health Centre', feederId: 'LV-F1', circuitKind: 'service_drop', from: 'lv_hc_01', to: 'svc_health_centre', toAssetId: 'bldg_health_centre' },
  { id: 'seg_lv_ns_03', label: 'LV-F1 LV-NS02 → LV-NS03', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_ns_02', to: 'lv_ns_03' },
  { id: 'seg_lv_n_res1', label: 'LV-F1 LV-NS03 → LV-NR01', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_ns_03', to: 'lv_n_res1' },
  { id: 'seg_lv_n_res2', label: 'LV-F1 LV-NR01 → LV-NR02', feederId: 'LV-F1', circuitKind: 'lv_3phase_neutral', from: 'lv_n_res1', to: 'lv_n_res2' },
  { id: 'seg_svc_res_n', label: 'Service Drop → North Residential', feederId: 'LV-F1', circuitKind: 'service_drop', from: 'lv_n_res2', to: 'svc_res_north', toAssetId: 'bldg_res_north' },

  // Wind Intertie LV Circuit (North St -> East West-Verge -> Wind Kiosk)
  { id: 'seg_lv_wind_01', label: 'LV-WIND Wind Kiosk → WD01', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'gen_wind_kiosk', to: 'lv_wind_01', fromAssetId: 'wind_turbine_north' },
  { id: 'seg_lv_wind_02', label: 'LV-WIND WD01 → WD02', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_wind_01', to: 'lv_wind_02' },
  { id: 'seg_lv_wind_03', label: 'LV-WIND WD02 → WD03', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_wind_02', to: 'lv_wind_03' },
  { id: 'seg_lv_wind_04', label: 'LV-WIND WD03 → NE03', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_wind_03', to: 'lv_n_e3' },
  { id: 'seg_lv_wind_05', label: 'LV-WIND NE03 → NE02', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_n_e3', to: 'lv_n_e2' },
  { id: 'seg_lv_wind_06', label: 'LV-WIND NE02 → NE01', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_n_e2', to: 'lv_n_e1' },
  { id: 'seg_lv_wind_07', label: 'LV-WIND NE01 → LV-NS03', feederId: 'LV-GEN-WIND', circuitKind: 'lv_3phase_neutral', from: 'lv_n_e1', to: 'lv_ns_03', toAssetId: 'control_centre' },

  // LV-F2 from Pole Transformer T2 (160 kVA) -> Community, South Res, School, Market
  { id: 'seg_lv_t2_01', label: 'LV-F2 Pole T2 → LV-T2-01', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'tx_t2_node', to: 'lv_t2_01', fromAssetId: 'tx_pole_b2_community', sagOverrideM: 0.08 },
  { id: 'seg_lv_t2_02', label: 'LV-F2 LV-T2-01 → LV-T2-02', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_t2_01', to: 'lv_t2_02' },
  { id: 'seg_svc_comm', label: 'Service Drop → Community Centre', feederId: 'LV-F2', circuitKind: 'service_drop', from: 'lv_t2_02', to: 'svc_community_centre', toAssetId: 'bldg_community_centre' },
  { id: 'seg_lv_t2_03', label: 'LV-F2 LV-T2-02 → LV-T2-03', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_t2_02', to: 'lv_t2_03' },
  { id: 'seg_lv_t2_04', label: 'LV-F2 LV-T2-03 → LV-T2-04', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_t2_03', to: 'lv_t2_04' },
  { id: 'seg_lv_s_01', label: 'LV-F2 LV-T2-04 → LV-S01', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_t2_04', to: 'lv_s_01' },
  { id: 'seg_svc_res_s', label: 'Service Drop → South Residential', feederId: 'LV-F2', circuitKind: 'service_drop', from: 'lv_s_01', to: 'svc_res_south', toAssetId: 'bldg_res_south' },
  { id: 'seg_lv_s_02', label: 'LV-F2 LV-S01 → LV-S02', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_s_01', to: 'lv_s_02' },
  { id: 'seg_lv_s_03', label: 'LV-F2 LV-S02 → LV-S03', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_s_02', to: 'lv_s_03' },
  { id: 'seg_lv_e_s2', label: 'LV-F2 LV-S03 → LV-ES02', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_s_03', to: 'lv_e_s2' },
  { id: 'seg_svc_school', label: 'Service Drop → Primary School', feederId: 'LV-F2', circuitKind: 'service_drop', from: 'lv_e_s2', to: 'svc_school', toAssetId: 'bldg_school' },

  // Shared Underbuilt LV east from T2 along MV-P08 -> MV-P09 -> MV-P10 -> Market
  { id: 'seg_lv_u_t2_p08', label: 'LV-F2 Pole T2 → MV-P08 Rack', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'tx_t2_node', to: 'mv_p08', fromAssetId: 'tx_pole_b2_community', sagOverrideM: 0.08 },
  { id: 'seg_lv_u_04', label: 'LV-F2 MV-P08 → MV-P09 Rack', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'mv_p08', to: 'mv_p09' },
  { id: 'seg_lv_u_05', label: 'LV-F2 MV-P09 → MV-P10 Rack', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'mv_p09', to: 'mv_p10' },
  { id: 'seg_lv_e_m1', label: 'LV-F2 MV-P10 → LV-EM01', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'mv_p10', to: 'lv_e_m1' },
  { id: 'seg_lv_e_m2', label: 'LV-F2 LV-EM01 → LV-EM02', feederId: 'LV-F2', circuitKind: 'lv_3phase_neutral', from: 'lv_e_m1', to: 'lv_e_m2' },
  { id: 'seg_svc_mkt', label: 'Service Drop → Marketplace', feederId: 'LV-F2', circuitKind: 'service_drop', from: 'lv_e_m2', to: 'svc_marketplace', toAssetId: 'bldg_marketplace' },

  // LV-F3 from Pole Transformer T3 (100 kVA) -> East Res & Water Pump
  { id: 'seg_lv_e_n1', label: 'LV-F3 Pole T3 → LV-EN01', feederId: 'LV-F3', circuitKind: 'lv_3phase_neutral', from: 'tx_t3_node', to: 'lv_e_n1', fromAssetId: 'tx_pole_b3_east' },
  { id: 'seg_svc_res_e', label: 'Service Drop → East Residential', feederId: 'LV-F3', circuitKind: 'service_drop', from: 'lv_e_n1', to: 'svc_res_east', toAssetId: 'bldg_res_east' },
  { id: 'seg_lv_e_n2', label: 'LV-F3 LV-EN01 → LV-EN02', feederId: 'LV-F3', circuitKind: 'lv_3phase_neutral', from: 'lv_e_n1', to: 'lv_e_n2' },
  { id: 'seg_lv_e_n3', label: 'LV-F3 LV-EN02 → LV-EN03', feederId: 'LV-F3', circuitKind: 'lv_3phase_neutral', from: 'lv_e_n2', to: 'lv_e_n3' },
  { id: 'seg_svc_water', label: 'Service Drop → Water Station', feederId: 'LV-F3', circuitKind: 'service_drop', from: 'lv_e_n3', to: 'svc_water_pump', toAssetId: 'bldg_water_pump' },
];

export function buildDistributionNetwork(
  topologyMode: 'radial' | 'ring' = 'radial',
  config: DistributionDesignConfig = DEFAULT_DISTRIBUTION_DESIGN_CONFIG
): DistributionNetworkGraph {
  const activeRawNodes = RAW_NODES.filter((n) => topologyMode === 'ring' || !n.ringBackupOnly);
  const activeRawEdges = RAW_EDGES.filter((e) => topologyMode === 'ring' || !e.ringBackupOnly);

  const upstreamMap = new Map<string, string[]>();
  const downstreamMap = new Map<string, string[]>();
  const nodeById = new Map<string, RawNodeDef>();

  for (const n of activeRawNodes) {
    nodeById.set(n.id, n);
    upstreamMap.set(n.id, []);
    downstreamMap.set(n.id, []);
  }

  const segments: DistributionSegment[] = activeRawEdges.map((edge) => {
    const fromN = nodeById.get(edge.from)!;
    const toN = nodeById.get(edge.to)!;
    const dx = toN.position[0] - fromN.position[0];
    const dz = toN.position[2] - fromN.position[2];
    const lengthM = Math.round(Math.hypot(dx, dz) * 100) / 100;

    downstreamMap.get(edge.from)?.push(edge.to);
    upstreamMap.get(edge.to)?.push(edge.from);

    const sagM =
      edge.sagOverrideM ??
      (edge.circuitKind === 'mv_3phase'
        ? Math.max(0.14, Math.min(0.42, lengthM * config.mvSagRatio))
        : edge.circuitKind === 'lv_3phase_neutral'
        ? Math.max(0.12, Math.min(0.32, lengthM * config.lvSagRatio))
        : config.serviceSagM);

    const conductorSpec =
      edge.circuitKind === 'mv_3phase'
        ? '3× AAC 95 mm² Bare Aluminum (Rep.)'
        : edge.circuitKind === 'lv_3phase_neutral'
        ? '4-Wire 3φ+N ABC 50/35 mm² (Rep.)'
        : '4-Core Service Drop 16 mm² (Rep.)';

    return {
      id: edge.id,
      label: edge.label,
      feederId: edge.feederId,
      circuitKind: edge.circuitKind,
      voltageKv: edge.circuitKind === 'mv_3phase' ? config.voltageMvKv : config.voltageLvKv,
      fromNodeId: edge.from,
      toNodeId: edge.to,
      sagM: Math.round(sagM * 1000) / 1000,
      lengthM,
      conductorSpec,
      ringBackupOnly: edge.ringBackupOnly,
      fromAssetId: edge.fromAssetId ?? fromN.assetId,
      toAssetId: edge.toAssetId ?? toN.assetId,
    };
  });

  const nodes: DistributionNode[] = activeRawNodes.map((n) => ({
    ...n,
    upstreamNodeIds: upstreamMap.get(n.id) ?? [],
    downstreamNodeIds: downstreamMap.get(n.id) ?? [],
  }));

  const mvPoleSpecs: PoleSpec[] = nodes
    .filter((n) => n.kind === 'mv_pole')
    .map((n) => ({
      id: n.id,
      position: n.position,
      voltageClass: 'MV',
      rotationY: n.rotationY,
      isAngleStay: n.isAngleStay,
      hasSwitch: n.hasDisconnectSwitch,
    }));

  const lvPoleSpecs: PoleSpec[] = nodes
    .filter((n) => n.kind === 'lv_pole')
    .map((n) => ({
      id: n.id,
      position: n.position,
      voltageClass: 'LV',
      rotationY: n.rotationY,
    }));

  // Build compatibility RoutedFeederSpan records for energy-flow animations & spatialLayout validation
  const nodeLookup = new Map(nodes.map((n) => [n.id, n]));
  const buildSpanWaypoints = (
    nodeIds: string[],
    overrideYStart?: number,
    overrideYEnd?: number
  ): [number, number, number][] =>
    nodeIds.map((nid, idx) => {
      const n = nodeLookup.get(nid)!;
      const defaultY =
        n.kind === 'substation_bay'
          ? 6.1
          : n.kind === 'mv_pole'
          ? config.mvCrossarmHeightM
          : n.kind === 'transformer'
          ? 5.2
          : n.kind === 'lv_pole'
          ? config.lvRackTopHeightM
          : n.position[1];
      const y =
        idx === 0 && overrideYStart !== undefined
          ? overrideYStart
          : idx === nodeIds.length - 1 && overrideYEnd !== undefined
          ? overrideYEnd
          : defaultY;
      return [n.position[0], y, n.position[2]];
    });

  const routedFeederSpans: RoutedFeederSpan[] = [
    {
      id: 'mv_sub_t1',
      voltageClass: 'MV',
      fromAssetId: 'substation_eeu',
      toAssetId: 'tx_main_11_04',
      waypoints: buildSpanWaypoints(['substation_mv_bay', 'mv_p01', 'mv_p02', 'mv_p02b', 'tx_main_node'], 6.1, 3.6),
      sagM: 0.25,
    },
    {
      id: 'mv_sub_t2',
      voltageClass: 'MV',
      fromAssetId: 'substation_eeu',
      toAssetId: 'tx_pole_b2_community',
      waypoints: buildSpanWaypoints(
        ['substation_mv_bay', 'mv_p01', 'mv_p02', 'mv_p03', 'mv_p04', 'mv_p05', 'mv_p06', 'mv_p07', 'mv_p08', 'tx_t2_node'],
        6.1,
        6.9
      ),
      sagM: 0.3,
    },
    {
      id: 'mv_t2_t3',
      voltageClass: 'MV',
      fromAssetId: 'substation_eeu',
      toAssetId: 'tx_pole_b3_east',
      waypoints: buildSpanWaypoints(['mv_p08', 'mv_p09', 'mv_p10', 'mv_p11', 'tx_t3_node'], config.mvCrossarmHeightM, 6.9),
      sagM: 0.3,
    },
    {
      id: 'lv_t1_ctrl',
      voltageClass: 'LV',
      fromAssetId: 'tx_main_11_04',
      toAssetId: 'control_centre',
      waypoints: buildSpanWaypoints(
        ['tx_main_node', 'lv_w_01', 'lv_w_02', 'lv_w_03', 'mv_p05', 'mv_p06', 'mv_p07', 'lv_ns_01', 'lv_ns_02', 'ctrl_bus_entry'],
        2.5,
        3.6
      ),
      sagM: 0.22,
    },
    {
      id: 'lv_pv_bess',
      voltageClass: 'LV',
      fromAssetId: 'solar_pv_park',
      toAssetId: 'bess_container',
      waypoints: buildSpanWaypoints(['gen_pv_kiosk', 'lv_pv_01', 'lv_pv_02', 'lv_w_01', 'lv_w_02', 'gen_bess_pcs'], 2.2, 2.8),
      sagM: 0.2,
    },
    {
      id: 'lv_bess_ctrl',
      voltageClass: 'LV',
      fromAssetId: 'bess_container',
      toAssetId: 'control_centre',
      waypoints: buildSpanWaypoints(
        ['gen_bess_pcs', 'lv_w_02', 'lv_w_03', 'mv_p05', 'mv_p06', 'mv_p07', 'lv_ns_01', 'lv_ns_02', 'ctrl_bus_entry'],
        2.8,
        3.6
      ),
      sagM: 0.2,
    },
    {
      id: 'lv_wind_ctrl',
      voltageClass: 'LV',
      fromAssetId: 'wind_turbine_north',
      toAssetId: 'control_centre',
      waypoints: buildSpanWaypoints(
        ['gen_wind_kiosk', 'lv_wind_01', 'lv_wind_02', 'lv_wind_03', 'lv_n_e3', 'lv_n_e2', 'lv_n_e1', 'lv_ns_03', 'lv_ns_02', 'ctrl_bus_entry'],
        2.0,
        3.6
      ),
      sagM: 0.24,
    },
    {
      id: 'lv_ctrl_health',
      voltageClass: 'LV',
      fromAssetId: 'control_centre',
      toAssetId: 'bldg_health_centre',
      waypoints: buildSpanWaypoints(['ctrl_bus_entry', 'lv_ns_02', 'lv_hc_01', 'svc_health_centre'], 3.6, 2.7),
      sagM: 0.18,
    },
    {
      id: 'lv_ctrl_shelter',
      voltageClass: 'LV',
      fromAssetId: 'control_centre',
      toAssetId: 'bldg_emergency_shelter',
      waypoints: buildSpanWaypoints(
        ['ctrl_bus_entry', 'lv_ns_02', 'lv_ns_01', 'mv_p07', 'mv_p06', 'mv_p05', 'lv_w_03', 'lv_w_n0', 'lv_w_n1', 'svc_emergency_shelter'],
        3.6,
        2.6
      ),
      sagM: 0.2,
    },
    {
      id: 'lv_ctrl_resN',
      voltageClass: 'LV',
      fromAssetId: 'control_centre',
      toAssetId: 'bldg_res_north',
      waypoints: buildSpanWaypoints(['ctrl_bus_entry', 'lv_ns_02', 'lv_ns_03', 'lv_n_res1', 'lv_n_res2', 'svc_res_north'], 3.6, 2.6),
      sagM: 0.2,
    },
    {
      id: 'lv_ctrl_t2',
      voltageClass: 'LV',
      fromAssetId: 'control_centre',
      toAssetId: 'tx_pole_b2_community',
      waypoints: buildSpanWaypoints(['ctrl_bus_entry', 'lv_ns_02', 'lv_ns_01', 'mv_p07', 'mv_p08', 'tx_t2_node'], 3.6, 4.9),
      sagM: 0.2,
    },
    {
      id: 'lv_t2_comm',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b2_community',
      toAssetId: 'bldg_community_centre',
      waypoints: buildSpanWaypoints(['tx_t2_node', 'lv_t2_01', 'lv_t2_02', 'svc_community_centre'], 4.9, 2.6),
      sagM: 0.18,
    },
    {
      id: 'lv_t2_resS',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b2_community',
      toAssetId: 'bldg_res_south',
      waypoints: buildSpanWaypoints(['tx_t2_node', 'lv_t2_01', 'lv_t2_02', 'lv_t2_03', 'lv_t2_04', 'lv_s_01', 'svc_res_south'], 4.9, 2.6),
      sagM: 0.2,
    },
    {
      id: 'lv_t2_school',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b2_community',
      toAssetId: 'bldg_school',
      waypoints: buildSpanWaypoints(['tx_t2_node', 'lv_t2_01', 'lv_t2_02', 'lv_t2_03', 'lv_t2_04', 'lv_s_01', 'lv_s_02', 'lv_s_03', 'lv_e_s2', 'svc_school'], 4.9, 2.6),
      sagM: 0.2,
    },
    {
      id: 'lv_t2_mkt',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b2_community',
      toAssetId: 'bldg_marketplace',
      waypoints: buildSpanWaypoints(['tx_t2_node', 'mv_p08', 'mv_p09', 'mv_p10', 'lv_e_m1', 'lv_e_m2', 'svc_marketplace'], 4.9, 2.6),
      sagM: 0.2,
    },
    {
      id: 'lv_t3_resE',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b3_east',
      toAssetId: 'bldg_res_east',
      waypoints: buildSpanWaypoints(['tx_t3_node', 'lv_e_n1', 'svc_res_east'], 4.9, 2.6),
      sagM: 0.18,
    },
    {
      id: 'lv_t3_water',
      voltageClass: 'LV',
      fromAssetId: 'tx_pole_b3_east',
      toAssetId: 'bldg_water_pump',
      waypoints: buildSpanWaypoints(['tx_t3_node', 'lv_e_n1', 'lv_e_n2', 'lv_e_n3', 'svc_water_pump'], 4.9, 2.6),
      sagM: 0.2,
    },
  ];

  return {
    topologyMode,
    config,
    nodes,
    segments,
    mvPoleSpecs,
    lvPoleSpecs,
    routedFeederSpans,
  };
}

/**
 * Computes exact 3D wire attachment points on a pole, transformer bushing, gantry,
 * or building gooseneck weatherhead — never attaching wires to pole centers.
 */
export function getConductorAttachmentPoints(
  node: DistributionNode,
  circuitKind: ConductorCircuitKind,
  side: 'from' | 'to',
  config: DistributionDesignConfig = DEFAULT_DISTRIBUTION_DESIGN_CONFIG
): [number, number, number][] {
  const [x, y, z] = node.position;
  const c = Math.cos(node.rotationY);
  const s = Math.sin(node.rotationY);
  const localToWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * c + lz * s,
    y + ly,
    z - lx * s + lz * c,
  ];

  if (circuitKind === 'mv_3phase') {
    if (node.kind === 'substation_bay') {
      return [-1.4, 0, 1.4].map((dz) => [x + 0.2, 6.08, z + dz]);
    }
    if (node.id === 'tx_main_node') {
      // Pad-mounted 500 kVA transformer 3x HV 11 kV bushings at local [±0.75, 3.6, +0.5]
      return [-0.75, 0, 0.75].map((bx) => [x + bx, 3.6, z + 0.5]);
    }
    if (node.kind === 'transformer') {
      // H-frame pole-mounted transformer primary crossarm dead-end insulators (y = 7.25m)
      return [-0.9, 0, 0.9].map((bx) => [x + bx, 7.25, z]);
    }
    const yIns = config.mvCrossarmHeightM + 0.28;
    return config.mvPhaseOffsetsM.map((px) => localToWorld(px, yIns, 0));
  }

  if (circuitKind === 'lv_3phase_neutral') {
    if (node.id === 'tx_main_node') {
      // LV termination chamber on north side of Main Tx
      return [0, 1, 2, 3].map((idx) => [x + (-0.45 + idx * 0.3), 2.45 - idx * 0.05, z - 1.24]);
    }
    if (node.kind === 'transformer') {
      // Pole-mounted transformer secondary 4-spool take-off rack on south/west side of H-frame
      return [0, 1, 2, 3].map((idx) => [x - 0.55, 5.45 - idx * config.lvSpoolSpacingM, z - 0.12]);
    }
    if (node.kind === 'gen_intertie') {
      return [0, 1, 2, 3].map((idx) => [x, y - idx * 0.12, z]);
    }
    // Both standalone LV poles and underbuilt MV poles use the same vertical 4-spool rack
    const zRack = node.kind === 'mv_pole' ? 0.2 : 0.14;
    return [0, 1, 2, 3].map((idx) =>
      localToWorld(0, config.lvRackTopHeightM - idx * config.lvSpoolSpacingM, zRack)
    );
  }

  // service_drop (LV pole 4-spool rack -> building gooseneck weatherhead)
  if (node.kind === 'building_service') {
    const whY = y;
    return [0, 1, 2, 3].map((idx) => [x + (idx - 1.5) * 0.04, whY - idx * 0.05, z]);
  }
  const zRack = node.kind === 'mv_pole' ? 0.2 : 0.14;
  return [0, 1, 2, 3].map((idx) =>
    localToWorld(side === 'from' ? 0.04 : -0.04, config.lvRackTopHeightM - idx * config.lvSpoolSpacingM, zRack)
  );
}

export interface DistributionTraceResult {
  selectionId: string;
  upstreamNodeIds: Set<string>;
  downstreamNodeIds: Set<string>;
  upstreamSegmentIds: Set<string>;
  downstreamSegmentIds: Set<string>;
  highlightedSegmentIds: Set<string>;
  highlightedNodeIds: Set<string>;
  connectedAssetIds: Set<string>;
}

/**
 * Resolves upstream/downstream nodes, conductor segments, and assets for any selected
 * pole, segment, service drop, transformer, or asset ID.
 */
export function traceDistributionSelection(
  selectionId: string,
  graph: DistributionNetworkGraph
): DistributionTraceResult {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const segById = new Map(graph.segments.map((s) => [s.id, s]));

  const upstreamNodeIds = new Set<string>();
  const downstreamNodeIds = new Set<string>();
  const upstreamSegmentIds = new Set<string>();
  const downstreamSegmentIds = new Set<string>();
  const highlightedSegmentIds = new Set<string>();
  const highlightedNodeIds = new Set<string>();
  const connectedAssetIds = new Set<string>();

  const walkUpstream = (nid: string) => {
    for (const seg of graph.segments) {
      if (seg.toNodeId === nid) {
        upstreamSegmentIds.add(seg.id);
        if (seg.fromAssetId) connectedAssetIds.add(seg.fromAssetId);
        if (!upstreamNodeIds.has(seg.fromNodeId)) {
          upstreamNodeIds.add(seg.fromNodeId);
          const n = nodeById.get(seg.fromNodeId);
          if (n?.assetId) connectedAssetIds.add(n.assetId);
          walkUpstream(seg.fromNodeId);
        }
      }
    }
  };

  const walkDownstream = (nid: string) => {
    for (const seg of graph.segments) {
      if (seg.fromNodeId === nid) {
        downstreamSegmentIds.add(seg.id);
        if (seg.toAssetId) connectedAssetIds.add(seg.toAssetId);
        if (!downstreamNodeIds.has(seg.toNodeId)) {
          downstreamNodeIds.add(seg.toNodeId);
          const n = nodeById.get(seg.toNodeId);
          if (n?.assetId) connectedAssetIds.add(n.assetId);
          walkDownstream(seg.toNodeId);
        }
      }
    }
  };

  if (segById.has(selectionId)) {
    const seg = segById.get(selectionId)!;
    highlightedSegmentIds.add(seg.id);
    highlightedNodeIds.add(seg.fromNodeId);
    highlightedNodeIds.add(seg.toNodeId);
    if (seg.fromAssetId) connectedAssetIds.add(seg.fromAssetId);
    if (seg.toAssetId) connectedAssetIds.add(seg.toAssetId);
    upstreamNodeIds.add(seg.fromNodeId);
    downstreamNodeIds.add(seg.toNodeId);
    walkUpstream(seg.fromNodeId);
    walkDownstream(seg.toNodeId);
  } else if (nodeById.has(selectionId)) {
    highlightedNodeIds.add(selectionId);
    const n = nodeById.get(selectionId)!;
    if (n.assetId) connectedAssetIds.add(n.assetId);
    walkUpstream(selectionId);
    walkDownstream(selectionId);
  } else {
    // Check if selectionId is an assetId linked to one or more nodes
    const matchingNodes = graph.nodes.filter((n) => n.assetId === selectionId);
    for (const n of matchingNodes) {
      highlightedNodeIds.add(n.id);
      walkUpstream(n.id);
      walkDownstream(n.id);
    }
  }

  for (const sid of upstreamSegmentIds) highlightedSegmentIds.add(sid);
  for (const sid of downstreamSegmentIds) highlightedSegmentIds.add(sid);
  for (const nid of upstreamNodeIds) highlightedNodeIds.add(nid);
  for (const nid of downstreamNodeIds) highlightedNodeIds.add(nid);

  return {
    selectionId,
    upstreamNodeIds,
    downstreamNodeIds,
    upstreamSegmentIds,
    downstreamSegmentIds,
    highlightedSegmentIds,
    highlightedNodeIds,
    connectedAssetIds,
  };
}

export function isDistributionSelectionId(id: string, graph: DistributionNetworkGraph): boolean {
  return graph.nodes.some((n) => n.id === id) || graph.segments.some((s) => s.id === id);
}

const TAN_PHI = Math.tan(Math.acos(0.92));

/**
 * Computes synchronized electrical engineering telemetry for any inspected
 * utility pole, MV/LV feeder span, building service drop, or junction.
 */
export function computeDistributionItemTelemetry(
  selectionId: string,
  graph: DistributionNetworkGraph,
  step: HourlySimulationStep,
  params: SimulationParams,
  assets: MicrogridAsset[]
): DistributionTelemetry | null {
  const node = graph.nodes.find((n) => n.id === selectionId);
  const seg = graph.segments.find((s) => s.id === selectionId);
  if (!node && !seg) return null;

  const trace = traceDistributionSelection(selectionId, graph);
  const topologyLabel: 'Radial' | 'Ring Backup' =
    graph.topologyMode === 'ring' ? 'Ring Backup' : 'Radial';

  const downstreamAssetIds = new Set<string>();
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  for (const nid of trace.downstreamNodeIds) {
    const n = nodeById.get(nid);
    if (n?.assetId) downstreamAssetIds.add(n.assetId);
  }
  if (node?.assetId) downstreamAssetIds.add(node.assetId);
  if (seg?.toAssetId) downstreamAssetIds.add(seg.toAssetId);

  const feederId = node?.feederId ?? seg?.feederId ?? 'LV-F1';
  const voltageKv = node?.voltageKv ?? seg?.voltageKv ?? 0.4;
  const ringShare = graph.topologyMode === 'ring' && feederId.startsWith('MV') ? 0.78 : 1.0;

  let activePowerKw = 0;
  if (feederId === 'LV-GEN-PV') {
    activePowerKw = step.pvGenerationKw;
  } else if (feederId === 'LV-GEN-WIND') {
    activePowerKw = step.windGenerationKw;
  } else if (seg?.circuitKind === 'service_drop' && seg.toAssetId) {
    const alloc = step.allocations.find((a) => a.assetId === seg.toAssetId);
    activePowerKw = alloc?.allocatedKw ?? 0;
  } else if (node?.kind === 'building_service' && node.assetId) {
    const alloc = step.allocations.find((a) => a.assetId === node.assetId);
    activePowerKw = alloc?.allocatedKw ?? 0;
  } else if (feederId === 'MV-F1' || feederId === 'MV-RING') {
    activePowerKw = step.gridConnected
      ? Math.max(8, Math.abs(step.gridImportKw - step.gridExportKw) * ringShare)
      : 0;
  } else {
    const matchingAllocs = step.allocations.filter((a) => downstreamAssetIds.has(a.assetId));
    if (matchingAllocs.length > 0) {
      activePowerKw = matchingAllocs.reduce((sum, a) => sum + a.allocatedKw, 0);
    } else if (feederId === 'LV-F3') {
      activePowerKw = step.allocations
        .filter((a) => a.assetId === 'bldg_water_pump' || a.assetId === 'bldg_res_east')
        .reduce((s, a) => s + a.allocatedKw, 0);
    } else if (feederId === 'LV-F2') {
      activePowerKw = step.allocations
        .filter((a) =>
          ['bldg_community_centre', 'bldg_res_south', 'bldg_school', 'bldg_marketplace'].includes(
            a.assetId
          )
        )
        .reduce((s, a) => s + a.allocatedKw, 0);
    } else {
      activePowerKw = step.totalServedKw * 0.45;
    }
  }

  const reactivePowerKvar = Math.round(activePowerKw * TAN_PHI * 100) / 100;
  const apparentPowerKva = activePowerKw / 0.92;
  const currentAmps =
    apparentPowerKva > 0.05
      ? Math.round((apparentPowerKva / (Math.sqrt(3) * voltageKv)) * 100) / 100
      : 0;

  // Representative thermal ampacity ratings (11 kV AAC 95mm² ~290 A, 0.4 kV ABC ~165 A, service drop ~80 A)
  const ratedAmps =
    voltageKv >= 10
      ? 290
      : seg?.circuitKind === 'service_drop' || node?.kind === 'building_service'
      ? 80
      : 165;
  const loadingPct = Math.round((currentAmps / ratedAmps) * 1000) / 10;

  const isFloodBranch =
    params.floodSeverityActive &&
    (feederId === 'LV-F3' ||
      downstreamAssetIds.has('bldg_water_pump') ||
      downstreamAssetIds.has('bldg_res_east'));
  const isDisconnected =
    (voltageKv >= 10 && !step.gridConnected) ||
    (feederId === 'MV-RING' && graph.topologyMode !== 'ring');

  let operationalStatus: DistributionTelemetry['operationalStatus'] = 'Energized';
  if (isFloodBranch) {
    operationalStatus = 'Flood Isolated';
  } else if (isDisconnected) {
    operationalStatus = 'Disconnected';
  } else if (feederId === 'MV-RING' && !step.gridConnected) {
    operationalStatus = 'Standby Ring Tie';
  } else if (loadingPct > 80) {
    operationalStatus = 'High Load';
  }

  const assetName = (aid: string) =>
    assets.find((a) => a.id === aid)?.name.split('(')[0].trim() ?? aid;

  const connectedEquipment = Array.from(
    new Set(
      [...trace.connectedAssetIds, ...(node?.assetId ? [node.assetId] : [])]
        .filter(Boolean)
        .map(assetName)
    )
  );

  const upstreamLabels = Array.from(trace.upstreamNodeIds)
    .slice(0, 4)
    .map((nid) => nodeById.get(nid)?.label ?? nid);
  const downstreamLabels = Array.from(trace.downstreamNodeIds)
    .slice(0, 5)
    .map((nid) => nodeById.get(nid)?.label ?? nid);

  let category: DistributionTelemetry['category'] = 'LV Utility Pole';
  if (seg) {
    category =
      seg.circuitKind === 'mv_3phase'
        ? 'MV 11 kV Feeder Span'
        : seg.circuitKind === 'lv_3phase_neutral'
        ? 'LV 0.4 kV Feeder Span'
        : 'Building Service Drop';
  } else if (node) {
    if (node.kind === 'mv_pole') {
      category = node.downstreamNodeIds.length > 1 ? 'Distribution Junction' : 'MV Utility Pole';
    } else if (node.kind === 'lv_pole') {
      category = node.downstreamNodeIds.length > 1 ? 'Distribution Junction' : 'LV Utility Pole';
    } else if (node.kind === 'transformer') {
      category = 'Distribution Transformer';
    } else if (node.kind === 'building_service') {
      category = 'Building Service Drop';
    }
  }

  return {
    id: selectionId,
    name: node?.label ?? seg?.label ?? selectionId,
    category,
    voltageKvLabel:
      voltageKv >= 10
        ? `${graph.config.voltageMvKv} kV 3-Phase Overhead`
        : `${graph.config.voltageLvKv} kV 3-Phase + Neutral`,
    topologyLabel,
    feederId,
    conductorSpec:
      seg?.conductorSpec ??
      (voltageKv >= 10
        ? '3× AAC 95 mm² Bare Aluminum (Rep.)'
        : '4-Wire 3φ+N ABC 50/35 mm² (Rep.)'),
    spanLengthM: seg?.lengthM ?? 0,
    connectedEquipment:
      connectedEquipment.length > 0 ? connectedEquipment : [feederId],
    upstreamLabels,
    downstreamLabels,
    currentAmps,
    activePowerKw: Math.round(activePowerKw * 100) / 100,
    reactivePowerKvar,
    loadingPct,
    operationalStatus,
    isRepresentativeAssumption: graph.config.isRepresentativeAssumption,
  };
}

export interface DistributionValidationResult {
  valid: boolean;
  errors: string[];
  checkedNodes: number;
  checkedSegments: number;
}

function overlaps2D(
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

/**
 * Validates physical distribution network engineering constraints:
 * - MV and LV max span lengths
 * - Zero poles inside roads or building footprints
 * - Zero conductor segments crossing non-endpoint building roofs
 * - Valid node endpoints and catenary continuity
 */
export function validateDistributionNetwork(
  graph: DistributionNetworkGraph,
  assets: MicrogridAsset[],
  roads: RoadSegmentSpec[] = []
): DistributionValidationResult {
  const errors: string[] = [];
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const buildings = assets.filter((a) => a.type === 'building');

  for (const n of graph.nodes) {
    if (n.kind !== 'mv_pole' && n.kind !== 'lv_pole') continue;
    for (const r of roads) {
      if (overlaps2D(n.position[0], n.position[2], 0.8, 0.8, r.x, r.z, r.width, r.length, 0)) {
        errors.push(`Pole ${n.id} intrudes into road ${r.id}`);
      }
    }
    for (const b of buildings) {
      if (
        overlaps2D(
          n.position[0],
          n.position[2],
          0.9,
          0.9,
          b.position[0],
          b.position[2],
          b.footprint[0],
          b.footprint[2],
          0.3
        )
      ) {
        errors.push(`Pole ${n.id} intrudes into building ${b.id}`);
      }
    }
  }

  for (const seg of graph.segments) {
    const fromN = nodeById.get(seg.fromNodeId);
    const toN = nodeById.get(seg.toNodeId);
    if (!fromN || !toN) {
      errors.push(`Segment ${seg.id} has missing endpoint node`);
      continue;
    }

    const maxSpan =
      seg.circuitKind === 'mv_3phase'
        ? graph.config.mvMaxSpanM
        : graph.config.lvMaxSpanM;
    if (seg.lengthM > maxSpan) {
      errors.push(
        `Segment ${seg.id} length ${seg.lengthM.toFixed(1)}m exceeds max span ${maxSpan}m`
      );
    }

    // Check segment samples do not cross unrelated building footprints
    for (const frac of [0.25, 0.5, 0.75]) {
      const sx = fromN.position[0] + (toN.position[0] - fromN.position[0]) * frac;
      const sz = fromN.position[2] + (toN.position[2] - fromN.position[2]) * frac;
      for (const b of buildings) {
        if (b.id === fromN.assetId || b.id === toN.assetId || b.id === seg.toAssetId) continue;
        if (overlaps2D(sx, sz, 0.5, 0.5, b.position[0], b.position[2], b.footprint[0], b.footprint[2], 0)) {
          errors.push(`Segment ${seg.id} crosses over non-target building ${b.id}`);
        }
      }
    }

    // Verify 3D attachment catenary geometry matches exact endpoints
    const fromPins = getConductorAttachmentPoints(fromN, seg.circuitKind, 'from', graph.config);
    const toPins = getConductorAttachmentPoints(toN, seg.circuitKind, 'to', graph.config);
    if (seg.circuitKind === 'mv_3phase' && (fromPins.length !== 3 || toPins.length !== 3)) {
      errors.push(`MV segment ${seg.id} does not have 3 phase attachment points`);
    }
    if (seg.circuitKind !== 'mv_3phase' && (fromPins.length !== 4 || toPins.length !== 4)) {
      errors.push(`LV segment ${seg.id} does not have 4 attachment points`);
    }
    if (!fromPins[0] || !toPins[0] || seg.sagM <= 0) {
      errors.push(`Segment ${seg.id} invalid catenary parameters`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    checkedNodes: graph.nodes.length,
    checkedSegments: graph.segments.length,
  };
}
