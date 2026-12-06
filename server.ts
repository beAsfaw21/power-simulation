import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_SIMULATION_PARAMS, INITIAL_RESEARCH_TASKS } from './src/data/adamaDefaults';
import type {
  PythonBackendLibraries,
  PythonBackendStatus,
  ResearchTask,
  ScenarioId,
  SimulationParams,
} from './src/types/microgrid';

const PORT = 3000;
const DEFAULT_DEV_PYTHON_URL = 'http://localhost:8000';

function normalizeBackendUrl(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
    }
  } catch {
    return '';
  }
  return '';
}

const initialEnvUrl = normalizeBackendUrl(process.env.PYTHON_BACKEND_URL);
let configuredPythonBackendUrl: string =
  initialEnvUrl || (process.env.NODE_ENV !== 'production' ? DEFAULT_DEV_PYTHON_URL : '');

let savedTeamTasks: ResearchTask[] = [...INITIAL_RESEARCH_TASKS];

async function probePythonBackend(targetUrl: string): Promise<PythonBackendStatus> {
  if (!targetUrl) {
    return {
      connected: false,
      backendUrl: '',
      defaultDevUrl: DEFAULT_DEV_PYTHON_URL,
      pythonFastApiConfigured: false,
      activeEngine: 'Disconnected — Local Browser TS Prototype Only',
      libraries: null,
      message:
        'Python FastAPI backend URL is not configured. Backend-powered AC power-flow (pandapower) and MILP optimization (Pyomo/HiGHS) are disconnected; 3D twin uses transparent TS prototype physics.',
    };
  }

  try {
    const resp = await fetch(`${targetUrl}/health`, {
      signal: AbortSignal.timeout(1500),
    });
    if (resp.ok) {
      const data = (await resp.json().catch(() => null)) as {
        status?: string;
        service?: string;
        libraries?: PythonBackendLibraries;
      } | null;

      if (
        !data ||
        data.service !== 'adama-microgrid-python-backend' ||
        !data.libraries ||
        typeof data.libraries !== 'object'
      ) {
        return {
          connected: false,
          backendUrl: targetUrl,
          defaultDevUrl: DEFAULT_DEV_PYTHON_URL,
          pythonFastApiConfigured: false,
          activeEngine: 'Disconnected — Local Browser TS Prototype Only',
          libraries: null,
          message: `Service at ${targetUrl} did not identify as the Adama Microgrid Python FastAPI backend. Start backend/main.py on port 8000 or configure your FastAPI URL.`,
        };
      }

      const libs: PythonBackendLibraries = {
        pypsa: Boolean(data.libraries.pypsa),
        pandapower: Boolean(data.libraries.pandapower),
        pyomo: Boolean(data.libraries.pyomo),
        highspy: Boolean(data.libraries.highspy),
        sklearn: Boolean(data.libraries.sklearn),
      };
      const activeLibs = Object.entries(libs)
        .filter(([, ok]) => Boolean(ok))
        .map(([name]) => name);

      return {
        connected: true,
        backendUrl: targetUrl,
        defaultDevUrl: DEFAULT_DEV_PYTHON_URL,
        pythonFastApiConfigured: true,
        activeEngine: `Python FastAPI (${activeLibs.length > 0 ? activeLibs.join(' / ') : 'Core'})`,
        libraries: libs,
        message: `Connected to Python FastAPI backend at ${targetUrl}.`,
      };
    }

    return {
      connected: false,
      backendUrl: targetUrl,
      defaultDevUrl: DEFAULT_DEV_PYTHON_URL,
      pythonFastApiConfigured: false,
      activeEngine: 'Disconnected — Local Browser TS Prototype Only',
      libraries: null,
      message: `Python FastAPI backend at ${targetUrl} returned HTTP ${resp.status}. Backend-powered simulation features are disconnected.`,
    };
  } catch {
    return {
      connected: false,
      backendUrl: targetUrl,
      defaultDevUrl: DEFAULT_DEV_PYTHON_URL,
      pythonFastApiConfigured: false,
      activeEngine: 'Disconnected — Local Browser TS Prototype Only',
      libraries: null,
      message: `Python FastAPI backend at ${targetUrl} is unreachable. Start local FastAPI (uvicorn main:app --port 8000) or update the backend URL.`,
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'adama-microgrid-digital-twin' });
  });

  app.get('/api/backend-status', async (req, res) => {
    const queryUrl = typeof req.query.url === 'string' ? normalizeBackendUrl(req.query.url) : '';
    const targetUrl = queryUrl || configuredPythonBackendUrl;
    const status = await probePythonBackend(targetUrl);
    res.json(status);
  });

  app.post('/api/backend-config', async (req, res) => {
    const body = req.body as { backendUrl?: string; resetToDefault?: boolean };
    if (body?.resetToDefault) {
      configuredPythonBackendUrl =
        initialEnvUrl || (process.env.NODE_ENV !== 'production' ? DEFAULT_DEV_PYTHON_URL : '');
    } else if (typeof body?.backendUrl === 'string') {
      const trimmed = body.backendUrl.trim();
      if (!trimmed) {
        configuredPythonBackendUrl = '';
      } else {
        const normalized = normalizeBackendUrl(trimmed);
        if (!normalized) {
          res.status(400).json({
            error: 'Invalid backend URL. Provide a valid http:// or https:// URL (e.g. http://localhost:8000).',
          });
          return;
        }
        configuredPythonBackendUrl = normalized;
      }
    }

    const status = await probePythonBackend(configuredPythonBackendUrl);
    res.json(status);
  });

  app.post('/api/simulate', async (req, res) => {
    const body = req.body as {
      params?: Partial<SimulationParams>;
      scenarioId?: ScenarioId;
      backendUrl?: string;
    };
    const mergedParams: SimulationParams = { ...DEFAULT_SIMULATION_PARAMS, ...(body?.params ?? {}) };
    const scenarioId: ScenarioId = body?.scenarioId ?? 'A';
    const overrideUrl = normalizeBackendUrl(body?.backendUrl);
    const targetUrl = overrideUrl || configuredPythonBackendUrl;

    if (!targetUrl) {
      res.status(503).json({
        connected: false,
        backendUrl: '',
        error: 'Python FastAPI backend URL is not configured. Backend simulation is disconnected.',
      });
      return;
    }

    try {
      const pyResp = await fetch(`${targetUrl}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ params: mergedParams, scenarioId }),
        signal: AbortSignal.timeout(8000),
      });
      if (!pyResp.ok) {
        if (pyResp.status === 401 || pyResp.status === 404) {
          res.status(503).json({
            connected: false,
            backendUrl: targetUrl,
            error: `Python FastAPI backend at ${targetUrl} is disconnected (no Adama FastAPI /simulate endpoint found).`,
          });
          return;
        }
        const detail = await pyResp.text().catch(() => '');
        res.status(pyResp.status).json({
          connected: false,
          backendUrl: targetUrl,
          error: `Python backend error (${pyResp.status}): ${detail || pyResp.statusText}`,
        });
        return;
      }
      const data = await pyResp.json();
      res.json({ ...data, pythonBackendConnected: true, backendUrl: targetUrl });
    } catch {
      res.status(503).json({
        connected: false,
        backendUrl: targetUrl,
        error: `Python FastAPI backend at ${targetUrl} is disconnected or unreachable.`,
      });
    }
  });

  app.post('/api/network-check', async (req, res) => {
    const body = req.body as {
      p_b1_kw?: number;
      p_b2_kw?: number;
      p_b3_kw?: number;
      grid_online?: boolean;
      distribution_topology?: 'radial' | 'ring';
      backendUrl?: string;
    };
    const overrideUrl = normalizeBackendUrl(body?.backendUrl);
    const targetUrl = overrideUrl || configuredPythonBackendUrl;

    if (!targetUrl) {
      res.status(503).json({
        connected: false,
        backendUrl: '',
        error: 'Python pandapower backend URL is not configured.',
      });
      return;
    }

    try {
      const pyResp = await fetch(`${targetUrl}/network-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          p_b1_kw: body?.p_b1_kw ?? 55,
          p_b2_kw: body?.p_b2_kw ?? 75,
          p_b3_kw: body?.p_b3_kw ?? 65,
          grid_online: body?.grid_online ?? true,
          distribution_topology: body?.distribution_topology ?? 'radial',
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!pyResp.ok) {
        if (pyResp.status === 401 || pyResp.status === 404) {
          res.status(503).json({
            connected: false,
            backendUrl: targetUrl,
            error: `Python pandapower backend at ${targetUrl} is disconnected (no Adama FastAPI /network-check endpoint found).`,
          });
          return;
        }
        const errBody = await pyResp.json().catch(() => ({ detail: pyResp.statusText }));
        res.status(pyResp.status).json({
          connected: true,
          backendUrl: targetUrl,
          error: errBody?.detail || `pandapower endpoint returned HTTP ${pyResp.status}`,
        });
        return;
      }
      const data = await pyResp.json();
      res.json({ connected: true, backendUrl: targetUrl, ...data });
    } catch {
      res.status(503).json({
        connected: false,
        backendUrl: targetUrl,
        error: `Python pandapower backend at ${targetUrl} is disconnected or unreachable.`,
      });
    }
  });

  app.get('/api/team-progress', (_req, res) => {
    res.json({ tasks: savedTeamTasks });
  });

  app.post('/api/team-progress', (req, res) => {
    const { tasks } = req.body as { tasks?: ResearchTask[] };
    if (Array.isArray(tasks)) {
      savedTeamTasks = tasks;
      res.json({ ok: true, count: savedTeamTasks.length });
    } else {
      res.status(400).json({ error: 'Expected tasks array' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Adama Microgrid Digital Twin server listening on http://localhost:${PORT}`);
    if (configuredPythonBackendUrl) {
      console.log(`Python FastAPI backend target: ${configuredPythonBackendUrl} (optional; frontend works offline if disconnected)`);
    } else {
      console.log('Python FastAPI backend URL not set; frontend will run with disconnected backend indicator.');
    }
  });
}

startServer();
