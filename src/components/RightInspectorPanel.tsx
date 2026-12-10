import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info, Sun, X } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  AssetHourAllocation,
  HourlySimulationStep,
  MicrogridAsset,
  RooftopPvSiteSpec,
  RooftopPvSiteTelemetry,
  SimulationParams,
} from '../types/microgrid';
import {
  computeTransformerTelemetry,
  computeTransmissionTelemetry,
  getConnectedAssetIds,
} from '../engine/networkTopology';
import {
  buildDistributionNetwork,
  computeDistributionItemTelemetry,
} from '../engine/distributionNetwork';
import { computeSensorTelemetry } from '../engine/sensorTelemetry';
import {
  CONVENTIONAL_TRANSFORMERS,
  PCC_INTERTIE_SPEC,
  URBAN_BUILDINGS,
  computeUrbanElementTelemetry,
} from '../engine/urbanCityLayout';
import {
  computeSiteDailyEnergyKwh,
  getDefaultRooftopPvCapacitiesMap,
  getRooftopPvSiteByBuildingId,
  getSiteInstalledCapacityKwp,
  getTotalInstalledRooftopPvKwp,
} from '../engine/distributedRooftopPv';

function getPlainLanguageAssetSummary(
  asset: MicrogridAsset,
  step: HourlySimulationStep,
  allocation?: AssetHourAllocation
): string {
  switch (asset.type) {
    case 'solar_pv':
      return `Converts daylight into clean electricity (${step.pvGenerationKw.toFixed(0)} kW simulated now). Cloud cover, sun angle, and panel heat change output continuously.`;
    case 'bess':
      return `Stores surplus solar power during sunny hours and discharges to keep lights and clinics running at night or during outages (currently ${step.batterySocPct.toFixed(0)}% charged).`;
    case 'wind_turbine':
      return `Proposed community wind generator meant to supplement solar during windy afternoons and evenings. Local wind suitability still requires field measurement.`;
    case 'control_centre':
      return `Acts as the neighborhood brain—monitoring weather, battery reserves, and building demand to coordinate proposed priority energy sharing.`;
    case 'substation':
    case 'hv_transmission':
      return step.gridConnected
        ? `Brings electricity from the regional utility network into the neighborhood (${step.gridImportKw.toFixed(0)} kW imported right now).`
        : `Currently offline during a simulated utility outage, leaving the microgrid to run independently.`;
    case 'transformer':
    case 'pole_transformer':
      return `Steps high-voltage distribution power down to safe 400 V / 230 V levels that homes, schools, and clinics can use.`;
    case 'sensor':
      return `Simulated smart meter or weather sensor feeding live voltage, power, and environmental readings to the microgrid controller.`;
    case 'building': {
      const tierLabel =
        allocation?.priority === 1
          ? 'Priority 1 (Critical life-safety service)'
          : allocation?.priority === 2
          ? 'Priority 2 (Important community service)'
          : 'Priority 3 (General neighborhood consumer)';
      return allocation
        ? `${tierLabel}. Currently receiving ${allocation.allocatedKw.toFixed(1)} kW out of ${allocation.demandKw.toFixed(1)} kW requested.`
        : `Community building connected to the local distribution network.`;
    }
    default:
      return asset.description;
  }
}

interface RightInspectorPanelProps {
  assets: MicrogridAsset[];
  selectedAssetId: string;
  onSelectAsset: (id: string) => void;
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  currentStep: HourlySimulationStep;
  allSteps: HourlySimulationStep[];
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  assets,
  selectedAssetId,
  onSelectAsset,
  params,
  onUpdateParams,
  currentStep,
  allSteps,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const [tab, setTab] = useState<'component' | 'parameters'>('component');
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);

  const distributionGraph = buildDistributionNetwork(params.distributionTopology ?? 'radial');
  const distributionTelemetry = computeDistributionItemTelemetry(
    selectedAssetId,
    distributionGraph,
    currentStep,
    params,
    assets
  );
  const urbanTelemetry = !distributionTelemetry
    ? computeUrbanElementTelemetry(selectedAssetId, currentStep)
    : null;

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) ?? assets[0];
  const allocation = !distributionTelemetry && !urbanTelemetry
    ? currentStep.allocations.find((a) => a.assetId === selectedAsset.id)
    : undefined;

  const rooftopSiteSpec = !distributionTelemetry
    ? getRooftopPvSiteByBuildingId(selectedAssetId)
    : undefined;
  const rooftopSiteTelemetry = rooftopSiteSpec
    ? currentStep.distributedPv?.sites.find((s) => s.buildingId === selectedAssetId)
    : undefined;
  const rooftopDaily = rooftopSiteSpec
    ? computeSiteDailyEnergyKwh(allSteps, selectedAssetId)
    : null;
  const totalRooftopKwp = getTotalInstalledRooftopPvKwp(params);

  const pvDailyEnergyKwh = allSteps.slice(0, 24).reduce((s, st) => s + st.pvGenerationKw, 0);
  const pvHistoryData = allSteps.slice(0, 24).map((st) => ({
    hour: st.hourOfDay,
    kw: st.pvGenerationKw,
  }));

  const windDailyEnergyKwh = allSteps.slice(0, 24).reduce((s, st) => s + st.windGenerationKw, 0);
  const windHistoryData = allSteps.slice(0, 24).map((st) => ({
    hour: st.hourOfDay,
    kw: st.windGenerationKw,
  }));

  const usableBessKwh = params.batteryCapacityKwh * (params.batteryHealthPct / 100);
  const transformerTelemetry =
    !distributionTelemetry &&
    (selectedAsset.type === 'transformer' ||
      selectedAsset.type === 'pole_transformer' ||
      selectedAsset.type === 'substation')
      ? computeTransformerTelemetry(selectedAsset, currentStep, params)
      : null;

  const transmissionTelemetry =
    !distributionTelemetry && selectedAsset.type === 'hv_transmission'
      ? computeTransmissionTelemetry(selectedAsset, currentStep)
      : null;

  const sensorTelemetry =
    !distributionTelemetry && selectedAsset.type === 'sensor'
      ? computeSensorTelemetry(selectedAsset, currentStep, allSteps, params, assets)
      : null;

  const connected = getConnectedAssetIds(selectedAsset.id, assets);
  const nextStep = allSteps[(currentStep.hourIndex + 1) % allSteps.length] ?? currentStep;

  return (
    <>
      {mobileOpen && onCloseMobile && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed md:static inset-y-0 right-0 z-40 w-80 md:w-72 lg:w-80 xl:w-[340px] bg-[#0B0F17] border-l border-slate-800 flex flex-col shrink-0 min-h-0 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
        }`}
      >
        {onCloseMobile && (
          <div className="md:hidden px-3 py-2 border-b border-slate-800 flex items-center justify-between bg-[#080B11]">
            <span className="text-xs font-semibold text-slate-200">Component & Parameter Inspector</span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close inspector"
              className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-2 border-b border-slate-800 grid grid-cols-2 gap-1 bg-[#080B11]">
          <button
            type="button"
            onClick={() => setTab('component')}
            className={`py-1.5 px-1.5 lg:px-2.5 text-[11px] lg:text-xs font-medium rounded transition-colors truncate ${
              tab === 'component'
                ? 'bg-slate-800 text-cyan-200 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Component Telemetry
          </button>
          <button
            type="button"
            onClick={() => setTab('parameters')}
            className={`py-1.5 px-1.5 lg:px-2.5 text-[11px] lg:text-xs font-medium rounded transition-colors truncate ${
              tab === 'parameters'
                ? 'bg-slate-800 text-cyan-200 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            System Parameters
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {tab === 'component' ? (
            <>
              <div>
                <label htmlFor="inspector-asset-select" className="block text-[11px] text-slate-400 mb-1">
                  Selected Infrastructure Node / Feeder
                </label>
                <select
                  id="inspector-asset-select"
                  value={selectedAssetId}
                  onChange={(e) => onSelectAsset(e.target.value)}
                  className="w-full bg-[#07090E] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <optgroup label="Microgrid Assets & Buildings">
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="MV (11 kV) & LV (0.4 kV) Utility Poles">
                    {distributionGraph.nodes
                      .filter((n) => n.kind === 'mv_pole' || n.kind === 'lv_pole')
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label} ({n.voltageKv} kV)
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Point of Common Coupling & Conventional City Grid">
                    <option value={PCC_INTERTIE_SPEC.id}>{PCC_INTERTIE_SPEC.name}</option>
                    {CONVENTIONAL_TRANSFORMERS.map((tx) => (
                      <option key={tx.id} value={tx.id}>
                        {tx.name}
                      </option>
                    ))}
                    {URBAN_BUILDINGS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Feeder Spans & Service Drops">
                    {distributionGraph.segments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.lengthM.toFixed(1)} m)
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {urbanTelemetry ? (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {urbanTelemetry.name}
                    </h3>
                    <div
                      className={`text-[11px] font-medium rounded px-2 py-1 border ${
                        urbanTelemetry.gridDomain === 'Point of Common Coupling (PCC)'
                          ? currentStep.gridConnected
                            ? 'text-emerald-200 bg-emerald-950/40 border-emerald-800/50'
                            : 'text-amber-200 bg-amber-950/40 border-amber-800/50'
                          : urbanTelemetry.isEnergized
                          ? 'text-slate-200 bg-slate-800/70 border-slate-700'
                          : 'text-rose-200 bg-rose-950/40 border-rose-800/50'
                      }`}
                    >
                      {urbanTelemetry.badge}
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>{urbanTelemetry.gridDomain}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-cyan-300">{urbanTelemetry.feederId}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <MetricCell
                      label="Operating State"
                      value={urbanTelemetry.statusLabel}
                      accent={
                        urbanTelemetry.gridDomain === 'Point of Common Coupling (PCC)'
                          ? currentStep.gridConnected
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                          : urbanTelemetry.isEnergized
                          ? 'text-slate-200'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell label="Nominal Voltage" value={urbanTelemetry.voltageLabel} />
                  </div>

                  <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-1 text-[11px] text-slate-300">
                    {urbanTelemetry.details.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {urbanTelemetry.description}
                  </p>
                </div>
              ) : distributionTelemetry ? (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {distributionTelemetry.name}
                    </h3>
                    <div className="text-[11px] font-medium text-cyan-200 bg-cyan-950/40 border border-cyan-800/50 rounded px-2 py-1">
                      {distributionTelemetry.category} · ID: {distributionTelemetry.id}
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>{distributionTelemetry.voltageKvLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-cyan-300">
                        {distributionTelemetry.feederId} ({distributionTelemetry.topologyLabel})
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <MetricCell
                      label="Operational Status"
                      value={distributionTelemetry.operationalStatus}
                      accent={
                        distributionTelemetry.operationalStatus === 'Energized'
                          ? 'text-emerald-400'
                          : distributionTelemetry.operationalStatus === 'High Load' ||
                            distributionTelemetry.operationalStatus === 'Standby Ring Tie'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell
                      label="Feeder Topology"
                      value={distributionTelemetry.topologyLabel}
                      accent="text-cyan-300"
                    />
                    <MetricCell
                      label="Line Current (I)"
                      value={`${distributionTelemetry.currentAmps.toFixed(1)} A`}
                      accent="text-cyan-300"
                    />
                    <MetricCell
                      label="Thermal Loading"
                      value={`${distributionTelemetry.loadingPct.toFixed(1)} %`}
                      accent={distributionTelemetry.loadingPct > 80 ? 'text-amber-300' : 'text-emerald-400'}
                    />
                    <MetricCell
                      label="Active Power (P)"
                      value={`${distributionTelemetry.activePowerKw.toFixed(1)} kW`}
                    />
                    <MetricCell
                      label="Reactive Power (Q)"
                      value={`${distributionTelemetry.reactivePowerKvar.toFixed(1)} kVAR`}
                    />
                    <MetricCell
                      label="Conductor Spec"
                      value={distributionTelemetry.conductorSpec}
                    />
                    <MetricCell
                      label={distributionTelemetry.spanLengthM > 0 ? 'Span Length' : 'Pole Class'}
                      value={
                        distributionTelemetry.spanLengthM > 0
                          ? `${distributionTelemetry.spanLengthM.toFixed(1)} m`
                          : distributionTelemetry.voltageKvLabel.includes('11 kV')
                          ? '8.6 m Spun Concrete'
                          : '6.2 m Treated Pole'
                      }
                    />
                  </div>

                  <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-1.5 text-[11px]">
                    <div>
                      <span className="text-slate-500">Connected Equipment:</span>{' '}
                      <span className="text-slate-200">
                        {distributionTelemetry.connectedEquipment.join(', ')}
                      </span>
                    </div>
                    {distributionTelemetry.upstreamLabels.length > 0 && (
                      <div>
                        <span className="text-blue-400">Upstream Path:</span>{' '}
                        <span className="text-slate-300">
                          {distributionTelemetry.upstreamLabels.join(' → ')}
                        </span>
                      </div>
                    )}
                    {distributionTelemetry.downstreamLabels.length > 0 && (
                      <div>
                        <span className="text-emerald-400">Downstream Path:</span>{' '}
                        <span className="text-slate-300">
                          {distributionTelemetry.downstreamLabels.join(' → ')}
                        </span>
                      </div>
                    )}
                    <div className="text-[10px] text-amber-300/90 border-t border-slate-800 pt-1.5">
                      {distributionGraph.config.designBasisNote}
                    </div>
                  </div>
                </div>
              ) : (
                <>
              {/* Asset Header, Plain-Language Summary & Scientific Provenance */}
              <div className="border-t border-slate-800 pt-3 space-y-2">
                <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                  {selectedAsset.name}
                </h3>
                <div className="bg-cyan-950/20 border border-cyan-800/40 rounded p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Info className="w-3 h-3 shrink-0" />
                    <span>In Everyday Terms</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {getPlainLanguageAssetSummary(selectedAsset, currentStep, allocation)}
                  </p>
                </div>
                <div className="text-[11px] font-medium text-amber-300/95 bg-amber-950/30 border border-amber-800/50 rounded px-2 py-1">
                  {selectedAsset.scientificLabel}
                </div>
                <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                  <span className="text-cyan-300">{selectedAsset.layerClass}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAsset.provenance}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{selectedAsset.busId}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {selectedAsset.description}
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Source: {selectedAsset.sourceNote}
                </p>
              </div>

              {/* Solar PV Telemetry */}
              {!distributionTelemetry && selectedAsset.type === 'solar_pv' && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-amber-300">Solar PV Generation Telemetry</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Installed Capacity" value={`${params.pvCapacityKwp} kWp`} />
                    <MetricCell label="Current Output" value={`${currentStep.pvGenerationKw.toFixed(1)} kW`} accent="text-amber-300" />
                    <MetricCell label="Daily Energy (24h)" value={`${pvDailyEnergyKwh.toFixed(0)} kWh`} />
                    <MetricCell label="Solar Irradiance" value={`${currentStep.irradianceWm2.toFixed(0)} W/m²`} />
                    <MetricCell label="Panel Efficiency" value={`${params.panelEfficiencyPct.toFixed(1)} %`} />
                    <MetricCell label="Cell Temperature" value={`${currentStep.cellTempC.toFixed(1)} °C`} />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">24h PV Generation Curve (kW)</div>
                    <div className="h-28 bg-[#07090E] border border-slate-800 rounded p-1.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={pvHistoryData}>
                          <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#64748B' }} interval={5} />
                          <YAxis tick={{ fontSize: 9, fill: '#64748B' }} width={28} />
                          <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                          <Area type="monotone" dataKey="kw" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.22} strokeWidth={1.8} isAnimationActive={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* Wind Turbine Telemetry */}
              {!distributionTelemetry && selectedAsset.type === 'wind_turbine' && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-emerald-300">Proposed Wind Turbine Telemetry</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Rated Capacity" value={`${params.windCapacityKw} kW`} />
                    <MetricCell label="Current Output" value={`${currentStep.windGenerationKw.toFixed(1)} kW`} accent="text-emerald-300" />
                    <MetricCell label="Hub Wind Speed" value={`${currentStep.windSpeedMs.toFixed(1)} m/s`} accent="text-cyan-300" />
                    <MetricCell label="Rotor Speed" value={`${currentStep.windRotorRpm.toFixed(1)} RPM`} />
                    <MetricCell label="Daily Wind Energy" value={`${windDailyEnergyKwh.toFixed(0)} kWh`} />
                    <MetricCell
                      label="Operating State"
                      value={currentStep.windStatus}
                      accent={
                        currentStep.windStatus === 'Generating'
                          ? 'text-emerald-400'
                          : currentStep.windStatus === 'Cut-Out Brake'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }
                    />
                  </div>
                  <div className="text-[10px] text-amber-300/90 bg-[#07090E] border border-amber-900/60 rounded p-2">
                    Proposed infrastructure — research design. Wind-resource suitability at this Adama neighborhood site is unvalidated and requires local 12-month anemometer mast measurements.
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">24h Wind Power Output (kW · Simulated)</div>
                    <div className="h-28 bg-[#07090E] border border-slate-800 rounded p-1.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={windHistoryData}>
                          <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#64748B' }} interval={5} />
                          <YAxis tick={{ fontSize: 9, fill: '#64748B' }} width={28} />
                          <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                          <Area type="monotone" dataKey="kw" stroke="#34D399" fill="#34D399" fillOpacity={0.22} strokeWidth={1.8} isAnimationActive={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* Battery Storage (BESS) Telemetry */}
              {!distributionTelemetry && selectedAsset.type === 'bess' && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-cyan-300">Equipment Specs vs. Simulated Telemetry</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Nominal / Usable" value={`${params.batteryCapacityKwh} / ${usableBessKwh.toFixed(0)} kWh`} />
                    <MetricCell label="Max Charge / Disch." value={`${params.batteryMaxChargeKw} / ${params.batteryMaxDischargeKw} kW`} />
                    <MetricCell label="State of Charge" value={`${currentStep.batterySocPct.toFixed(1)} %`} accent="text-cyan-300" />
                    <MetricCell
                      label={currentStep.batteryPowerKw >= 0 ? 'Charging Power' : 'Discharging Power'}
                      value={`${Math.abs(currentStep.batteryPowerKw).toFixed(1)} kW`}
                      accent={currentStep.batteryPowerKw >= 0 ? 'text-emerald-400' : 'text-amber-300'}
                    />
                    <MetricCell label="Battery Health (SoH)" value={`${params.batteryHealthPct.toFixed(0)} %`} />
                    <MetricCell label="Est. Critical Backup" value={`${currentStep.batteryBackupHours.toFixed(1)} hrs`} />
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-2.5">
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">SoC Reserve Bar</span>
                      <span className="font-mono-tabular text-cyan-300">{currentStep.batterySocPct.toFixed(1)}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-cyan-500 transition-all duration-200"
                        style={{ width: `${Math.min(100, currentStep.batterySocPct)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">
                      Min protected SoC floor: {params.minSocPct}% · Round-trip eff.: {params.roundTripEfficiencyPct}% · Chemistry: LiFePO4 (Representative)
                    </div>
                  </div>
                </div>
              )}

              {/* HV Transmission Corridor Telemetry (All 10 Engineering Parameters) */}
              {transmissionTelemetry && (
                <div className="border-t border-slate-800 pt-2.5 space-y-2">
                  <div className="text-xs font-medium text-blue-300">
                    HV Transmission Line Engineering Telemetry
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <MetricCell label="Nominal Voltage" value="132 / 66 kV (Rep.)" />
                    <MetricCell
                      label="Operating Status"
                      value={transmissionTelemetry.operatingStatus}
                      accent={currentStep.gridConnected ? 'text-emerald-400' : 'text-rose-400'}
                    />
                    <MetricCell label="Circuit Config" value="1-Ckt + Dual OPGW" />
                    <MetricCell label="Number of Phases" value={`${transmissionTelemetry.numberOfPhases}-Phase AC`} />
                    <MetricCell label="Conductor Type" value="ACSR 240/40 mm²" />
                    <MetricCell label="Line Length" value={`${transmissionTelemetry.lineLengthM} m`} />
                    <MetricCell label="Current (I)" value={`${transmissionTelemetry.currentAmps.toFixed(2)} A`} accent="text-cyan-300" />
                    <MetricCell label="Active Power" value={`${transmissionTelemetry.activePowerKw.toFixed(1)} kW`} accent="text-blue-400" />
                    <MetricCell label="Reactive Power" value={`${transmissionTelemetry.reactivePowerKvar.toFixed(1)} kVAR`} />
                    <MetricCell
                      label="Loading (%)"
                      value={`${transmissionTelemetry.loadingPct.toFixed(2)} %`}
                      accent={transmissionTelemetry.loadingPct > 80 ? 'text-amber-400' : 'text-emerald-400'}
                    />
                  </div>
                  <div className="text-[10px] text-amber-300/90 bg-[#07090E] border border-amber-900/60 rounded p-2">
                    Representative transmission voltage, circuit configuration, and ACSR conductor assumptions for study; exact EEU line parameters require utility verification.
                  </div>
                </div>
              )}

              {/* Substation / Pad / Pole Transformer Telemetry */}
              {transformerTelemetry && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-blue-300">
                    {selectedAsset.type === 'substation'
                      ? 'Substation Equipment & Feeder Telemetry'
                      : selectedAsset.type === 'pole_transformer'
                      ? 'Pole-Mounted Transformer Telemetry'
                      : 'Pad-Mounted Transformer Telemetry'}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Rated Capacity" value={`${transformerTelemetry.ratedKva} kVA`} />
                    <MetricCell
                      label="Primary / Secondary"
                      value={`${transformerTelemetry.primaryVoltageKv} / ${transformerTelemetry.secondaryVoltageKv} kV`}
                    />
                    <MetricCell
                      label="Current Loading"
                      value={`${transformerTelemetry.loadingPct.toFixed(1)} %`}
                      accent={
                        transformerTelemetry.operatingStatus === 'Flood Isolated'
                          ? 'text-rose-400'
                          : transformerTelemetry.loadingPct > 80
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }
                    />
                    <MetricCell
                      label="Operating Status"
                      value={transformerTelemetry.operatingStatus}
                      accent={
                        transformerTelemetry.operatingStatus === 'Nominal'
                          ? 'text-emerald-400'
                          : transformerTelemetry.operatingStatus === 'High Load'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell label="Active Power" value={`${transformerTelemetry.activePowerKw.toFixed(1)} kW`} />
                    <MetricCell label="Reactive Power" value={`${transformerTelemetry.reactivePowerKvar.toFixed(1)} kVAR`} />
                    <MetricCell label="Modelled Oil Temp" value={`${transformerTelemetry.oilTempC.toFixed(1)} °C`} />
                    <MetricCell
                      label="Efficiency / Losses"
                      value={`${transformerTelemetry.efficiencyPct.toFixed(1)}% · ${transformerTelemetry.lossesKw.toFixed(2)} kW`}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400 bg-[#07090E] border border-slate-800 rounded p-2 space-y-1">
                    <div>
                      <span className="text-slate-500">Connected Circuits:</span>{' '}
                      <span className="text-slate-200">{transformerTelemetry.connectedCircuits.join(', ')}</span>
                    </div>
                    {selectedAsset.isRepresentativeRating && (
                      <div className="text-[10px] text-amber-300/90">
                        Representative rating & voltage assumed for study; not verified EEU utility nameplate data.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Central AI Microgrid Control Station Interactive SCADA Dashboard */}
              {!distributionTelemetry && selectedAsset.type === 'control_centre' && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-cyan-300">
                    Central AI Control Station SCADA Dashboard
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <MetricCell label="Total Demand" value={`${currentStep.totalDemandKw.toFixed(1)} kW`} />
                    <MetricCell label="Solar PV Gen" value={`${currentStep.pvGenerationKw.toFixed(1)} kW`} accent="text-amber-300" />
                    <MetricCell label="Wind Gen" value={`${currentStep.windGenerationKw.toFixed(1)} kW`} accent="text-emerald-300" />
                    <MetricCell
                      label="BESS SoC / Flow"
                      value={`${currentStep.batterySocPct.toFixed(0)}% · ${currentStep.batteryPowerKw >= 0 ? '+' : ''}${currentStep.batteryPowerKw.toFixed(0)} kW`}
                      accent="text-cyan-300"
                    />
                    <MetricCell
                      label="Grid Import/Exp"
                      value={
                        currentStep.gridConnected
                          ? `${currentStep.gridImportKw.toFixed(0)} / ${currentStep.gridExportKw.toFixed(0)} kW`
                          : 'OFFLINE'
                      }
                      accent={currentStep.gridConnected ? 'text-blue-400' : 'text-rose-400'}
                    />
                    <MetricCell
                      label="Main Tx Loading"
                      value={`${currentStep.transformerLoadingPct.toFixed(1)} %`}
                      accent={currentStep.transformerLoadingPct > 80 ? 'text-amber-300' : 'text-slate-100'}
                    />
                    <MetricCell
                      label="Network Status"
                      value={currentStep.networkStatus}
                      accent={
                        currentStep.networkStatus === 'Nominal'
                          ? 'text-emerald-400'
                          : currentStep.networkStatus === 'Islanded'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell
                      label="Next-Hr Forecast"
                      value={`${nextStep.totalDemandKw.toFixed(0)} kW load`}
                      accent="text-purple-300"
                    />
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-400">EMS Dispatch Mode</span>
                      <span className="font-mono-tabular text-cyan-300 uppercase">{params.strategy.replace('_', ' ')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Priority Allocation (P1/P2/P3)</span>
                      <span className="font-mono-tabular text-slate-200">
                        {currentStep.p1DemandKw > 0 ? ((currentStep.p1ServedKw / currentStep.p1DemandKw) * 100).toFixed(0) : 100}% /{' '}
                        {currentStep.p2DemandKw > 0 ? ((currentStep.p2ServedKw / currentStep.p2DemandKw) * 100).toFixed(0) : 100}% /{' '}
                        {currentStep.p3DemandKw > 0 ? ((currentStep.p3ServedKw / currentStep.p3DemandKw) * 100).toFixed(0) : 100}%
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-1.5">
                      {currentStep.totalUnservedKw > 0.2 || params.floodSeverityActive || !currentStep.gridConnected ? (
                        <span className="text-amber-300">
                          Active Alert: { !currentStep.gridConnected ? 'Main feeder offline (islanded). ' : '' }
                          { params.floodSeverityActive ? 'Bus B3 flood protection relay tripped. ' : '' }
                          { currentStep.totalUnservedKw > 0.2 ? `${currentStep.totalUnservedKw.toFixed(1)} kW non-critical load shed.` : '' }
                        </span>
                      ) : (
                        <span className="text-emerald-400">
                          All SCADA nodes online · Predicted renewable yield {(nextStep.pvForecastKw + nextStep.windForecastKw).toFixed(0)} kW next hour.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Physical Smart Grid Sensor Telemetry & 24h Measurement History */}
              {sensorTelemetry && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-purple-300">Physical Sensor Node Telemetry</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Sensor Type" value={sensorTelemetry.sensorType} />
                    <MetricCell
                      label="Comms Status"
                      value={sensorTelemetry.commStatus}
                      accent={
                        sensorTelemetry.commStatus === 'Online'
                          ? 'text-emerald-400'
                          : sensorTelemetry.commStatus === 'Alert'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell label="Measured Variable" value={sensorTelemetry.measuredVariable} />
                    <MetricCell
                      label="Current Reading"
                      value={`${sensorTelemetry.currentReading} ${sensorTelemetry.unit}`}
                      accent="text-cyan-300"
                    />
                    <MetricCell label={sensorTelemetry.secondaryLabel} value={sensorTelemetry.secondaryValue} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] bg-[#07090E] border border-slate-800 rounded px-2.5 py-1.5">
                    <span className="text-slate-400">Connected Equipment</span>
                    {selectedAsset.connectedAssetId ? (
                      <button
                        type="button"
                        onClick={() => onSelectAsset(selectedAsset.connectedAssetId!)}
                        className="text-cyan-300 hover:text-cyan-200 underline truncate max-w-[165px]"
                      >
                        {sensorTelemetry.connectedEquipment.split('(')[0].trim()}
                      </button>
                    ) : (
                      <span className="text-slate-200 truncate max-w-[165px]">
                        {sensorTelemetry.connectedEquipment}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">
                      24h Sensor History ({sensorTelemetry.unit})
                    </div>
                    <div className="h-28 bg-[#07090E] border border-slate-800 rounded p-1.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={sensorTelemetry.history24h}>
                          <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#64748B' }} interval={5} />
                          <YAxis tick={{ fontSize: 9, fill: '#64748B' }} width={32} />
                          <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                          <Area type="monotone" dataKey="value" stroke="#C084FC" fill="#C084FC" fillOpacity={0.22} strokeWidth={1.8} isAnimationActive={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {!distributionTelemetry && (connected.upstream.size > 0 || connected.downstream.size > 0) && (
                <div className="border-t border-slate-800 pt-3 space-y-2">
                  <div className="text-xs font-medium text-slate-300">Electrical Topology Connections</div>
                  {connected.upstream.size > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-blue-400">Upstream Sources</div>
                      <div className="flex flex-wrap gap-1">
                        {Array.from(connected.upstream).map((uid) => {
                          const target = assets.find((a) => a.id === uid);
                          if (!target) return null;
                          return (
                            <button
                              key={uid}
                              type="button"
                              onClick={() => onSelectAsset(uid)}
                              className="px-2 py-0.5 text-[10px] rounded bg-blue-950/60 border border-blue-800/60 text-blue-200 hover:bg-blue-900/60 truncate max-w-full"
                            >
                              {target.name.split('(')[0].trim()}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {connected.downstream.size > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-emerald-400">Downstream Circuits</div>
                      <div className="flex flex-wrap gap-1">
                        {Array.from(connected.downstream).map((did) => {
                          const target = assets.find((a) => a.id === did);
                          if (!target) return null;
                          return (
                            <button
                              key={did}
                              type="button"
                              onClick={() => onSelectAsset(did)}
                              className="px-2 py-0.5 text-[10px] rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-200 hover:bg-emerald-900/60 truncate max-w-full"
                            >
                              {target.name.split('(')[0].trim()}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!distributionTelemetry && allocation && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="text-xs font-medium text-slate-200">Community Building Load & Allocation</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCell label="Priority Tier" value={`Priority ${allocation.priority}`} />
                    <MetricCell
                      label="Operational Status"
                      value={allocation.status}
                      accent={
                        allocation.status === 'Supplied'
                          ? 'text-emerald-400'
                          : allocation.status === 'Curtailed'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }
                    />
                    <MetricCell label="Hourly Demand" value={`${allocation.demandKw.toFixed(1)} kW`} />
                    <MetricCell label="Power Supplied" value={`${allocation.allocatedKw.toFixed(1)} kW`} accent="text-cyan-300" />
                    <MetricCell label="Demand Served" value={`${allocation.servedPct.toFixed(1)} %`} />
                    <MetricCell label="Unserved Energy" value={`${allocation.unservedKw.toFixed(1)} kW`} accent={allocation.unservedKw > 0.1 ? 'text-rose-400' : 'text-slate-300'} />
                  </div>
                  <div className="bg-[#07090E] border border-slate-800 rounded p-2.5">
                    <div className="text-[10px] text-slate-500 mb-0.5">EMS Allocation Decision</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{allocation.reason}</p>
                  </div>
                </div>
              )}
                </>
              )}

              {rooftopSiteSpec && (
                <RooftopPvInspectorCard
                  spec={rooftopSiteSpec}
                  telemetry={rooftopSiteTelemetry}
                  daily={rooftopDaily}
                  params={params}
                  onUpdateParams={onUpdateParams}
                />
              )}
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 text-[11px] text-slate-300 leading-relaxed">
                Adjust core solar, battery, and outage controls below to test how the simulated
                community responds. Expand advanced parameters for detailed engineering tuning.
              </div>

              <ParameterGroup title="Core Microgrid Controls">
                <SliderParam
                  id="param-pv-cap"
                  label="Solar Park Capacity (kWp)"
                  value={params.pvCapacityKwp}
                  min={80}
                  max={600}
                  step={20}
                  unit="kWp"
                  onChange={(v) => onUpdateParams({ pvCapacityKwp: v })}
                />
                <SliderParam
                  id="param-bess-cap"
                  label="Battery Storage Size (kWh)"
                  value={params.batteryCapacityKwh}
                  min={160}
                  max={1200}
                  step={40}
                  unit="kWh"
                  onChange={(v) => onUpdateParams({ batteryCapacityKwh: v })}
                />
                <SliderParam
                  id="param-cloud"
                  label="Cloud Cover"
                  value={params.cloudCoverPct}
                  min={0}
                  max={95}
                  step={5}
                  unit="%"
                  onChange={(v) => onUpdateParams({ cloudCoverPct: v })}
                />
                <div className="flex items-center justify-between text-xs py-1">
                  <label htmlFor="grid-connected-toggle" className="text-slate-300">
                    Utility Grid Connected
                  </label>
                  <input
                    id="grid-connected-toggle"
                    type="checkbox"
                    checked={params.gridConnected && params.outageDurationHours === 0}
                    onChange={(e) =>
                      onUpdateParams({
                        gridConnected: e.target.checked,
                        outageDurationHours: e.target.checked ? 0 : 24,
                      })
                    }
                    className="accent-cyan-500 w-4 h-4"
                  />
                </div>
                <SliderParam
                  id="param-grid-restore"
                  label="Simulated Outage Duration"
                  value={params.outageDurationHours}
                  min={0}
                  max={params.durationHours}
                  step={2}
                  unit="hrs"
                  onChange={(v) =>
                    onUpdateParams({
                      outageDurationHours: v,
                      gridConnected: v === 0,
                    })
                  }
                />
                <SliderParam
                  id="param-hh-floor"
                  label="Household Lifeline Equity Floor"
                  value={params.minHouseholdEquityFloorPct}
                  min={15}
                  max={60}
                  step={5}
                  unit="%"
                  onChange={(v) => onUpdateParams({ minHouseholdEquityFloorPct: v })}
                />
              </ParameterGroup>

              <button
                type="button"
                onClick={() => setShowAdvancedParams((v) => !v)}
                aria-expanded={showAdvancedParams}
                className="w-full px-3 py-2 rounded border border-slate-700 bg-[#07090E] hover:bg-slate-800 text-xs font-medium text-slate-200 flex items-center justify-between"
              >
                <span>Advanced Engineering Parameters</span>
                {showAdvancedParams ? (
                  <ChevronUp className="w-4 h-4 text-cyan-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-cyan-400" />
                )}
              </button>

              {showAdvancedParams && (
                <div className="space-y-3.5">
                  <ParameterGroup title="Solar & Rooftop PV Details">
                    <SliderParam id="param-irr-scale" label="Solar Irradiance Scale" value={Math.round(params.irradianceScale * 100)} min={30} max={130} step={5} unit="%" onChange={(v) => onUpdateParams({ irradianceScale: v / 100 })} />
                    <SliderParam id="param-panel-eff" label="Panel Efficiency" value={params.panelEfficiencyPct} min={14} max={24} step={0.5} unit="%" onChange={(v) => onUpdateParams({ panelEfficiencyPct: v })} />
                    <SliderParam id="param-temp" label="Ambient Temperature" value={params.ambientTempC} min={12} max={40} step={1} unit="°C" onChange={(v) => onUpdateParams({ ambientTempC: v })} />
                    <div className="border-t border-slate-800 pt-2 mt-1 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="rooftop-pv-enabled-toggle" className="text-slate-300">
                          Distributed Rooftop PV Fleet (13 Bldgs)
                        </label>
                        <input
                          id="rooftop-pv-enabled-toggle"
                          type="checkbox"
                          checked={params.rooftopPvEnabled !== false}
                          onChange={(e) => onUpdateParams({ rooftopPvEnabled: e.target.checked })}
                          className="accent-amber-500 w-4 h-4"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Fleet Installed Capacity</span>
                        <span className="font-mono-tabular text-amber-300">
                          {totalRooftopKwp.toFixed(0)} kWp
                        </span>
                      </div>
                    </div>
                  </ParameterGroup>

                  <ParameterGroup title="Wind Generation (Proposed)">
                    <SliderParam id="param-wind-cap" label="Wind Turbine Capacity" value={params.windCapacityKw} min={0} max={150} step={10} unit="kW" onChange={(v) => onUpdateParams({ windCapacityKw: v })} />
                    <SliderParam id="param-wind-scale" label="Wind Speed Scale" value={Math.round(params.windSpeedScale * 100)} min={30} max={160} step={5} unit="%" onChange={(v) => onUpdateParams({ windSpeedScale: v / 100 })} />
                  </ParameterGroup>

                  <ParameterGroup title="Battery Electrical Limits (BESS)">
                    <SliderParam id="param-bess-chg" label="Max Charge Power" value={params.batteryMaxChargeKw} min={50} max={350} step={10} unit="kW" onChange={(v) => onUpdateParams({ batteryMaxChargeKw: v })} />
                    <SliderParam id="param-bess-dis" label="Max Discharge Power" value={params.batteryMaxDischargeKw} min={50} max={350} step={10} unit="kW" onChange={(v) => onUpdateParams({ batteryMaxDischargeKw: v })} />
                    <SliderParam id="param-init-soc" label="Initial State of Charge" value={params.initialSocPct} min={20} max={95} step={2} unit="%" onChange={(v) => onUpdateParams({ initialSocPct: v })} />
                    <SliderParam id="param-min-soc" label="Min Permitted SoC" value={params.minSocPct} min={10} max={40} step={5} unit="%" onChange={(v) => onUpdateParams({ minSocPct: v })} />
                    <SliderParam id="param-rte" label="Round-Trip Efficiency" value={params.roundTripEfficiencyPct} min={75} max={96} step={1} unit="%" onChange={(v) => onUpdateParams({ roundTripEfficiencyPct: v })} />
                  </ParameterGroup>

                  <ParameterGroup title="Community Peak Demands">
                    <SliderParam id="d-hh" label="Household Demand" value={params.householdPeakKw} min={30} max={180} step={6} unit="kW" onChange={(v) => onUpdateParams({ householdPeakKw: v })} />
                    <SliderParam id="d-hc" label="Health Centre Demand" value={params.healthCentrePeakKw} min={15} max={80} step={2} unit="kW" onChange={(v) => onUpdateParams({ healthCentrePeakKw: v })} />
                    <SliderParam id="d-sc" label="School Demand" value={params.schoolPeakKw} min={5} max={60} step={2} unit="kW" onChange={(v) => onUpdateParams({ schoolPeakKw: v })} />
                    <SliderParam id="d-wp" label="Water Pumping Demand" value={params.waterPumpingPeakKw} min={10} max={70} step={2} unit="kW" onChange={(v) => onUpdateParams({ waterPumpingPeakKw: v })} />
                    <SliderParam id="d-cc" label="Community Centre" value={params.communityCentrePeakKw} min={5} max={50} step={2} unit="kW" onChange={(v) => onUpdateParams({ communityCentrePeakKw: v })} />
                    <SliderParam id="d-bz" label="Market & Businesses" value={params.businessPeakKw} min={10} max={90} step={2} unit="kW" onChange={(v) => onUpdateParams({ businessPeakKw: v })} />
                    <SliderParam id="d-sh" label="Emergency Shelter" value={params.emergencyShelterPeakKw} min={8} max={60} step={2} unit="kW" onChange={(v) => onUpdateParams({ emergencyShelterPeakKw: v })} />
                  </ParameterGroup>

                  <ParameterGroup title="Feeder Topology & Grid Limits">
                    <div className="flex items-center justify-between text-xs py-1">
                      <label htmlFor="distribution-topology-select" className="text-slate-300">
                        11 kV Feeder Topology
                      </label>
                      <select
                        id="distribution-topology-select"
                        value={params.distributionTopology ?? 'radial'}
                        onChange={(e) =>
                          onUpdateParams({
                            distributionTopology: e.target.value as 'radial' | 'ring',
                          })
                        }
                        className="bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-500"
                      >
                        <option value="radial">Radial (Default)</option>
                        <option value="ring">Ring Backup Tie</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between text-xs py-1">
                      <label htmlFor="grid-export-toggle" className="text-slate-300">
                        Permit PV/Wind Grid Export
                      </label>
                      <input
                        id="grid-export-toggle"
                        type="checkbox"
                        checked={params.gridExportPermitted}
                        onChange={(e) => onUpdateParams({ gridExportPermitted: e.target.checked })}
                        className="accent-cyan-500 w-4 h-4"
                      />
                    </div>
                    <SliderParam id="param-grid-limit" label="Grid Import Limit" value={params.gridImportLimitKw} min={50} max={450} step={25} unit="kW" onChange={(v) => onUpdateParams({ gridImportLimitKw: v })} />
                  </ParameterGroup>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

const MetricCell: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent = 'text-slate-100',
}) => (
  <div className="bg-[#07090E] border border-slate-800 rounded px-2.5 py-1.5">
    <div className="text-[10px] text-slate-500 truncate">{label}</div>
    <div className={`text-xs font-mono-tabular font-semibold mt-0.5 leading-tight break-words ${accent}`}>{value}</div>
  </div>
);

const ParameterGroup: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="border border-slate-800 rounded-md p-2.5 bg-[#07090E] space-y-2">
    <div className="text-xs font-semibold text-slate-200 border-b border-slate-800 pb-1.5">{title}</div>
    {children}
  </div>
);

const SliderParam: React.FC<{
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}> = ({ id, label, value, min, max, step, unit, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <label htmlFor={id} className="text-slate-300">
        {label}
      </label>
      <span className="font-mono-tabular text-cyan-300">
        {value} {unit}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-500"
    />
  </div>
);

const RooftopPvInspectorCard: React.FC<{
  spec: RooftopPvSiteSpec;
  telemetry?: RooftopPvSiteTelemetry;
  daily: {
    dailyGenerationKwh: number;
    dailyLocalConsumedKwh: number;
    dailyExportedKwh: number;
  } | null;
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
}> = ({ spec, telemetry, daily, params, onUpdateParams }) => {
  const fleetEnabled = params.rooftopPvEnabled !== false;
  const currentCapacityKwp = getSiteInstalledCapacityKwp(spec, params);
  const status = telemetry?.inverterStatus ?? (fleetEnabled ? 'Standby (Night)' : 'Zero Output (Curtailment)');
  const isGenerating =
    status === 'Generating (Grid-Tied)' || status === 'Islanded (Microgrid Sync)';
  const isIsolated =
    status === 'Anti-Islanding Isolated' || status === 'Flood Isolated';

  const handleCapacitySlider = (nextKwp: number) => {
    onUpdateParams({
      rooftopPvCapacitiesKwp: {
        ...(params.rooftopPvCapacitiesKwp ?? getDefaultRooftopPvCapacitiesMap()),
        [spec.buildingId]: nextKwp,
      },
    });
  };

  return (
    <div className="border-t border-slate-800 pt-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
          <Sun className="w-3.5 h-3.5 shrink-0" />
          <span>Distributed Rooftop Solar PV</span>
        </div>
        <span
          className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
            status === 'Islanded (Microgrid Sync)'
              ? 'bg-cyan-950/50 border-cyan-700/60 text-cyan-200'
              : isGenerating
              ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
              : isIsolated
              ? 'bg-rose-950/50 border-rose-700/60 text-rose-300'
              : 'bg-slate-800/80 border-slate-700 text-slate-300'
          }`}
        >
          {status}
        </span>
      </div>

      <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-1 text-[11px]">
        <div className="flex justify-between gap-2">
          <span className="text-slate-400">Building Type</span>
          <span className="text-slate-200 font-medium text-right">{spec.buildingTypeLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-400">Network Tie</span>
          <span className="text-cyan-300 text-right">
            {spec.connectionScope === 'microgrid_direct'
              ? `Microgrid Bus ${spec.busId}`
              : `Community Solar Tie (${spec.feederId})`}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-400">Smart Meter</span>
          <span className="font-mono-tabular text-slate-200">{spec.smartMeterId} (Bidirectional)</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-400">Isolation Breaker</span>
          <span className="font-mono-tabular text-slate-200">
            {spec.breakerId} · {telemetry?.breakerClosed ? 'Closed' : 'Open'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MetricCell
          label="Installed PV Capacity"
          value={`${(fleetEnabled ? currentCapacityKwp : 0).toFixed(1)} kWp`}
          accent="text-amber-300"
        />
        <MetricCell
          label="Current Generation"
          value={`${(telemetry?.generationKw ?? 0).toFixed(2)} kW`}
          accent={isGenerating ? 'text-emerald-400' : 'text-slate-300'}
        />
        <MetricCell
          label="Daily Generation (24h)"
          value={`${(daily?.dailyGenerationKwh ?? 0).toFixed(1)} kWh`}
        />
        <MetricCell
          label="Building Load"
          value={`${(telemetry?.localDemandKw ?? 0).toFixed(1)} kW`}
        />
        <MetricCell
          label="Local Self-Consumed"
          value={`${(telemetry?.localConsumedKw ?? 0).toFixed(2)} kW`}
          accent="text-emerald-400"
        />
        <MetricCell
          label="Exported to Network"
          value={`${(telemetry?.exportedKw ?? 0).toFixed(2)} kW`}
          accent="text-cyan-300"
        />
      </div>

      <div className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <label htmlFor={`rpv-cap-slider-${spec.buildingId}`} className="text-slate-300">
            Adjust Rooftop PV Size
          </label>
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-amber-300">{currentCapacityKwp} kWp</span>
            {currentCapacityKwp !== spec.defaultCapacityKwp && (
              <button
                type="button"
                onClick={() => handleCapacitySlider(spec.defaultCapacityKwp)}
                className="text-[10px] text-cyan-400 hover:text-cyan-300 underline"
              >
                Reset ({spec.defaultCapacityKwp})
              </button>
            )}
          </div>
        </div>
        <input
          id={`rpv-cap-slider-${spec.buildingId}`}
          type="range"
          min={0}
          max={80}
          step={1}
          disabled={!fleetEnabled}
          value={currentCapacityKwp}
          onChange={(e) => handleCapacitySlider(Number(e.target.value))}
          className="w-full h-1.5 bg-slate-800 rounded appearance-none cursor-pointer accent-amber-500 disabled:opacity-50"
        />
      </div>

      <p className="text-[10px] text-amber-300/85 bg-[#07090E] border border-amber-900/50 rounded p-2 leading-relaxed">
        Representative rooftop PV sizing & inverter model ({spec.tiltDeg}° {spec.mountType.replace('_', ' ')}). Energy storage remains a shared centralized LiFePO4 BESS asset.
      </p>
    </div>
  );
};
