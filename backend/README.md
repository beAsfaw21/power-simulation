# Adama Microgrid Python Scientific Backend (FastAPI)

Optional scientific solver microservice powering:
- **pandapower**: 11/0.4 kV radial and ring-backup AC load flow (`POST /network-check`)
- **Pyomo + HiGHS**: Equity-constrained MILP/LP microgrid dispatch (`POST /simulate`)
- **scikit-learn**: GradientBoosting solar & demand forecasting (`POST /simulate`)
- **PyPSA**: Energy network verification

> **Note:** The web frontend (`npm run dev` on port `3000`) always boots and renders the full 3D environment even when this Python backend is not running. When disconnected, backend-powered AC power-flow and MILP optimization features explicitly report a **Disconnected** status rather than displaying fabricated solver results.

---

## Local Development Setup

### 1. Create and activate a Python virtual environment

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
```

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### 2. Install scientific dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Start the FastAPI server (default port `8000`)

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Or from the repository root:
```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. Verify the backend is running

Open `http://localhost:8000/health` in your browser or run:
```bash
curl http://localhost:8000/health
```

---

## Connecting to the Web App

- **Local development default:** The Node/Express server (`server.ts`) automatically checks `http://localhost:8000` during development—no `PYTHON_BACKEND_URL` environment variable is required.
- **Custom / deployed URL:** You can override the target URL either:
  1. Via the **Scientific Register → Python FastAPI Backend Bridge** panel inside the UI, or
  2. By setting `PYTHON_BACKEND_URL=https://your-fastapi-service.example.com` in the environment.
