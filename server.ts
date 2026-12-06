import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_SIMULATION_PARAMS, INITIAL_RESEARCH_TASKS } from './src/data/adamaDefaults';
import {
  ADAMA_LATITUDE,
  ADAMA_LONGITUDE,
  ADAMA_TZ,
  mapWmoCodeToCondition,
} from './src/engine/astronomyAndWeather';
import type {
  LiveWeatherHourlyPoint,
  LiveWeatherPayload,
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

// In-memory 10-minute TTL cache for Open-Meteo Adama weather
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const weatherCache = new Map<string, { fetchedAtMs: number; payload: LiveWeatherPayload }>();

async function fetchAdamaLiveWeather(lat: number, lon: number): Promise<LiveWeatherPayload> {
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAtMs < WEATHER_CACHE_TTL_MS && cached.payload.available) {
    return cached.payload;
  }

  const fetchedAt = new Date().toISOString();
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,weather_code,visibility,shortwave_radiation` +
    `&hourly=temperature_2m,relative_humidity_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,weather_code,visibility,shortwave_radiation` +
    `&wind_speed_unit=ms&forecast_days=3&timezone=${encodeURIComponent(ADAMA_TZ)}`;

  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) {
      throw new Error(`Open-Meteo HTTP ${resp.status}`);
    }
    const raw = (await resp.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        relative_humidity_2m?: number;
        cloud_cover?: number;
        precipitation?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        weather_code?: number;
        visibility?: number;
        shortwave_radiation?: number;
      };
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        relative_humidity_2m?: number[];
        cloud_cover?: number[];
        precipitation?: number[];
        wind_speed_10m?: number[];
        wind_direction_10m?: number[];
        weather_code?: number[];
        visibility?: number[];
        shortwave_radiation?: number[];
      };
    };

    const times = raw.hourly?.time ?? [];
    const hourly: LiveWeatherHourlyPoint[] = times.map((timeIso, idx) => {
      const hourMatch = /T(\d{2}):/.exec(timeIso);
      const hourOfDay = hourMatch ? Number(hourMatch[1]) : idx % 24;
      const windSpeedMs = Number(raw.hourly?.wind_speed_10m?.[idx] ?? 4.5);
      const visibilityM = Number(raw.hourly?.visibility?.[idx] ?? 20000);
      const visibilityKm = Math.round((visibilityM / 1000) * 10) / 10;
      const weatherCode = Number(raw.hourly?.weather_code?.[idx] ?? 0);
      return {
        timeIso,
        hourOfDay,
        dayOffset: Math.floor(idx / 24),
        temperatureC: Number(raw.hourly?.temperature_2m?.[idx] ?? 24),
        relativeHumidityPct: Number(raw.hourly?.relative_humidity_2m?.[idx] ?? 45),
        windSpeedMs,
        windDirectionDeg: Number(raw.hourly?.wind_direction_10m?.[idx] ?? 115),
        cloudCoverPct: Number(raw.hourly?.cloud_cover?.[idx] ?? 15),
        rainfallMmPerHr: Number(raw.hourly?.precipitation?.[idx] ?? 0),
        shortwaveRadiationWm2: Number(raw.hourly?.shortwave_radiation?.[idx] ?? 0),
        visibilityKm,
        weatherCode,
        condition: mapWmoCodeToCondition(weatherCode, windSpeedMs, visibilityKm),
      };
    });

    const curWind = Number(raw.current?.wind_speed_10m ?? hourly[0]?.windSpeedMs ?? 5);
    const curVisKm = Math.round((Number(raw.current?.visibility ?? 20000) / 1000) * 10) / 10;
    const curCode = Number(raw.current?.weather_code ?? hourly[0]?.weatherCode ?? 0);

    const payload: LiveWeatherPayload = {
      available: true,
      source: 'Open-Meteo Meteorological Forecast & Analysis API',
      locationName: 'Adama, Oromia, Ethiopia',
      latitude: lat,
      longitude: lon,
      timezone: ADAMA_TZ,
      fetchedAt,
      observedAt: raw.current?.time ?? times[0] ?? null,
      provenanceLabel: 'Live observed/analysis weather',
      current: raw.current
        ? {
            temperatureC: Number(raw.current.temperature_2m ?? 24),
            relativeHumidityPct: Number(raw.current.relative_humidity_2m ?? 45),
            windSpeedMs: curWind,
            windDirectionDeg: Number(raw.current.wind_direction_10m ?? 115),
            cloudCoverPct: Number(raw.current.cloud_cover ?? 15),
            rainfallMmPerHr: Number(raw.current.precipitation ?? 0),
            shortwaveRadiationWm2: Number(raw.current.shortwave_radiation ?? 0),
            visibilityKm: curVisKm,
            weatherCode: curCode,
            condition: mapWmoCodeToCondition(curCode, curWind, curVisKm),
          }
        : null,
      hourly,
    };

    weatherCache.set(cacheKey, { fetchedAtMs: Date.now(), payload });
    return payload;
  } catch (err) {
    if (cached && cached.payload.available) {
      return {
        ...cached.payload,
        provenanceLabel: 'Forecast weather',
        error: 'Serving cached forecast (live refresh timed out)',
      };
    }
    return {
      available: false,
      source: 'Open-Meteo API (Unreachable)',
      locationName: 'Adama, Oromia, Ethiopia',
      latitude: lat,
      longitude: lon,
      timezone: ADAMA_TZ,
      fetchedAt,
      observedAt: null,
      provenanceLabel: 'Synthetic scenario weather',
      current: null,
      hourly: [],
      error: err instanceof Error ? err.message : 'Weather API offline',
    };
  }
}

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

  app.get('/api/weather/live', async (req, res) => {
    const lat = Number(req.query.lat) || ADAMA_LATITUDE;
    const lon = Number(req.query.lon) || ADAMA_LONGITUDE;
    const payload = await fetchAdamaLiveWeather(lat, lon);
    res.json(payload);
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
