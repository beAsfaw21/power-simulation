import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  Sun,
  BatteryCharging,
  ShieldCheck,
  RotateCcw,
  Eye,
  AlertTriangle,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import {
  HourlySimulationStep,
  RooftopPvCategory,
  RooftopPvConnectionScope,
  RooftopPvInverterStatus,
  SimulationParams,
} from '../../types/microgrid';
import {
  DISTRIBUTED_ROOFTOP_PV_SITES,
  ROOFTOP_PV_CATEGORY_LABELS,
  computeDistributedRooftopPvStep,
  computeSiteDailyEnergyKwh,
  getDefaultRooftopPvCapacitiesMap,
} from '../../engine/distributedRooftopPv';

interface CommunityRooftopSolarViewProps {
  currentStep: HourlySimulationStep;
  allSteps: HourlySimulationStep[];
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  onInspectIn3D: (buildingId: string) => void;
}

export const CommunityRooftopSolarView: React.FC<CommunityRooftopSolarViewProps> = ({
  currentStep,
  allSteps,
  params,
  onUpdateParams,
  onInspectIn3D,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | RooftopPvCategory>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | RooftopPvConnectionScope>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const rooftopSummary = useMemo(() => {
    if (currentStep.distributedPv) return currentStep.distributedPv;
    return computeDistributedRooftopPvStep({
      irradianceWm2: currentStep.irradianceWm2,
      solarAzimuthDeg: currentStep.solarAzimuthDeg ?? 180,
      ambientTempC: currentStep.airTempC ?? params.ambientTempC,
      weatherCondition: currentStep.weatherCondition ?? 'clear_sky',
      rainfallMmPerHr: currentStep.rainfallMmPerHr ?? 0,
      hourOfDay: currentStep.hourOfDay,
      gridConnected: currentStep.gridConnected,
      floodActive: params.floodSeverityActive,
      params,
      centralizedParkKw: currentStep.pvGenerationKw,
    });
  }, [currentStep, params]);

  const dailyTotals = useMemo(() => {
    let genKwh = 0;
    let localKwh = 0;
    let exportKwh = 0;
    for (const st of allSteps.slice(0, 24)) {
      if (st.distributedPv) {
        genKwh += st.distributedPv.totalGenerationKw;
        localKwh += st.distributedPv.totalLocalConsumedKw;
        exportKwh += st.distributedPv.totalExportedKw;
      }
    }
    return {
      genKwh: Math.round(genKwh * 10) / 10,
      localKwh: Math.round(localKwh * 10) / 10,
      exportKwh: Math.round(exportKwh * 10) / 10,
    };
  }, [allSteps]);

  const hourlyComparisonData = useMemo(
    () =>
      allSteps.slice(0, 24).map((st) => {
        const dpv = st.distributedPv;
        return {
          time: st.label,
          centralizedParkKw: Math.round(st.pvGenerationKw * 10) / 10,
          distributedRooftopKw: dpv ? dpv.totalGenerationKw : 0,
          rooftopLocalKw: dpv ? dpv.totalLocalConsumedKw : 0,
          rooftopExportedKw: dpv ? dpv.totalExportedKw : 0,
        };
      }),
    [allSteps]
  );

  const categoryChartData = useMemo(
    () =>
      rooftopSummary.byCategory.map((c) => {
        const shortLabelMap: Record<RooftopPvCategory, string> = {
          university: 'University',
          stadium: 'Stadium',
          apartment: 'Apartments',
          school: 'Schools',
          commercial: 'Commercial',
          health: 'Health Clinic',
          civic: 'Public Hall',
          residential: 'Residential',
          daycare: 'Daycare',
        };
        return {
          category: shortLabelMap[c.category] ?? c.label,
          capacityKwp: c.capacityKwp,
          localConsumedKw: c.localConsumedKw,
          exportedKw: c.exportedKw,
          generationKw: c.generationKw,
        };
      }),
    [rooftopSummary.byCategory]
  );

  const dailyBySiteMap = useMemo(() => {
    const out = new Map<string, ReturnType<typeof computeSiteDailyEnergyKwh>>();
    for (const spec of DISTRIBUTED_ROOFTOP_PV_SITES) {
      out.set(spec.buildingId, computeSiteDailyEnergyKwh(allSteps, spec.buildingId));
    }
    return out;
  }, [allSteps]);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooftopSummary.sites.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (scopeFilter !== 'all' && s.connectionScope !== scopeFilter) return false;
      if (
        q &&
        !s.buildingName.toLowerCase().includes(q) &&
        !s.buildingTypeLabel.toLowerCase().includes(q) &&
        !s.smartMeterId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rooftopSummary.sites, categoryFilter, scopeFilter, searchQuery]);

  const handleCapacityChange = (buildingId: string, nextKwp: number) => {
    const clamped = Math.max(0, Math.min(120, Math.round(nextKwp * 2) / 2));
    onUpdateParams({
      rooftopPvCapacitiesKwp: {
        ...(params.rooftopPvCapacitiesKwp ?? getDefaultRooftopPvCapacitiesMap()),
        [buildingId]: clamped,
      },
    });
  };

  const handleResetAllCapacities = () => {
    onUpdateParams({
      rooftopPvEnabled: true,
      rooftopPvCapacitiesKwp: getDefaultRooftopPvCapacitiesMap(),
    });
  };

  const fleetEnabled = params.rooftopPvEnabled !== false;

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-5 bg-[#07090E]">
      {/* Header & Fleet Master Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-slate-100">
              Community Distributed Rooftop Solar PV Dashboard
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Selective rooftop PV prosumers across Adama ({rooftopSummary.totalSiteCount} participating buildings) coupled with real-time irradiance, temperature derating, and IEEE 1547 protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={fleetEnabled}
              onChange={(e) => onUpdateParams({ rooftopPvEnabled: e.target.checked })}
              className="accent-amber-500 w-3.5 h-3.5"
            />
            <span>Rooftop PV Fleet Active</span>
          </label>
          <button
            type="button"
            onClick={handleResetAllCapacities}
            className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Reset Fleet Capacities</span>
          </button>
        </div>
      </div>

      {/* Representative Assumption & Grid Scope Banner */}
      <div className="bg-amber-950/20 border border-amber-800/50 rounded-md px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5 text-amber-200/95">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-medium">
              Representative Community Rooftop Sizing & Selective Participation Model
            </div>
            <p className="text-[11px] text-amber-200/80 leading-relaxed">
              {rooftopSummary.totalSiteCount} participating buildings (~38% illustrative research adoption) host rooftop or carport solar PV—including Adama University campus buildings, selected apartments, villas, schools, markets, public halls, and Adama Stadium. Remaining residential homes, non-selected apartments, University Faculty & Cafeteria blocks, and neighboring clinics stay conventional grid consumers with 0 kWp PV.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-cyan-200 bg-[#0B0F17] border border-slate-800 rounded px-2.5 py-1.5 shrink-0">
          <BatteryCharging className="w-4 h-4 text-cyan-400" />
          <div>
            <div className="font-medium">Shared Centralized BESS Asset</div>
            <div className="text-[10px] text-slate-400">
              {params.batteryCapacityKwh} kWh LiFePO4 ({currentStep.batterySocPct.toFixed(0)}% SoC) — no per-house batteries
            </div>
          </div>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Total Rooftop PV Capacity"
          value={`${rooftopSummary.totalCapacityKwp.toFixed(0)} kWp`}
          sub={`${rooftopSummary.totalSiteCount} participating buildings · Park: ${params.pvCapacityKwp} kWp`}
          accent="text-amber-300"
        />
        <KpiCard
          label="Current Rooftop Generation"
          value={`${rooftopSummary.totalGenerationKw.toFixed(1)} kW`}
          sub={`${rooftopSummary.activeSiteCount}/${rooftopSummary.totalSiteCount} inverters active · ${currentStep.irradianceWm2.toFixed(0)} W/m²`}
          accent="text-emerald-400"
        />
        <KpiCard
          label="Local Self-Consumption / Export"
          value={`${rooftopSummary.totalLocalConsumedKw.toFixed(1)} / ${rooftopSummary.totalExportedKw.toFixed(1)} kW`}
          sub={`24h yield: ${dailyTotals.genKwh.toFixed(0)} kWh (${dailyTotals.exportKwh.toFixed(0)} kWh exported)`}
          accent="text-cyan-300"
        />
        <KpiCard
          label="Participating Building Demand"
          value={`${rooftopSummary.participatingDemandKw.toFixed(1)} kW`}
          sub={`Grid tie: ${currentStep.gridConnected ? 'Synchronized' : 'EEU Outage (IEEE 1547 active)'}`}
          accent={currentStep.gridConnected ? 'text-slate-100' : 'text-amber-300'}
        />
      </div>

      {/* Adama University Campus Solar Generation Summary */}
      {(() => {
        const uniSites = rooftopSummary.sites.filter((s) => s.category === 'university');
        if (uniSites.length === 0) return null;
        const uniCapKwp = uniSites.reduce((acc, s) => acc + s.installedCapacityKwp, 0);
        const uniGenKw = uniSites.reduce((acc, s) => acc + s.generationKw, 0);
        const uniLocalKw = uniSites.reduce((acc, s) => acc + s.localConsumedKw, 0);
        const uniExportKw = uniSites.reduce((acc, s) => acc + s.exportedKw, 0);
        const uniDailyKwh = uniSites.reduce(
          (acc, s) => acc + (dailyBySiteMap.get(s.buildingId)?.dailyGenerationKwh ?? 0),
          0
        );
        return (
          <div className="bg-[#0B0F17] border border-cyan-900/50 rounded-md p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-cyan-200">
                  Adama University Campus Solar Generation ({uniCapKwp.toFixed(0)} kWp Across 4 of 6 Campus Buildings)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Illustrative Adama campus solar integration: Lecture Halls, Central Library, Administration & Senate, and Engineering Labs generate daytime power while Faculty & Cafeteria blocks remain conventional grid loads.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
                <span className="text-amber-300 font-semibold">{uniGenKw.toFixed(1)} kW live</span>
                <span className="text-emerald-400">{uniLocalKw.toFixed(1)} kW campus use</span>
                <span className="text-cyan-300">{uniExportKw.toFixed(1)} kW feeder export</span>
                <span className="text-slate-300">{uniDailyKwh.toFixed(0)} kWh / 24h</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {uniSites.map((us) => {
                const daily = dailyBySiteMap.get(us.buildingId);
                return (
                  <div
                    key={us.siteId}
                    className="bg-[#07090E] border border-slate-800 rounded p-2.5 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-slate-100">{us.buildingName}</div>
                        <div className="text-[10px] text-slate-400">{us.buildingTypeLabel}</div>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-amber-300 font-semibold shrink-0">
                        {us.installedCapacityKwp} kWp
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-300">
                      <span className="text-emerald-400">{us.generationKw.toFixed(1)} kW</span>
                      <span>{daily ? `${daily.dailyGenerationKwh.toFixed(0)} kWh/d` : '—'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      <span className="text-[10px] text-slate-500">{us.smartMeterId}</span>
                      <button
                        type="button"
                        onClick={() => onInspectIn3D(us.buildingId)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-900/60 border border-slate-700 text-cyan-200 text-[10px] inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Inspect 3D</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-200">
              24-Hour Solar Yield: Centralized PV Park vs. Distributed Rooftop Fleet (kW)
            </h3>
            <span className="text-[11px] font-mono-tabular text-amber-300">
              24h Rooftop: {dailyTotals.genKwh.toFixed(0)} kWh
            </span>
          </div>
          <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={3} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="centralizedParkKw"
                  name="Centralized PV Park (kW)"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.22}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="distributedRooftopKw"
                  name="Distributed Rooftop PV (kW)"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.32}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="rooftopExportedKw"
                  name="Rooftop Export to Network (kW)"
                  stroke="#06B6D4"
                  fill="#06B6D4"
                  fillOpacity={0.22}
                  strokeWidth={1.6}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-200">
              Building Category Breakdown: Capacity vs. Instant Local Use & Export
            </h3>
            <span className="text-[11px] text-slate-400">Live at {currentStep.label}</span>
          </div>
          <div className="h-64 bg-[#07090E] border border-slate-800 rounded p-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={0} angle={-15} textAnchor="end" height={44} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0B0F17', borderColor: '#334155', fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="capacityKwp" name="Installed (kWp)" fill="#F59E0B" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="localConsumedKw" name="Local Use (kW)" fill="#10B981" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="exportedKw" name="Exported (kW)" fill="#06B6D4" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {rooftopSummary.byCategory.map((cat) => (
          <button
            key={cat.category}
            type="button"
            onClick={() => setCategoryFilter((prev) => (prev === cat.category ? 'all' : cat.category))}
            className={`text-left rounded-md border p-2.5 transition-colors ${
              categoryFilter === cat.category
                ? 'bg-cyan-950/40 border-cyan-500/60'
                : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="text-[10px] text-slate-400 truncate" title={cat.label}>
              {cat.label}
            </div>
            <div className="text-sm font-mono-tabular font-semibold text-amber-300 mt-0.5">
              {cat.capacityKwp.toFixed(0)} kWp
            </div>
            <div className="text-[10px] text-emerald-400 font-mono-tabular mt-0.5">
              {cat.generationKw.toFixed(1)} kW live
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {cat.siteCount} {cat.siteCount === 1 ? 'building' : 'buildings'}
            </div>
          </button>
        ))}
      </div>

      {/* Participating Buildings Interactive Fleet Table */}
      <div className="bg-[#0B0F17] border border-slate-800 rounded-md overflow-hidden">
        <div className="p-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Participating Rooftop PV Fleet & Smart Meter Telemetry
            </h3>
            <p className="text-[11px] text-slate-400">
              Adjust installed kWp per building to study distributed solar penetration, local self-consumption, and feeder exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter building or meter ID..."
              className="bg-[#07090E] border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <select
              aria-label="Filter by building category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | RooftopPvCategory)}
              className="bg-[#07090E] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Categories</option>
              {(Object.keys(ROOFTOP_PV_CATEGORY_LABELS) as RooftopPvCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {ROOFTOP_PV_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by grid connection scope"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'all' | RooftopPvConnectionScope)}
              className="bg-[#07090E] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Connection Scopes</option>
              <option value="microgrid_direct">Microgrid Bus Direct (Island Sync)</option>
              <option value="community_solar_feeder">Community Solar Feeder (IEEE 1547)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#080B11] text-[11px] text-slate-400 border-b border-slate-800">
                <th className="py-2.5 px-3 font-medium">Participating Building</th>
                <th className="py-2.5 px-3 font-medium">Connection & Bus</th>
                <th className="py-2.5 px-3 font-medium">Meter & Protection</th>
                <th className="py-2.5 px-3 font-medium">Capacity (kWp)</th>
                <th className="py-2.5 px-3 font-medium text-right">Live Gen</th>
                <th className="py-2.5 px-3 font-medium text-right">Local Use</th>
                <th className="py-2.5 px-3 font-medium text-right">Exported</th>
                <th className="py-2.5 px-3 font-medium text-right">24h Yield</th>
                <th className="py-2.5 px-3 font-medium">Inverter Status</th>
                <th className="py-2.5 px-3 font-medium text-right">3D View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredSites.map((site) => {
                const daily = dailyBySiteMap.get(site.buildingId);
                return (
                  <tr key={site.siteId} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-100">{site.buildingName}</div>
                      <div className="text-[10px] text-slate-400">
                        {site.buildingTypeLabel} · Demand {site.localDemandKw.toFixed(1)} kW
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-cyan-300 font-mono-tabular text-[11px]">{site.busId}</div>
                      <div className="text-[10px] text-slate-400">
                        {site.connectionScope === 'microgrid_direct'
                          ? 'Microgrid Direct'
                          : 'Community Solar Tie'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono-tabular text-slate-200 text-[11px]">
                        {site.smartMeterId}
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        <span>{site.breakerId}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          aria-label={`Installed PV capacity for ${site.buildingName}`}
                          min={0}
                          max={120}
                          step={1}
                          value={site.installedCapacityKwp}
                          disabled={!fleetEnabled}
                          onChange={(e) => handleCapacityChange(site.buildingId, Number(e.target.value))}
                          className="w-16 bg-[#07090E] border border-slate-700 rounded px-1.5 py-1 text-xs font-mono-tabular text-amber-300 focus:outline-none focus:border-amber-500 disabled:opacity-50"
                        />
                        <span className="text-[10px] text-slate-500">kWp</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-amber-300 font-semibold">
                      {site.generationKw.toFixed(1)} kW
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-400">
                      {site.localConsumedKw.toFixed(1)} kW
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-cyan-300">
                      {site.exportedKw.toFixed(1)} kW
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-200">
                      {daily ? `${daily.dailyGenerationKwh.toFixed(0)} kWh` : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <InverterStatusBadge status={site.inverterStatus} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectIn3D(site.buildingId)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-cyan-900/60 border border-slate-700 hover:border-cyan-600/60 text-cyan-200 text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Inspect 3D</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  accent?: string;
}> = ({ label, value, sub, accent = 'text-slate-100' }) => (
  <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-3 flex flex-col justify-between gap-1">
    <div className="text-[11px] text-slate-400">{label}</div>
    <div className={`text-lg font-mono-tabular font-semibold ${accent}`}>{value}</div>
    <div className="text-[10px] text-slate-500 leading-snug">{sub}</div>
  </div>
);

const InverterStatusBadge: React.FC<{ status: RooftopPvInverterStatus }> = ({ status }) => {
  const isGenerating = status === 'Generating (Grid-Tied)' || status === 'Islanded (Microgrid Sync)';
  const isFault = status === 'Anti-Islanding Isolated' || status === 'Flood Isolated';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap ${
        status === 'Islanded (Microgrid Sync)'
          ? 'bg-cyan-950/50 border-cyan-700/60 text-cyan-200'
          : isGenerating
          ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
          : isFault
          ? 'bg-rose-950/50 border-rose-700/60 text-rose-300'
          : 'bg-slate-800/80 border-slate-700 text-slate-300'
      }`}
    >
      {isGenerating ? (
        <CheckCircle2 className="w-3 h-3 shrink-0" />
      ) : isFault ? (
        <AlertTriangle className="w-3 h-3 shrink-0" />
      ) : (
        <Zap className="w-3 h-3 shrink-0" />
      )}
      <span>{status}</span>
    </span>
  );
};
