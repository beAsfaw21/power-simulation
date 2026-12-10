import React, { useMemo } from 'react';
import { CheckCircle2, Unplug } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  compareDispatchStrategies,
  getRecommendedOptimalSizing,
} from '../../engine/microgridEngine';
import {
  DispatchStrategy,
  PythonBackendStatus,
  ScenarioId,
  SimulationParams,
  SimulationResult,
} from '../../types/microgrid';

interface AiOptimizationViewProps {
  params: SimulationParams;
  activeScenarioId: ScenarioId;
  result: SimulationResult;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  backendStatus: PythonBackendStatus;
  backendSimLoading?: boolean;
  onOpenBackendConfig: () => void;
}

export const AiOptimizationView: React.FC<AiOptimizationViewProps> = ({
  params,
  activeScenarioId,
  result,
  onUpdateParams,
  backendStatus,
  backendSimLoading = false,
  onOpenBackendConfig,
}) => {
  const strategyRows = useMemo(
    () => compareDispatchStrategies(params, activeScenarioId),
    [params, activeScenarioId]
  );

  const sizingRec = useMemo(() => getRecommendedOptimalSizing(params), [params]);

  const forecastSeries = useMemo(
    () =>
      result.steps.slice(0, 24).map((s) => ({
        time: s.label,
        pvActual: s.pvPotentialKw,
        pvForecast: s.pvForecastKw,
        demandActual: s.totalDemandKw,
        demandForecast: s.forecastDemandKw,
        bessPower: s.batteryPowerKw,
        gridImport: s.gridImportKw,
        soc: s.batterySocPct,
      })),
    [result.steps]
  );

  const strategies: { id: DispatchStrategy; title: string; desc: string }[] = [
    {
      id: 'rule_based',
      title: '1. Basic Rule-Based EMS',
      desc: 'Strict greedy priority cascade (P1 -> P2 -> P3). Simple relay logic, but drains overnight reserves early and can cut households to 0%.',
    },
    {
      id: 'optimization',
      title: '2. Equity-Constrained Optimization',
      desc: 'Reserves overnight P1 life-critical energy and enforces minimum household lifeline equity floor before expanding discretionary loads.',
    },
    {
      id: 'ai_optimization',
      title: '3. AI Forecast + Optimization',
      desc: 'Combines day-ahead solar & load forecasts with predictive BESS pre-charging ahead of scheduled outages or cloudy ramps.',
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Proposed AI Forecasting &amp; Dispatch Strategy Bench (Prototype Demo)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Demonstrates proposed Rule-Based, Equity Optimization, and AI-Forecast + Optimization behaviors under SCN-{activeScenarioId}. Dashed curves show illustrative forecasts; mathematical validation is ongoing.
          </p>
        </div>
      </div>

      {/* Python MILP / ML Backend Connection Banner */}
      <section
        className={`rounded-md border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
          backendStatus.connected
            ? 'bg-emerald-950/20 border-emerald-500/40'
            : 'bg-amber-950/20 border-amber-500/40'
        }`}
      >
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {backendStatus.connected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300">
                  Python Optimization & ML Backend Connected ({result.engineLabel})
                  {backendSimLoading ? ' · Updating...' : ''}
                </span>
              </>
            ) : (
              <>
                <Unplug className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-amber-300">
                  Proposed Strategy Demonstration Mode · Python Optimization Solver Offline
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {backendStatus.connected
              ? `Active dispatch charts reflect live Python FastAPI calculations at ${backendStatus.backendUrl}. Strategy benchmark and sizing sweep below run locally in browser TypeScript for instant sensitivity comparison.`
              : 'The full Python Pyomo/HiGHS MILP solver and scikit-learn forecasting models are still under research integration and currently disconnected. Results below are generated transparently by the browser prototype heuristic to illustrate the proposed control concept.'}
          </p>
        </div>
        {!backendStatus.connected && (
          <button
            type="button"
            onClick={onOpenBackendConfig}
            className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/40 rounded whitespace-nowrap shrink-0"
          >
            Setup Python Backend
          </button>
        )}
      </section>

      {/* Strategy Switcher Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {strategies.map((st) => {
          const active = params.strategy === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onUpdateParams({ strategy: st.id })}
              className={`text-left p-3.5 rounded-md border transition-colors ${
                active
                  ? 'bg-cyan-950/25 border-cyan-500/60'
                  : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{st.title}</span>
                {active && <span className="text-[10px] font-mono-tabular text-cyan-300">Active</span>}
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{st.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Optimal PV & BESS Sizing Recommendation Banner */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-semibold text-cyan-300">
            Prototype Optimal Capacity Sizing (24h Islanded Resilience Sweep)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{sizingRec.rationale}</p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono-tabular">
            <span>Optimal PV: <strong className="text-amber-300">{sizingRec.optimalPvKwp} kWp</strong></span>
            <span className="text-slate-700">/</span>
            <span>Optimal BESS: <strong className="text-cyan-300">{sizingRec.optimalBatteryKwh} kWh</strong></span>
            <span className="text-slate-700">/</span>
            <span>Projected P1 Survival: <strong className="text-emerald-400">{sizingRec.projectedCriticalAvailabilityPct.toFixed(1)}%</strong></span>
            <span className="text-slate-700">/</span>
            <span>Projected LCOE: <strong className="text-slate-100">${sizingRec.projectedLcoeUsd.toFixed(3)}/kWh</strong></span>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdateParams({
              pvCapacityKwp: sizingRec.optimalPvKwp,
              batteryCapacityKwh: sizingRec.optimalBatteryKwh,
            })
          }
          className="px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded whitespace-nowrap"
        >
          Apply Optimal Sizing
        </button>
      </section>

      {/* Forecasted vs Simulated Actual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              Solar PV: AI Forecast vs. Simulated Actual (kW)
            </h3>
            <span className="text-[10px] text-slate-400">Dashed = Forecasted data</span>
          </div>
          <div className="h-60 bg-[#07090E] border border-slate-800 rounded p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={3} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="pvActual" name="Simulated PV (Solid)" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="pvForecast" name="AI Forecast PV (Dashed)" stroke="#38BDF8" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              Community Demand: AI Forecast vs. Simulated Actual (kW)
            </h3>
            <span className="text-[10px] text-slate-400">Dashed = Forecasted data</span>
          </div>
          <div className="h-60 bg-[#07090E] border border-slate-800 rounded p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={3} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="demandActual" name="Simulated Demand (Solid)" stroke="#10B981" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="demandForecast" name="AI Forecast Demand (Dashed)" stroke="#A855F7" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Battery Charging & Grid Import Schedule */}
      <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-2">
        <h3 className="text-sm font-semibold text-slate-200">
          Scheduled Battery Dispatch (+Charge / -Discharge kW) & Grid Import Schedule
        </h3>
        <div className="h-56 bg-[#07090E] border border-slate-800 rounded p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecastSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={2} />
              <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="bessPower" name="BESS Power (+Chg / -Dis)" fill="#06B6D4" isAnimationActive={false} />
              <Bar dataKey="gridImport" name="Grid Import (kW)" fill="#3B82F6" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Side-by-Side Performance Comparison of All 3 EMS Strategies */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Strategy Benchmark Under Identical Scenario (SCN-{activeScenarioId})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Dispatch Strategy</th>
                <th className="py-2 px-3 font-medium text-right">P1 Critical (%)</th>
                <th className="py-2 px-3 font-medium text-right">Household (%)</th>
                <th className="py-2 px-3 font-medium text-right">Total Served (%)</th>
                <th className="py-2 px-3 font-medium text-right">ENS (kWh)</th>
                <th className="py-2 px-3 font-medium text-right">Jain Fairness</th>
                <th className="py-2 px-3 font-medium text-right">LCOE ($/kWh)</th>
                <th className="py-2 pl-3 font-medium text-right">Annualized Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono-tabular">
              {strategyRows.map((r) => (
                <tr
                  key={r.strategy}
                  className={params.strategy === r.strategy ? 'bg-cyan-950/20' : ''}
                >
                  <td className="py-2.5 pr-3 font-sans font-medium text-slate-100">{r.label}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-400">{r.criticalServedPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right text-cyan-300">{r.householdAccessPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right text-slate-200">{r.totalServedPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right text-amber-300">{r.energyNotSuppliedKwh.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-100">{r.jainsFairnessIndex.toFixed(3)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-300">${r.lcoeUsdPerKwh.toFixed(3)}</td>
                  <td className="py-2.5 pl-3 text-right text-slate-300">${r.annualizedCostUsd.toLocaleString()}/yr</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
