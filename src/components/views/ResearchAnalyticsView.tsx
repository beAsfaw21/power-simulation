import React, { useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { Image as ImageIcon, Sun } from 'lucide-react';
import { runMicrogridSimulation } from '../../engine/microgridEngine';
import { SCENARIOS } from '../../data/adamaDefaults';
import { SimulationParams, SimulationResult } from '../../types/microgrid';
import { exportSvgChartAsPng } from '../../utils/exportUtils';

interface ResearchAnalyticsViewProps {
  result: SimulationResult;
  params: SimulationParams;
  onOpenRooftopDashboard?: () => void;
}

type AnalyticsTab = 'technical' | 'economic' | 'resilience' | 'equity';

export const ResearchAnalyticsView: React.FC<ResearchAnalyticsViewProps> = ({
  result,
  params,
  onOpenRooftopDashboard,
}) => {
  const [tab, setTab] = useState<AnalyticsTab>('technical');
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const m = result.summary;

  const hourlyData = useMemo(
    () =>
      result.steps.map((s) => ({
        time: s.label,
        demand: s.totalDemandKw,
        pv: s.pvGenerationKw,
        wind: s.windGenerationKw,
        grid: s.gridImportKw,
        bessDis: Math.max(0, -s.batteryPowerKw),
        soc: s.batterySocPct,
        unserved: s.totalUnservedKw,
        vB1: s.busVoltagesPu.B1_CRITICAL,
        vB2: s.busVoltagesPu.B2_COMMUNITY,
        vB3: s.busVoltagesPu.B3_RESIDENTIAL,
      })),
    [result.steps]
  );

  // Compute 6h, 24h, 72h outage performance for Resilience tab
  const outageBenchmarks = useMemo(() => {
    const ids = ['B', 'C', 'D'] as const;
    return ids.map((id) => {
      const sc = SCENARIOS.find((s) => s.id === id)!;
      const r = runMicrogridSimulation({ ...params, ...sc.patchParams }, id);
      return {
        name: sc.shortTitle,
        criticalPct: r.summary.criticalLoadServedPct,
        householdPct: r.summary.householdAccessPct,
        totalPct: r.summary.totalCommunityDemandServedPct,
        ensKwh: r.summary.energyNotSuppliedKwh,
      };
    });
  }, [params]);

  const categoryAllocation = [
    { category: 'Priority 1 (Life-Critical)', servedPct: m.categoryShares.priority1Pct },
    { category: 'Priority 2 (Essential)', servedPct: m.categoryShares.priority2Pct },
    { category: 'Priority 3 (Households & Market)', servedPct: m.categoryShares.priority3Pct },
    { category: 'Households Only', servedPct: m.householdAccessPct },
  ];

  const costBreakdown = [
    { item: 'Solar PV CAPEX', amount: params.pvCapacityKwp * 950 },
    { item: 'Wind CAPEX (Prop.)', amount: params.windCapacityKw * 1850 },
    { item: 'BESS CAPEX', amount: params.batteryCapacityKwh * 320 },
    { item: 'Balance of System', amount: 48000 },
    { item: 'Annualized Total Cost', amount: m.annualizedCostUsd },
    { item: 'Annual OPEX', amount: m.annualOpexUsd },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-5 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Impact &amp; Research Dashboard (SCN-{result.scenarioId} · Simulated Prototype)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Simulated technical, illustrative cost, resilience, and fairness metrics with plain-language explanations. Cost and outage values reflect model assumptions under ongoing validation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[#0B0F17] border border-slate-800 rounded p-1">
            {(['technical', 'economic', 'resilience', 'equity'] as AnalyticsTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1 text-xs font-medium rounded capitalize whitespace-nowrap transition-colors ${
                  tab === t ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              exportSvgChartAsPng(chartContainerRef.current, `adama_${tab}_chart_SCN-${result.scenarioId}.png`)
            }
            className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
            <span>Save Chart PNG</span>
          </button>
        </div>
      </div>

      {tab === 'technical' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <ExplainedMetric
              label="Total Demand"
              value={`${m.totalDemandKwh.toFixed(0)} kWh`}
              help="Sum of hourly electricity requested across all 7 community sectors."
            />
            <ExplainedMetric
              label="Solar + Wind Gen"
              value={`${(m.solarGenerationKwh + m.windGenerationKwh).toFixed(0)} kWh`}
              help={`Solar PV ${m.solarGenerationKwh.toFixed(0)} kWh + Proposed Wind ${m.windGenerationKwh.toFixed(0)} kWh.`}
              accent="text-amber-300"
            />
            <ExplainedMetric
              label="Grid Imports"
              value={`${m.gridImportKwh.toFixed(0)} kWh`}
              help="Electricity drawn from the 15 kV EEU main feeder when connected."
              accent="text-blue-400"
            />
            <ExplainedMetric
              label="Renewable Share"
              value={`${m.renewableSharePct.toFixed(1)} %`}
              help="Percentage of supplied community energy met locally by PV and stored solar."
              accent="text-emerald-400"
            />
            <ExplainedMetric
              label="Energy Not Supplied"
              value={`${m.energyNotSuppliedKwh.toFixed(1)} kWh`}
              help="Demand that could not be served due to outages, capacity caps, or flood isolation."
              accent={m.energyNotSuppliedKwh > 5 ? 'text-rose-400' : 'text-slate-200'}
            />
            <ExplainedMetric
              label="Critical Load Served"
              value={`${m.criticalLoadServedPct.toFixed(1)} %`}
              help="Share of Priority 1 life-critical demand (Health Centre & Water) successfully supplied."
              accent="text-emerald-400"
            />
            <ExplainedMetric
              label="Battery Throughput"
              value={`${m.batteryThroughputKwh.toFixed(0)} kWh`}
              help="Total energy cycled through the LiFePO4 battery over the simulation horizon."
            />
            <ExplainedMetric
              label="Max Voltage Deviation"
              value={`${m.maxVoltageDeviationPct.toFixed(2)} %`}
              help="Peak per-unit voltage drop from nominal 1.000 pu on energized 0.4 kV buses."
            />
            <ExplainedMetric
              label="Distribution Losses"
              value={`${m.distributionLossesKwh.toFixed(1)} kWh`}
              help="Estimated I²R resistive line losses across overhead radial conductors."
            />
            <ExplainedMetric
              label="Final Battery SoC"
              value={`${m.finalSocPct.toFixed(1)} %`}
              help="Remaining battery energy percentage at the end of the simulation window."
              accent="text-cyan-300"
            />
          </div>

          <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sun className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-medium text-slate-100">
                  Distributed Community Rooftop Solar PV ({(m.distributedRooftopCapacityKwp ?? 0).toFixed(0)} kWp across 13 buildings)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Daily Rooftop Yield: <span className="font-mono-tabular text-amber-300">{(m.distributedRooftopGenerationKwh ?? 0).toFixed(1)} kWh</span> ·{' '}
                  Local Self-Consumed: <span className="font-mono-tabular text-emerald-400">{(m.distributedRooftopLocalConsumedKwh ?? 0).toFixed(1)} kWh</span> ·{' '}
                  Network Exported: <span className="font-mono-tabular text-cyan-300">{(m.distributedRooftopExportedKwh ?? 0).toFixed(1)} kWh</span>
                </div>
              </div>
            </div>
            {onOpenRooftopDashboard && (
              <button
                type="button"
                onClick={onOpenRooftopDashboard}
                className="px-3 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-medium whitespace-nowrap"
              >
                Open Rooftop Solar Dashboard
              </button>
            )}
          </div>

          <div ref={chartContainerRef} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
              <h3 className="text-sm font-semibold text-slate-200 mb-2">
                Hourly Energy Dispatch Balance (kW)
              </h3>
              <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={3} />
                    <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="pv" name="Solar PV" stackId="1" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.35} isAnimationActive={false} />
                    <Area type="monotone" dataKey="wind" name="Wind (Prop.)" stackId="1" stroke="#34D399" fill="#34D399" fillOpacity={0.35} isAnimationActive={false} />
                    <Area type="monotone" dataKey="bessDis" name="BESS Discharge" stackId="1" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.35} isAnimationActive={false} />
                    <Area type="monotone" dataKey="grid" name="Grid Import" stackId="1" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} isAnimationActive={false} />
                    <Line type="monotone" dataKey="demand" name="Total Demand" stroke="#F8FAFC" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
              <h3 className="text-sm font-semibold text-slate-200 mb-2">
                Battery SoC (%) & Unserved Energy (kW)
              </h3>
              <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hourlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={3} />
                    <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="soc" name="Battery SoC (%)" stroke="#06B6D4" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="unserved" name="Unserved Load (kW)" stroke="#EF4444" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'economic' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
            <ExplainedMetric
              label="Initial Capital Expenditure (CAPEX)"
              value={`$${m.capexUsd.toLocaleString()}`}
              help="Estimated upfront investment for PV array ($950/kWp), BESS ($320/kWh), and balance of system ($48k)."
              accent="text-cyan-300"
            />
            <ExplainedMetric
              label="Annual Operating Expenditure (OPEX)"
              value={`$${m.annualOpexUsd.toLocaleString()} / yr`}
              help="Annual maintenance, inverter servicing, and local operator overhead."
            />
            <ExplainedMetric
              label="Total Annualized Cost"
              value={`$${m.annualizedCostUsd.toLocaleString()} / yr`}
              help="Capital recovery (8% discount, 20-yr life) + battery replacement reserve + OPEX + net grid purchases."
            />
            <ExplainedMetric
              label="Levelized Cost of Energy (LCOE)"
              value={`$${m.lcoeUsdPerKwh.toFixed(3)} / kWh`}
              help="Average lifetime cost per kWh supplied. Higher than subsidized grid power due to disaster-resilience storage."
              accent="text-amber-300"
            />
            <ExplainedMetric
              label="Estimated Payback Period"
              value={m.estimatedPaybackYears ? `${m.estimatedPaybackYears} yrs` : 'Resilience-Driven'}
              help="Simple payback against low EEU tariff alone; ignores avoided outage & health clinic losses."
            />
            <ExplainedMetric
              label="Battery Replacement Assumption"
              value="Year 10 (65% cost)"
              help={m.batteryReplacementAssumption}
            />
          </div>

          <div ref={chartContainerRef} className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Capital & Annualized Cost Structure (USD)
            </h3>
            <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="item" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                  <Bar dataKey="amount" name="USD ($)" fill="#06B6D4" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'resilience' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <ExplainedMetric
              label="Autonomous Operation Hours"
              value={`${m.autonomousHours} hrs`}
              help="Simulated outage hours where Priority 1 life-critical services remained >=95% powered without grid."
              accent="text-emerald-400"
            />
            <ExplainedMetric
              label="Critical-Service Availability"
              value={`${m.criticalServiceAvailabilityPct.toFixed(1)} %`}
              help="Overall percentage of Health Centre and Water Pumping demand fulfilled."
            />
            <ExplainedMetric
              label="Community Demand Served"
              value={`${m.totalCommunityDemandServedPct.toFixed(1)} %`}
              help="Aggregate fraction of total neighborhood electricity demand successfully served."
            />
            <ExplainedMetric
              label="Grid Restoration Resync Time"
              value={`${m.recoveryTimeHours} hrs`}
              help="Estimated controlled breaker synchronization time once utility feeder returns."
            />
          </div>

          <div ref={chartContainerRef} className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Outage Duration Stress Benchmark: 6h vs. 24h vs. 72h Outage (%)
            </h3>
            <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={outageBenchmarks}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="criticalPct" name="P1 Critical Served (%)" fill="#10B981" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="householdPct" name="Household Access (%)" fill="#06B6D4" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="totalPct" name="Total Demand Served (%)" fill="#3B82F6" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'equity' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <ExplainedMetric
              label="Jain's Fairness Index"
              value={`${m.jainsFairnessIndex.toFixed(3)} / 1.000`}
              help="Mathematical equity score across all non-isolated community sectors: 1.0 means every group receives an identical share of its need."
              accent="text-cyan-300"
            />
            <ExplainedMetric
              label="Household Electricity Access"
              value={`${m.householdAccessPct.toFixed(1)} %`}
              help="Percentage of residential electricity demand met across North, South, and East clusters."
              accent="text-emerald-400"
            />
            <ExplainedMetric
              label="Essential-Service Access (P2)"
              value={`${m.essentialServiceAccessPct.toFixed(1)} %`}
              help="Share of Shelter, Community Centre, and School electricity served."
            />
          </div>

          <div ref={chartContainerRef} className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Energy Allocation Equity by Community User Category (%)
            </h3>
            <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryAllocation} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <YAxis type="category" dataKey="category" width={190} tick={{ fontSize: 11, fill: '#CBD5E1' }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                  <Bar dataKey="servedPct" name="Demand Served (%)" fill="#10B981" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ExplainedMetric: React.FC<{
  label: string;
  value: string;
  help: string;
  accent?: string;
}> = ({ label, value, help, accent = 'text-slate-100' }) => (
  <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-3 flex flex-col justify-between gap-1.5">
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-lg font-mono-tabular font-semibold mt-0.5 ${accent}`}>{value}</div>
    </div>
    <p className="text-[11px] text-slate-500 leading-snug">{help}</p>
  </div>
);
