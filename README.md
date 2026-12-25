# QuantumLink

**Interactive Quantum Teleportation and Communication Reliability Analysis Platform Using Dynamic Circuits**

QuantumLink is a complete, full-stack educational and experimental quantum computing web application built for local execution with **zero paid APIs, external AI services, or cloud quantum queues**. It uses **Qiskit 2.x** and **Qiskit Aer** dynamic circuits (`if_test()`) to simulate quantum teleportation, verify received quantum states using pure-state and density-matrix fidelity, analyze depolarizing and readout noise against the classical `2/3` average fidelity bound, and persist experiment records in **SQLite**.

For an in-depth technical overview of the architecture, circuit math, fidelity verification, and noise model, see [PROJECT_DOCUMENTATION.md](./PROJECT_DOCUMENTATION.md).

---

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, Lucide React, Recharts |
| Backend | Python 3.10+, FastAPI, Uvicorn, Qiskit 2.x, Qiskit Aer, NumPy, Pandas, Pydantic, SQLite |
| Testing | Pytest, FastAPI TestClient / HTTPX |

---

## Project Structure

```text
QuantumLink_Submission/
├── backend/
│   ├── main.py                      # FastAPI entry point, CORS, DB lifespan
│   ├── requirements.txt             # Python dependencies
│   ├── api/                         # REST route modules
│   │   ├── state_routes.py          # /api/state/*
│   │   ├── teleportation_routes.py  # /api/teleport/*
│   │   ├── fidelity_routes.py       # /api/fidelity/*
│   │   ├── noise_routes.py          # /api/noise/*
│   │   └── experiment_routes.py     # /api/experiments/*
│   ├── quantum/                     # Core Qiskit & numerical computation
│   │   ├── state_generator.py       # Arbitrary single-qubit states & Bloch coords
│   │   ├── teleport_circuit.py      # 3-qubit dynamic circuit with if_test()
│   │   ├── fidelity_verifier.py     # Pure-state & density-matrix fidelity
│   │   └── noise_benchmark.py       # Noise sweeps vs classical 2/3 benchmark
│   ├── services/
│   │   └── experiment_service.py    # SQLite CRUD, summaries, CSV export
│   ├── database/
│   │   └── db.py                    # SQLite schema initialization
│   └── tests/                       # Automated Pytest suite
│       ├── test_states.py
│       ├── test_teleportation.py
│       └── test_fidelity.py
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.ts               # Dev proxy: /api -> http://127.0.0.1:8000
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example                 # Optional frontend API base URL override
│   └── src/
│       ├── components/              # Layout, BlochSphere, QuantumCircuitDiagram, UI
│       ├── pages/                   # All 7 application modules
│       ├── services/api.ts          # Centralized typed API client
│       ├── types/quantum.ts         # Shared TypeScript interfaces
│       └── utils/format.ts          # Formatting & status helpers
├── .env.example                     # Optional configuration overview (no secrets)
├── .gitignore
├── PROJECT_DOCUMENTATION.md         # Architecture & quantum implementation guide
├── PROJECT_STATUS.md                # Verification status summary
├── start.ps1                        # Convenience Windows launcher script
└── README.md
```

---

## Prerequisites

- **Python** 3.10 or newer (tested on Python `3.14.7`)
- **Node.js** 18 or newer and **npm** (tested on Node `v24.18.0`, npm `11.16.0`)

---

## Installation & Setup (Windows / VS Code)

Open PowerShell inside the `QuantumLink_Submission` folder.

### 1. Install Backend Dependencies

Using a virtual environment (recommended for clean isolation):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Or install directly into your existing Python environment:

```powershell
cd backend
pip install -r requirements.txt
```

> **Database Initialization:** No manual SQL setup is required. When the backend starts, `backend/database/db.py` automatically creates `backend/quantumlink.db` and initializes the `experiments` table and indexes.

### 2. Install Frontend Dependencies

```powershell
cd ..\frontend
npm install
```

### 3. Environment Variables (Optional)

QuantumLink requires **no API keys, passwords, or private credentials**. By default, the Vite development server proxies `/api` requests directly to `http://127.0.0.1:8000`. If you need to point the frontend at a different backend URL, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL`.

---

## Running the Application Locally

### Option A: Two Terminals (Recommended)

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`):**

```powershell
cd QuantumLink_Submission\backend
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.

**Terminal 2 — React/Vite Frontend (`http://localhost:5173`):**

```powershell
cd QuantumLink_Submission\frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

### Option B: Launcher Script (Windows)

```powershell
.\start.ps1
```

### Production Frontend Build

```powershell
cd frontend
npm run build
npm run preview
```

---

## Running Automated Tests

From the `QuantumLink_Submission` root directory:

```powershell
python -m pytest backend/tests -v
```

*(In restricted Windows environments where `pytest`'s `faulthandler` logs a WMI handle warning during `qiskit_aer` import, add `-p no:faulthandler`.)*

The test suite verifies:
- Single-qubit state normalization, canonical basis presets, Bloch coordinates, and Haar-random generation.
- Presence of both Qiskit `if_test()` dynamic control-flow operations.
- Exact recovery ($F = 1.0$) across all four Bell-measurement correction branches (`00`, `01`, `10`, `11`) and repeated arbitrary states.
- Noise-induced degradation of fidelity and purity under depolarizing and readout errors.
- Density-matrix fidelity vs. computational-basis phase ambiguity (`|+⟩` vs. `|-⟩`).
- Reliability benchmark sweep vs. the `2/3` classical bound.
- SQLite CRUD operations, dashboard summaries, CSV export, and REST API responses.

---

## API Overview

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/health` | Service health check and Qiskit/Aer versions |
| `GET` | `/api/state/presets` | Canonical basis presets (`\|0⟩`, `\|1⟩`, `\|+⟩`, `\|-⟩`, `\|+i⟩`, `\|-i⟩`) |
| `POST` | `/api/state/generate` | Compute normalized statevector, density matrix, and Bloch vector |
| `POST` | `/api/state/random` | Sample a Haar-uniform single-qubit state |
| `POST` | `/api/teleport/run` | Execute 3-qubit dynamic teleportation circuit (`if_test()`) |
| `GET` | `/api/teleport/bell-cases` | Deterministically verify all 4 ideal Bell correction branches |
| `POST` | `/api/fidelity/verify` | Pure-state and density-matrix fidelity verification |
| `POST` | `/api/noise/analyze` | Multi-state noise benchmark & fidelity-vs-noise sweep |
| `GET` | `/api/experiments/summary` | Dashboard metrics and date-grouped activity series |
| `GET` | `/api/experiments` | List, search, and filter saved experiments |
| `GET` | `/api/experiments/{id}` | Retrieve full details for a single saved experiment |
| `POST` | `/api/experiments` | Persist an experiment record to SQLite |
| `DELETE` | `/api/experiments/{id}` | Delete a saved experiment record |
| `GET` | `/api/experiments/export/csv` | Export filtered experiment history as CSV |

---

## License / Submission Note

Developed locally as an internship project submission using open-source scientific libraries (Qiskit, FastAPI, React). No proprietary keys, private datasets, or external cloud services are included or required.
