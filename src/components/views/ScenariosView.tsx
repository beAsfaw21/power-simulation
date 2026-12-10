import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { Download } from 'lucide-react';
import { SCENARIOS } from '../../data/adamaDefaults';
import { runMicrogridSimulation } from '../../engine/microgridEngine';
import {
  ScenarioDefinition,
  ScenarioId,
  SimulationParams,
} from '../../types/microgrid';
import { exportScenarioComparisonCsv } from '../../utils/exportUtils';

interface ScenariosViewProps {
  activeScenarioId: ScenarioId;
  params: SimulationParams;
  onSelectScenario: (scenario: ScenarioDefinition) => void;
}

export const ScenariosView: React.FC<ScenariosViewProps> = ({
  activeScenarioId,
  params,
  onSelectScenario,
}) => {
  const allComparisons = useMemo(() => {
    return SCENARIOS.map((sc) => {
      const scParams: SimulationParams = {
        ...params,
        ...sc.patchParams,
      };
      return {
        scenario: sc,
        result: runMicrogridSimulation(scParams, sc.id),
      };
    });
  }, [params]);

  const normalBaseline = allComparisons.find((c) => c.scenario.id === 'A')!;
  const activeComparison = allComparisons.find((c) => c.scenario.id === activeScenarioId) ?? normalBaseline;

  const chartData = [
    {
      metric: 'Critical Served (%)',
      Normal: normalBaseline.result.summary.criticalLoadServedPct,
      Active: activeComparison.result.summary.criticalLoadServedPct,
    },
    {
      metric: 'Household Access (%)',
      Normal: normalBaseline.result.summary.householdAccessPct,
      Active: activeComparison.result.summary.householdAccessPct,
    },
    {
      metric: 'Community Served (%)',
      Normal: normalBaseline.result.summary.totalCommunityDemandServedPct,
      Active: activeComparison.result.summary.totalCommunityDemandServedPct,
    },
    {
      metric: 'Renewable Share (%)',
      Normal: normalBaseline.result.summary.renewableSharePct,
      Active: activeComparison.result.summary.renewableSharePct,
    },
    {
      metric: 'Fairness (×100)',
      Normal: Math.round(normalBaseline.result.summary.jainsFairnessIndex * 1000) / 10,
      Active: Math.round(activeComparison.result.summary.jainsFairnessIndex * 1000) / 10,
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Disaster &amp; Resilience Scenario Library (Illustrative Scenarios A–I)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Simulated outage, weather, battery aging, flood isolation, and demand surge test cases compared against Normal Operation (SCN-A). All outputs are prototype simulations, not field measurements.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportScenarioComparisonCsv(allComparisons)}
          className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded flex items-center gap-1.5 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-cyan-400" />
          <span>Export Scenario Matrix CSV</span>
        </button>
      </div>

      {/* Scenario Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {allComparisons.map(({ scenario, result }) => {
          const isActive = scenario.id === activeScenarioId;
          const m = result.summary;
          return (
            <div
              key={scenario.id}
              className={`rounded-md border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                isActive
                  ? 'bg-cyan-950/20 border-cyan-500/60'
                  : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular text-cyan-300 font-semibold">
                    {scenario.code} · {scenario.name}
                  </span>
                  <span className="text-[10px] text-slate-500">{scenario.provenance}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{scenario.summary}</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Assumption: {scenario.hazardAssumption}
                </p>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
                  <div>
                    <div className="text-[10px] text-slate-500">P1 Critical</div>
                    <div className={m.criticalLoadServedPct >= 95 ? 'text-emerald-400' : 'text-amber-400'}>
                      {m.criticalLoadServedPct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Household</div>
                    <div className="text-slate-200">{m.householdAccessPct.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">ENS</div>
                    <div className={m.energyNotSuppliedKwh > 10 ? 'text-rose-400' : 'text-slate-300'}>
                      {m.energyNotSuppliedKwh.toFixed(0)} kWh
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectScenario(scenario)}
                  className={`w-full py-1.5 px-3 rounded text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {isActive ? 'Active in 3D Twin' : `Run ${scenario.code}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Side-by-Side Comparison Against Normal Operation */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-200">
              Active Scenario ({activeComparison.scenario.code}: {activeComparison.scenario.name}) vs. Normal Operation (SCN-A)
            </h3>
            <p className="text-xs text-slate-400">
              All values reflect deterministic prototype simulation outputs under current system sizing ({params.pvCapacityKwp} kWp PV / {params.batteryCapacityKwh} kWh BESS).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="metric" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Normal" name="SCN-A Normal" fill="#3B82F6" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Active" name={`${activeComparison.scenario.code} Active`} fill="#06B6D4" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Performance Metric</th>
                  <th className="py-2 px-3 font-medium text-right">SCN-A Normal</th>
                  <th className="py-2 px-3 font-medium text-right">{activeComparison.scenario.code} Active</th>
                  <th className="py-2 pl-3 font-medium text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono-tabular">
                <DeltaRow
                  label="Priority 1 Critical Served (%)"
                  base={normalBaseline.result.summary.criticalLoadServedPct}
                  curr={activeComparison.result.summary.criticalLoadServedPct}
                  unit="%"
                  higherBetter={true}
                />
                <DeltaRow
                  label="Household Access (%)"
                  base={normalBaseline.result.summary.householdAccessPct}
                  curr={activeComparison.result.summary.householdAccessPct}
                  unit="%"
                  higherBetter={true}
                />
                <DeltaRow
                  label="Energy Not Supplied (kWh)"
                  base={normalBaseline.result.summary.energyNotSuppliedKwh}
                  curr={activeComparison.result.summary.energyNotSuppliedKwh}
                  unit=" kWh"
                  higherBetter={false}
                />
                <DeltaRow
                  label="Jain's Fairness Index (0–1)"
                  base={normalBaseline.result.summary.jainsFairnessIndex}
                  curr={activeComparison.result.summary.jainsFairnessIndex}
                  unit=""
                  higherBetter={true}
                  decimals={3}
                />
                <DeltaRow
                  label="Renewable Energy Share (%)"
                  base={normalBaseline.result.summary.renewableSharePct}
                  curr={activeComparison.result.summary.renewableSharePct}
                  unit="%"
                  higherBetter={true}
                />
                <DeltaRow
                  label="Autonomous Outage Hours"
                  base={normalBaseline.result.summary.autonomousHours}
                  curr={activeComparison.result.summary.autonomousHours}
                  unit=" h"
                  higherBetter={true}
                  decimals={0}
                />
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};

const DeltaRow: React.FC<{
  label: string;
  base: number;
  curr: number;
  unit: string;
  higherBetter: boolean;
  decimals?: number;
}> = ({ label, base, curr, unit, higherBetter, decimals = 1 }) => {
  const diff = curr - base;
  const good = higherBetter ? diff >= 0 : diff <= 0;
  const tone = Math.abs(diff) < 0.01 ? 'text-slate-400' : good ? 'text-emerald-400' : 'text-amber-400';

  return (
    <tr>
      <td className="py-2 pr-3 font-sans text-slate-300">{label}</td>
      <td className="py-2 px-3 text-right text-slate-400">
        {base.toFixed(decimals)}{unit}
      </td>
      <td className="py-2 px-3 text-right text-slate-100 font-medium">
        {curr.toFixed(decimals)}{unit}
      </td>
      <td className={`py-2 pl-3 text-right ${tone}`}>
        {diff >= 0 ? `+${diff.toFixed(decimals)}` : diff.toFixed(decimals)}{unit}
      </td>
    </tr>
  );
};
