import React, { useState } from 'react';
import { Activity, CheckCircle2, Unplug } from 'lucide-react';
import {
  HourlySimulationStep,
  MicrogridAsset,
  PandapowerCheckResponse,
  PythonBackendStatus,
  SimulationParams,
} from '../../types/microgrid';

interface ElectricalNetworkViewProps {
  step: HourlySimulationStep;
  params: SimulationParams;
  assets: MicrogridAsset[];
  onSelectAsset: (id: string) => void;
  backendStatus: PythonBackendStatus;
  onOpenBackendConfig: () => void;
}

export const ElectricalNetworkView: React.FC<ElectricalNetworkViewProps> = ({
  step,
  params,
  onSelectAsset,
  backendStatus,
  onOpenBackendConfig,
}) => {
  const b3Isolated = params.floodSeverityActive;
  const [ppResult, setPpResult] = useState<PandapowerCheckResponse | null>(null);
  const [ppError, setPpError] = useState<string | null>(null);
  const [ppLoading, setPpLoading] = useState(false);

  const b1Kw = step.allocations
    .filter((a) => a.busId === 'B1_CRITICAL')
    .reduce((s, a) => s + a.allocatedKw, 0);
  const b2Kw = step.allocations
    .filter((a) => a.busId === 'B2_COMMUNITY')
    .reduce((s, a) => s + a.allocatedKw, 0);
  const b3Kw = step.allocations
    .filter((a) => a.busId === 'B3_RESIDENTIAL')
    .reduce((s, a) => s + a.allocatedKw, 0);

  const handleRunPandapower = async () => {
    setPpLoading(true);
    setPpError(null);
    try {
      const resp = await fetch('/api/network-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          p_b1_kw: b1Kw,
          p_b2_kw: b2Kw,
          p_b3_kw: b3Kw,
          grid_online: step.gridConnected,
          distribution_topology: params.distributionTopology ?? 'radial',
          backendUrl: backendStatus.backendUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPpResult(null);
        setPpError(data?.error || `HTTP ${resp.status}`);
      } else {
        setPpResult(data as PandapowerCheckResponse);
      }
    } catch {
      setPpResult(null);
      setPpError('Python pandapower backend is disconnected.');
    } finally {
      setPpLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Electrical Network & Intelligent Energy Management
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {params.distributionTopology === 'ring' ? 'Ring-Backup' : 'Radial'} 11/0.4 kV bus-branch topology, voltage profile, and priority-fairness load allocation at {step.label} EAT.
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-300 flex items-center gap-3">
          <span>Tx Loading: <strong className="text-cyan-300">{step.transformerLoadingPct.toFixed(1)}%</strong></span>
          <span className="text-slate-700">/</span>
          <span>Losses: <strong className="text-amber-300">{step.distributionLossesKw.toFixed(2)} kW</strong></span>
          <span className="text-slate-700">/</span>
          <span>State: <strong className="text-emerald-400">{step.networkStatus}</strong></span>
        </div>
      </div>

      {/* Python pandapower AC Power-Flow Connection Status */}
      <section
        className={`rounded-md border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
          backendStatus.connected && backendStatus.libraries?.pandapower
            ? 'bg-emerald-950/20 border-emerald-500/40'
            : 'bg-amber-950/20 border-amber-500/40'
        }`}
      >
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {backendStatus.connected && backendStatus.libraries?.pandapower ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300">
                  Python AC Power-Flow Backend Connected (`pandapower` @ {backendStatus.backendUrl})
                </span>
              </>
            ) : (
              <>
                <Unplug className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-amber-300">
                  Python `pandapower` AC Load-Flow Backend Disconnected ({backendStatus.backendUrl || 'No URL'})
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {backendStatus.connected && backendStatus.libraries?.pandapower
              ? 'Newton-Raphson 11/0.4 kV AC load-flow verification is online. Click to solve the exact bus voltages and line losses for the current hour.'
              : backendStatus.connected
              ? 'FastAPI server is reachable, but `pandapower` is not installed in that Python environment. Showing local TypeScript radial voltage approximation (no fabricated pandapower results).'
              : 'Backend-powered `pandapower` AC load-flow verification is offline. Displaying local TypeScript radial voltage approximation below rather than fabricated solver outputs.'}
          </p>
          {ppError && <p className="text-[11px] text-rose-300 font-medium">{ppError}</p>}
          {ppResult && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono-tabular text-emerald-200">
              <span>Solver: {ppResult.results.solver}</span>
              <span>B1: {ppResult.results.v_b1_pu.toFixed(4)} pu</span>
              <span>B2: {ppResult.results.v_b2_pu.toFixed(4)} pu</span>
              <span>B3: {ppResult.results.v_b3_pu.toFixed(4)} pu</span>
              <span>Line Losses: {ppResult.results.losses_kw.toFixed(3)} kW</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {backendStatus.connected && backendStatus.libraries?.pandapower ? (
            <button
              type="button"
              onClick={handleRunPandapower}
              disabled={ppLoading}
              className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{ppLoading ? 'Solving AC Flow...' : 'Run pandapower AC Check'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenBackendConfig}
              className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/40 rounded whitespace-nowrap"
            >
              Configure / Setup Python Backend
            </button>
          )}
        </div>
      </section>

      {/* Single-Line Electrical Topology Diagram */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Single-Line Distribution Topology ({params.distributionTopology === 'ring' ? 'Ring Backup Model' : 'Prototype Radial Model'})
          </h3>
          <span className="text-[11px] text-slate-400">
            Click any bus component to inspect in sidebar
          </span>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 960 315"
            className="w-full min-w-[740px] h-76 bg-[#07090E] border border-slate-800 rounded"
            role="img"
            aria-label="Single-line electrical diagram of Adama community microgrid"
          >
            {/* 132/66 kV Regional HV Corridor */}
            <g
              className="cursor-pointer"
              onClick={() => onSelectAsset('hv_corridor_132')}
            >
              <rect
                x="14"
                y="18"
                width="145"
                height="48"
                rx="6"
                fill="#0F172A"
                stroke={step.gridConnected ? '#60A5FA' : '#EF4444'}
                strokeWidth="1.5"
              />
              <text x="86" y="38" textAnchor="middle" fill="#BAE6FD" fontSize="10" fontWeight="600">
                132/66 kV HV Corridor
              </text>
              <text x="86" y="54" textAnchor="middle" fill={step.gridConnected ? '#60A5FA' : '#F87171'} fontSize="10" fontFamily="monospace">
                {step.gridConnected ? 'Energized' : 'Offline'}
              </text>
            </g>
            <line
              x1="86"
              y1="66"
              x2="86"
              y2="95"
              stroke={step.gridConnected ? '#3B82F6' : '#EF4444'}
              strokeWidth="2"
              strokeDasharray={step.gridConnected ? undefined : '4 4'}
            />

            {/* Grid Substation Node */}
            <g
              className="cursor-pointer"
              onClick={() => onSelectAsset('substation_eeu')}
            >
              <rect
                x="24"
                y="95"
                width="130"
                height="80"
                rx="6"
                fill="#0F172A"
                stroke={step.gridConnected ? '#3B82F6' : '#EF4444'}
                strokeWidth="2"
              />
              <text x="89" y="122" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="600">
                EEU Grid (15/11 kV)
              </text>
              <text x="89" y="142" textAnchor="middle" fill={step.gridConnected ? '#60A5FA' : '#F87171'} fontSize="11" fontFamily="monospace">
                {step.gridConnected ? `${step.gridImportKw.toFixed(1)} kW` : 'OUTAGE'}
              </text>
              <text x="89" y="160" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                V: {step.busVoltagesPu.B0_GRID.toFixed(3)} pu
              </text>
            </g>

            {/* Line: Grid -> Tx */}
            <line
              x1="154"
              y1="135"
              x2="225"
              y2="135"
              stroke={step.gridConnected ? '#3B82F6' : '#EF4444'}
              strokeWidth="2.5"
              strokeDasharray={step.gridConnected ? undefined : '5 5'}
            />

            {/* Main 500 kVA Transformer */}
            <g
              className="cursor-pointer"
              onClick={() => onSelectAsset('tx_main_11_04')}
            >
              <rect x="225" y="95" width="120" height="80" rx="6" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
              <circle cx="272" cy="126" r="11" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
              <circle cx="292" cy="126" r="11" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
              <text x="285" y="152" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="600">
                Tx 11/0.4 kV · 500 kVA
              </text>
              <text x="285" y="166" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="monospace">
                Load {step.transformerLoadingPct.toFixed(1)}%
              </text>
            </g>

            {/* Main 0.4 kV Microgrid AC Busbar */}
            <line x1="345" y1="135" x2="430" y2="135" stroke="#06B6D4" strokeWidth="3" />
            <line x1="430" y1="35" x2="430" y2="265" stroke="#06B6D4" strokeWidth="4" />

            {/* PV, Wind & BESS Infeed to AC Busbar */}
            <g className="cursor-pointer" onClick={() => onSelectAsset('solar_pv_park')}>
              <rect x="225" y="14" width="145" height="54" rx="6" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="297" y="34" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="600">
                Solar PV ({params.pvCapacityKwp} kWp)
              </text>
              <text x="297" y="52" textAnchor="middle" fill="#F59E0B" fontSize="10.5" fontFamily="monospace">
                {step.pvGenerationKw.toFixed(1)} kW ({step.irradianceWm2.toFixed(0)} W/m²)
              </text>
            </g>
            <line x1="370" y1="41" x2="430" y2="41" stroke="#F59E0B" strokeWidth="2.2" />

            <g className="cursor-pointer" onClick={() => onSelectAsset('wind_turbine_north')}>
              <rect x="14" y="210" width="145" height="54" rx="6" fill="#0F172A" stroke="#34D399" strokeWidth="1.5" />
              <text x="86" y="230" textAnchor="middle" fill="#A7F3D0" fontSize="10.5" fontWeight="600">
                Wind ({params.windCapacityKw} kW · Proposed)
              </text>
              <text x="86" y="248" textAnchor="middle" fill="#34D399" fontSize="10.5" fontFamily="monospace">
                {step.windGenerationKw.toFixed(1)} kW ({step.windSpeedMs.toFixed(1)} m/s)
              </text>
            </g>
            <line x1="159" y1="274" x2="430" y2="274" stroke="#34D399" strokeWidth="1.8" opacity="0.8" />
            <line x1="86" y1="264" x2="86" y2="274" stroke="#34D399" strokeWidth="1.8" opacity="0.8" />
            <line x1="430" y1="265" x2="430" y2="274" stroke="#06B6D4" strokeWidth="3" />

            <g className="cursor-pointer" onClick={() => onSelectAsset('bess_container')}>
              <rect x="225" y="198" width="145" height="54" rx="6" fill="#0F172A" stroke="#06B6D4" strokeWidth="1.5" />
              <text x="297" y="218" textAnchor="middle" fill="#BAE6FD" fontSize="10.5" fontWeight="600">
                BESS ({params.batteryCapacityKwh} kWh)
              </text>
              <text x="297" y="236" textAnchor="middle" fill="#22D3EE" fontSize="10.5" fontFamily="monospace">
                SoC {step.batterySocPct.toFixed(1)}% · {step.batteryPowerKw >= 0 ? `+${step.batteryPowerKw.toFixed(1)}` : step.batteryPowerKw.toFixed(1)} kW
              </text>
            </g>
            <line x1="370" y1="225" x2="430" y2="225" stroke="#06B6D4" strokeWidth="2.2" />

            {/* Downstream Radial Buses */}
            {/* Bus B1 Critical */}
            <line x1="430" y1="54" x2="544" y2="54" stroke="#10B981" strokeWidth="2.2" />
            <g className="cursor-pointer" onClick={() => onSelectAsset('bldg_health_centre')}>
              <rect x="544" y="18" width="400" height="70" rx="6" fill="#0F172A" stroke="#10B981" strokeWidth="1.5" />
              <text x="560" y="40" fill="#A7F3D0" fontSize="11" fontWeight="600">
                Bus B1 · Life-Critical & Control (P1/P2)
              </text>
              <text x="560" y="60" fill="#CBD5E1" fontSize="9.5">
                Health Centre · Shelter · AI EMS Hub
              </text>
              <text x="928" y="40" textAnchor="end" fill="#34D399" fontSize="11" fontFamily="monospace">
                {step.busVoltagesPu.B1_CRITICAL.toFixed(3)} pu
              </text>
              <text x="928" y="60" textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                P1: {step.p1ServedKw.toFixed(1)}/{step.p1DemandKw.toFixed(1)} kW
              </text>
            </g>

            {/* Bus B2 Community (fed via Pole Tx T2 160 kVA) */}
            <line x1="430" y1="136" x2="465" y2="136" stroke="#06B6D4" strokeWidth="2.2" />
            <g className="cursor-pointer" onClick={() => onSelectAsset('tx_pole_b2_community')}>
              <rect x="465" y="115" width="62" height="42" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
              <text x="496" y="133" textAnchor="middle" fill="#BAE6FD" fontSize="9" fontWeight="600">Pole T2</text>
              <text x="496" y="147" textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="monospace">160 kVA</text>
            </g>
            <line x1="527" y1="136" x2="544" y2="136" stroke="#06B6D4" strokeWidth="2.2" />
            <g className="cursor-pointer" onClick={() => onSelectAsset('bldg_community_centre')}>
              <rect x="544" y="102" width="400" height="70" rx="6" fill="#0F172A" stroke="#06B6D4" strokeWidth="1.5" />
              <text x="560" y="124" fill="#A5F3FC" fontSize="11" fontWeight="600">
                Bus B2 · Community & Western Homes (P2/P3)
              </text>
              <text x="560" y="144" fill="#CBD5E1" fontSize="9.5">
                School · Community Centre · N & S Homes
              </text>
              <text x="928" y="124" textAnchor="end" fill="#22D3EE" fontSize="11" fontFamily="monospace">
                {step.busVoltagesPu.B2_COMMUNITY.toFixed(3)} pu
              </text>
              <text x="928" y="144" textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                P2: {step.p2ServedKw.toFixed(1)}/{step.p2DemandKw.toFixed(1)} kW
              </text>
            </g>

            {/* Bus B3 East / Flood-Exposed (fed via Pole Tx T3 100 kVA) */}
            <line
              x1="430"
              y1="218"
              x2="465"
              y2="218"
              stroke={b3Isolated ? '#EF4444' : '#F59E0B'}
              strokeWidth="2.2"
              strokeDasharray={b3Isolated ? '5 5' : undefined}
            />
            <g className="cursor-pointer" onClick={() => onSelectAsset('tx_pole_b3_east')}>
              <rect
                x="465"
                y="197"
                width="62"
                height="42"
                rx="4"
                fill="#0F172A"
                stroke={b3Isolated ? '#EF4444' : '#F59E0B'}
                strokeWidth="1.5"
              />
              <text x="496" y="215" textAnchor="middle" fill={b3Isolated ? '#FCA5A5' : '#FDE68A'} fontSize="9" fontWeight="600">Pole T3</text>
              <text x="496" y="229" textAnchor="middle" fill={b3Isolated ? '#F87171' : '#FBBF24'} fontSize="9" fontFamily="monospace">100 kVA</text>
            </g>
            <line
              x1="527"
              y1="218"
              x2="544"
              y2="218"
              stroke={b3Isolated ? '#EF4444' : '#F59E0B'}
              strokeWidth="2.2"
              strokeDasharray={b3Isolated ? '5 5' : undefined}
            />
            <g className="cursor-pointer" onClick={() => onSelectAsset('bldg_water_pump')}>
              <rect
                x="544"
                y="186"
                width="400"
                height="70"
                rx="6"
                fill="#0F172A"
                stroke={b3Isolated ? '#EF4444' : '#F59E0B'}
                strokeWidth="1.5"
              />
              <text x="560" y="208" fill={b3Isolated ? '#FCA5A5' : '#FDE68A'} fontSize="11" fontWeight="600">
                Bus B3 · Eastern Drainage {b3Isolated ? '(ISOLATED)' : ''}
              </text>
              <text x="560" y="228" fill="#CBD5E1" fontSize="9.5">
                Water Pump (P1) · Market · East Homes
              </text>
              <text x="928" y="208" textAnchor="end" fill={b3Isolated ? '#F87171' : '#FBBF24'} fontSize="11" fontFamily="monospace">
                {b3Isolated ? '0.000 pu' : `${step.busVoltagesPu.B3_RESIDENTIAL.toFixed(3)} pu`}
              </text>
              <text x="928" y="228" textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                P3: {step.p3ServedKw.toFixed(1)}/{step.p3DemandKw.toFixed(1)} kW
              </text>
            </g>
            {/* Optional 11 kV Ring Backup Tie connecting Bus B3 back toward Grid Bus B0 */}
            {params.distributionTopology === 'ring' && (
              <g className="cursor-pointer" onClick={() => onSelectAsset('mv_r09')}>
                <polyline
                  points="496,239 496,296 190,296 190,135"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
                <rect x="295" y="284" width="154" height="20" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1" />
                <text x="372" y="297" textAnchor="middle" fill="#BAE6FD" fontSize="9" fontFamily="monospace">
                  11 kV Ring Backup Tie (SW-RING)
                </text>
              </g>
            )}
          </svg>
        </div>
      </section>

      {/* Intelligent Community Energy Management Allocation Ledger */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-200">
              EMS Community Load Allocation & Curtailment Decisions ({step.label})
            </h3>
            <p className="text-xs text-slate-400">
              Priority 1 protects life-critical health/water circuits; equity floor ({params.minHouseholdEquityFloorPct}%) prevents household blackout when P1 is secure.
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-slate-300">
            Total Supplied: <span className="text-cyan-300">{step.totalServedKw.toFixed(1)} kW</span> / {step.totalDemandKw.toFixed(1)} kW
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Facility / Load</th>
                <th className="py-2 px-2 font-medium">Priority</th>
                <th className="py-2 px-2 font-medium text-right">Demand (kW)</th>
                <th className="py-2 px-2 font-medium text-right">Supplied (kW)</th>
                <th className="py-2 px-2 font-medium text-right">Served (%)</th>
                <th className="py-2 px-2 font-medium text-right">Unserved (kW)</th>
                <th className="py-2 px-2 font-medium">Status</th>
                <th className="py-2 pl-3 font-medium">EMS Allocation Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {step.allocations.map((row) => {
                const statusClass =
                  row.status === 'Supplied'
                    ? 'text-emerald-400'
                    : row.status === 'Curtailed'
                    ? 'text-amber-400'
                    : 'text-rose-400';

                return (
                  <tr
                    key={row.assetId}
                    onClick={() => onSelectAsset(row.assetId)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pr-3 font-medium text-slate-200 whitespace-nowrap">
                      {row.assetName}
                    </td>
                    <td className="py-2.5 px-2 font-mono-tabular text-slate-300 whitespace-nowrap">
                      {row.priority === 1
                        ? 'P1 · Critical'
                        : row.priority === 2
                        ? 'P2 · Essential'
                        : 'P3 · Livelihood'}
                    </td>
                    <td className="py-2.5 px-2 font-mono-tabular text-right text-slate-300">
                      {row.demandKw.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 font-mono-tabular text-right text-cyan-300 font-medium">
                      {row.allocatedKw.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 font-mono-tabular text-right text-slate-200">
                      {row.servedPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-2 font-mono-tabular text-right text-rose-300">
                      {row.unservedKw.toFixed(1)}
                    </td>
                    <td className={`py-2.5 px-2 font-medium whitespace-nowrap ${statusClass}`}>
                      {row.status}
                    </td>
                    <td className="py-2.5 pl-3 text-slate-400 max-w-md">{row.reason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
