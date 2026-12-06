import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  ASSUMPTIONS_REGISTER,
  DATA_SOURCES_REGISTER,
} from '../../data/adamaDefaults';
import {
  PythonBackendStatus,
  ResearchMember,
  ResearchTask,
  SimulationParams,
  SimulationResult,
} from '../../types/microgrid';
import {
  exportParametersJson,
  exportResearchProgressReport,
  exportSimulationCsv,
} from '../../utils/exportUtils';

interface ScientificRegisterViewProps {
  params: SimulationParams;
  result: SimulationResult;
  members: ResearchMember[];
  tasks: ResearchTask[];
  backendStatus: PythonBackendStatus;
  onSaveBackendUrl: (url: string) => Promise<PythonBackendStatus>;
  onResetBackendUrl: () => Promise<PythonBackendStatus>;
  onRefreshBackendStatus: () => Promise<PythonBackendStatus>;
}

export const ScientificRegisterView: React.FC<ScientificRegisterViewProps> = ({
  params,
  result,
  members,
  tasks,
  backendStatus,
  onSaveBackendUrl,
  onResetBackendUrl,
  onRefreshBackendStatus,
}) => {
  const [urlInput, setUrlInput] = useState<string>(
    backendStatus.backendUrl || backendStatus.defaultDevUrl || 'http://localhost:8000'
  );
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (backendStatus.backendUrl) {
      setUrlInput(backendStatus.backendUrl);
    }
  }, [backendStatus.backendUrl]);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      setFeedback('Backend URL must start with http:// or https:// (e.g. http://localhost:8000).');
      return;
    }
    setFeedback(null);
    setIsTesting(true);
    try {
      const updated = await onSaveBackendUrl(trimmed);
      setFeedback(updated.message);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update backend URL.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleReset = async () => {
    setFeedback(null);
    setIsTesting(true);
    try {
      const updated = await onResetBackendUrl();
      setUrlInput(updated.backendUrl || updated.defaultDevUrl);
      setFeedback(updated.message);
    } finally {
      setIsTesting(false);
    }
  };

  const handleRefresh = async () => {
    setFeedback(null);
    setIsTesting(true);
    try {
      const updated = await onRefreshBackendStatus();
      setFeedback(updated.message);
    } finally {
      setIsTesting(false);
    }
  };

  const libEntries: { key: keyof NonNullable<PythonBackendStatus['libraries']>; label: string }[] = [
    { key: 'pandapower', label: 'pandapower' },
    { key: 'pyomo', label: 'Pyomo' },
    { key: 'highspy', label: 'HiGHS' },
    { key: 'sklearn', label: 'scikit-learn' },
    { key: 'pypsa', label: 'PyPSA' },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Scientific Integrity, Provenance Registers & Python Backend Bridge
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Transparent classification of all inputs, prototype vs. Python solver status, configurable FastAPI backend URL, and reproducible data exports.
          </p>
        </div>
      </div>

      {/* Export Center & Model Engine Disclosure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Model Validation & Python FastAPI Bridge</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${
                backendStatus.connected
                  ? 'bg-emerald-950/50 text-emerald-300 border-emerald-700/60'
                  : 'bg-amber-950/50 text-amber-300 border-amber-700/60'
              }`}
            >
              {backendStatus.connected ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              {backendStatus.connected ? 'Python Backend Connected' : 'Python Backend Disconnected'}
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            The 3D environment always starts using the <strong>Local Browser TypeScript Prototype</strong>. When connected to the optional FastAPI service (<code>backend/main.py</code>), AC power-flow (<code>pandapower</code>), MILP dispatch (<code>Pyomo + HiGHS</code>), and forecasting (<code>scikit-learn</code>) run in Python. Disconnected backend endpoints explicitly fail rather than returning fabricated solver values.
          </p>

          <div className="bg-[#07090E] border border-slate-800 rounded p-3 text-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-300 font-medium">
                <Server className="w-3.5 h-3.5" />
                <span>Backend Target Configuration</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                Active: {result.engineLabel}
              </span>
            </div>

            <form onSubmit={handleSaveAndTest} className="space-y-2">
              <label className="block text-[11px] text-slate-400">
                Python FastAPI URL <span className="text-slate-500">(optional; local dev default: {backendStatus.defaultDevUrl})</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="http://localhost:8000"
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={isTesting}
                  className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded text-xs font-medium"
                >
                  {isTesting ? 'Checking...' : 'Save & Test'}
                </button>
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={handleReset}
                  title="Reset to local default http://localhost:8000"
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 border border-slate-700 rounded text-xs flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Default</span>
                </button>
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={handleRefresh}
                  title="Re-probe current URL"
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 border border-slate-700 rounded text-xs flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
                  <span>Ping</span>
                </button>
              </div>
            </form>

            <div className="text-[11px] text-slate-300 leading-snug">
              {feedback ?? backendStatus.message}
            </div>

            <div className="pt-1 border-t border-slate-800/80">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                Python Solver Library Status
              </div>
              <div className="flex flex-wrap gap-1.5">
                {libEntries.map((lib) => {
                  const available = backendStatus.connected && Boolean(backendStatus.libraries?.[lib.key]);
                  return (
                    <span
                      key={lib.key}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular border ${
                        !backendStatus.connected
                          ? 'bg-slate-900 text-slate-500 border-slate-800'
                          : available
                          ? 'bg-emerald-950/40 text-emerald-300 border-emerald-700/60'
                          : 'bg-amber-950/40 text-amber-300 border-amber-700/60'
                      }`}
                    >
                      {lib.label}: {!backendStatus.connected ? 'Disconnected' : available ? 'Ready' : 'Not Installed'}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">Reproducible Research Exports</h3>
          <p className="text-xs text-slate-400">
            Download complete hourly simulation outputs, parameter configurations, or research milestone reports for thesis documentation and peer review.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => exportSimulationCsv(result)}
              className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Simulation Results (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => exportParametersJson(params, result.scenarioId)}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Parameter Config (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => exportResearchProgressReport(members, tasks)}
              className="sm:col-span-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Three-Member Progress Report (Markdown)</span>
            </button>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded p-3 text-xs space-y-2 mt-2">
            <div className="flex items-center gap-2 text-cyan-300 font-medium">
              <Terminal className="w-3.5 h-3.5" />
              <span>Local Python FastAPI Setup (Optional — Default Port 8000)</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              No <code className="text-slate-300">PYTHON_BACKEND_URL</code> env var is needed locally. Start the FastAPI server from <code className="text-slate-300">backend/</code> and click <strong>Ping</strong> above:
            </p>
            <pre className="bg-[#0B0F17] border border-slate-800/90 rounded p-2 text-[11px] font-mono-tabular text-slate-200 overflow-x-auto leading-relaxed">
{`cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload`}
            </pre>
            <div className="text-[11px] text-slate-500">
              Windows PowerShell activate: <code className="text-slate-400">.venv\Scripts\Activate.ps1</code> — Verify: <code className="text-slate-400">curl http://localhost:8000/health</code> (see <code className="text-slate-400">backend/README.md</code>).
            </div>
          </div>
        </section>
      </div>

      {/* Five-Tier Scientific Classification Taxonomy */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-200">
          Mandatory Scientific & Engineering Classification Tags
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {[
            { tag: 'Existing infrastructure — verified data', desc: 'Assets imported directly from verified QGIS/GeoJSON utility or municipal records.' },
            { tag: 'Proposed infrastructure — research design', desc: 'Proposed Solar PV park, 60 kW Wind Turbine, BESS, AI Control Station, and smart grid sensors.' },
            { tag: 'Assumed infrastructure — illustrative model', desc: 'Representative 132/15/11/0.4 kV substation, transformer ratings, and synthetic neighborhood buildings.' },
            { tag: 'Simulated values — model output', desc: 'All hourly power flows, SoC trajectories, bus voltages, and sensor time series generated by the solver.' },
            { tag: 'Measured values — actual measurements', desc: 'Reserved exclusively for validated field meter, SCADA, or anemometer logger uploads (none pre-loaded).' },
          ].map((item) => (
            <div key={item.tag} className="bg-[#07090E] border border-slate-800 rounded p-2.5 space-y-1">
              <div className="font-medium text-amber-300">{item.tag}</div>
              <div className="text-[11px] text-slate-400 leading-snug">{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Data-Source Register */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Data-Source Provenance Register</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Dataset</th>
                <th className="py-2 px-2 font-medium">Domain</th>
                <th className="py-2 px-2 font-medium">Classification</th>
                <th className="py-2 px-2 font-medium">Origin / Citation</th>
                <th className="py-2 px-2 font-medium">Resolution</th>
                <th className="py-2 pl-2 font-medium">Validation Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {DATA_SOURCES_REGISTER.map((ds) => (
                <tr key={ds.id}>
                  <td className="py-2.5 pr-3 font-medium text-slate-100">{ds.dataset}</td>
                  <td className="py-2.5 px-2 text-slate-300 whitespace-nowrap">{ds.domain}</td>
                  <td className="py-2.5 px-2 text-cyan-300 whitespace-nowrap">{ds.provenance}</td>
                  <td className="py-2.5 px-2 text-slate-300">{ds.citationOrOrigin}</td>
                  <td className="py-2.5 px-2 text-slate-400 whitespace-nowrap">{ds.spatialOrTemporalResolution}</td>
                  <td className="py-2.5 pl-2 text-amber-300">{ds.validationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Assumptions Register */}
      <section className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Engineering & Economic Assumptions Register</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Parameter</th>
                <th className="py-2 px-2 font-medium text-right">Value</th>
                <th className="py-2 px-2 font-medium">Classification</th>
                <th className="py-2 px-2 font-medium">Engineering Basis</th>
                <th className="py-2 pl-2 font-medium">Known Limitation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ASSUMPTIONS_REGISTER.map((asm) => (
                <tr key={asm.id}>
                  <td className="py-2.5 pr-3 font-medium text-slate-100">{asm.parameter}</td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular text-cyan-300 whitespace-nowrap">
                    {asm.value} {asm.unit}
                  </td>
                  <td className="py-2.5 px-2 text-slate-300 whitespace-nowrap">{asm.provenance}</td>
                  <td className="py-2.5 px-2 text-slate-300">{asm.basis}</td>
                  <td className="py-2.5 pl-2 text-slate-400">{asm.limitation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
