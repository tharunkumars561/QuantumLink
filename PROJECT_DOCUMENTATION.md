# QuantumLink — Technical Project Documentation

## 1. Executive Summary

**QuantumLink** is an interactive, full-stack scientific web application for demonstrating and evaluating **single-qubit quantum teleportation** using **Qiskit 2.x dynamic circuits** (`if_test()`). The platform bridges educational visualization and rigorous simulation: users can prepare arbitrary quantum states on the Bloch sphere, run a three-qubit teleportation circuit with mid-circuit measurements and classical feed-forward, verify teleported states via pure-state and density-matrix fidelity, analyze performance under realistic gate and readout noise against the classical $2/3$ limit, and store reproducible experiment logs locally in SQLite.

All quantum computation runs strictly on the backend using **Qiskit**, **Qiskit Aer**, and **NumPy**. No quantum math is mocked or computed inside React components, and no external APIs or paid cloud services are used.

---

## 2. System Architecture

QuantumLink follows a clean decoupled client-server architecture:

```text
┌────────────────────────────────────────────────────────────────┐
│                 Frontend (React 18 + TypeScript)               │
│  Vite · Tailwind CSS · Lucide Icons · Recharts · Custom SVG    │
│                                                                │
│  Pages: Dashboard | State Generator | Teleportation Lab |      │
│         Fidelity Analyzer | Reliability Analyzer |             │
│         Experiment History | About Project                     │
│                                                                │
│  Centralized API Client: frontend/src/services/api.ts          │
└───────────────────────────────┬────────────────────────────────┘
                                │ HTTP / JSON (Vite proxy /api)
                                ▼
┌────────────────────────────────────────────────────────────────┐
│                  Backend (Python + FastAPI)                    │
│  CORS · Pydantic Request Validation · Lifespan DB Init         │
│                                                                │
│  API Routers (backend/api/)                                    │
│    state_routes · teleportation_routes · fidelity_routes       │
│    noise_routes · experiment_routes                            │
│                                                                │
│  Quantum Engine (backend/quantum/)                             │
│    state_generator · teleport_circuit                          │
│    fidelity_verifier · noise_benchmark                         │
│                                                                │
│  Services & Persistence                                        │
│    experiment_service.py (Pandas CSV export, summaries)        │
│    database/db.py (SQLite: backend/quantumlink.db)             │
└───────────────────────────────┬────────────────────────────────┘
                                │
                                ▼
                 Qiskit 2.6.x + Qiskit Aer 0.18.x
                  (Local density_matrix engine)
```

### Frontend Architecture
- **State management:** Shared angle parameters (`theta`, `phi`), prepared state payload, and latest teleportation result are lifted cleanly in `src/App.tsx` so states prepared in the **Quantum State Generator** carry seamlessly into the **Teleportation Lab** and **Fidelity Analyzer**.
- **Scientific UI components:**
  - `BlochSphere.tsx`: Lightweight interactive 3D-projected SVG Bloch sphere with pointer-drag rotation, equator/meridian arcs, projection guides, primary state vector (blue), optional comparison vector for Bob's received state (teal), and radial length $|r|$ readout showing mixed-state shrinkage under noise.
  - `QuantumCircuitDiagram.tsx`: Crisp SVG representation of the 3-qubit dynamic teleportation circuit showing state preparation, Bell pair generation, Bell-basis rotation, mid-circuit measurements, classical registers `c_z` and `c_x`, and conditional `if_test()` feed-forward gates. Clicking any Bell branch highlights its active classical wires and gates.
- **Typed API Layer:** `src/services/api.ts` centralizes all backend HTTP calls, error parsing, and CSV download URL construction, typed against interfaces in `src/types/quantum.ts`.
- **Honest empty states:** When SQLite has no stored experiments or the backend is unreachable, the UI shows explicit empty/disconnected messages rather than fabricated values.

### Backend Architecture
- **`backend/main.py`:** Initializes SQLite via FastAPI `lifespan`, configures local CORS origins (`localhost:5173`, `127.0.0.1:5173`, `localhost:4173`, `127.0.0.1:4173`), mounts all five feature routers, and exposes `/api/health`.
- **`backend/database/db.py`:** Creates the `experiments` table with indexed `created_at` and `experiment_type` columns and provides transactional context-managed SQLite connections.
- **`backend/services/experiment_service.py`:** Encapsulates record creation, filtered listing/search, detail retrieval, deletion, dashboard aggregation by date, and Pandas-backed CSV export.

---

## 3. Quantum State Generation (`state_generator.py`)

Any pure single-qubit state is parameterized by polar angle $\theta \in [0, \pi]$ and relative azimuthal phase $\phi \in [0, 2\pi]$:

$$|\psi\rangle = \cos(\theta/2)|0\rangle + e^{i\phi}\sin(\theta/2)|1\rangle$$

Key implementation details:
- **Normalization:** Complex amplitudes $\alpha = \cos(\theta/2)$ and $\beta = e^{i\phi}\sin(\theta/2)$ are explicitly normalized and verified so $|\alpha|^2 + |\beta|^2 = 1$.
- **Bloch vector:** Computed from the statevector via:
  - $x = 2\,\mathrm{Re}(\alpha^*\beta) = \sin\theta\cos\phi$
  - $y = 2\,\mathrm{Im}(\alpha^*\beta) = \sin\theta\sin\phi$
  - $z = |\alpha|^2 - |\beta|^2 = \cos\theta$
- **Density matrix:** $\rho = |\psi\rangle\langle\psi|$ is serialized as a $2\times 2$ complex matrix so off-diagonal coherence terms ($\rho_{01}, \rho_{10}$) can be inspected visually.
- **Haar-uniform random states:** Sampled using $\cos\theta \sim \mathrm{Uniform}(-1, 1)$ (i.e., $\theta = \arccos(2u - 1)$) and $\phi \sim \mathrm{Uniform}(0, 2\pi)$ so states are uniformly distributed over the *surface area* of the Bloch sphere rather than clustered at the poles.
- **Canonical presets:** $|0\rangle, |1\rangle, |+\rangle, |-\rangle, |+i\rangle, |-i\rangle$.

---

## 4. Quantum Teleportation & Dynamic Circuits (`teleport_circuit.py`)

### Registers & Classical-Bit Ordering
To prevent register bit-ordering ambiguity, QuantumLink uses **two explicit 1-bit classical registers**:

| Register | Size | Stored Measurement | Controlled Gate |
|----------|------|--------------------|-----------------|
| `q` | 3 qubits | `q[0]`: Alice message, `q[1]`: Alice Bell half, `q[2]`: Bob Bell half | — |
| `c_x` | 1 bit | Measurement of `q[1]` | Conditional `X` on `q[2]` |
| `c_z` | 1 bit | Measurement of `q[0]` | Conditional `Z` on `q[2]` |

In Qiskit Aer's count strings, classical registers are formatted **MSB-first separated by spaces**: `'<c_z> <c_x>'`. QuantumLink's `_parse_outcome_key()` maps each outcome string deterministically to `(c_z_bit, c_x_bit)`.

### Circuit Protocol
1. **State preparation:** `qc.u(theta, phi, 0.0, qr[0])` prepares $|\psi\rangle = \cos(\theta/2)|0\rangle + e^{i\phi}\sin(\theta/2)|1\rangle$ on `q[0]`.
2. **Bell pair entanglement:** `qc.h(qr[1])` followed by `qc.cx(qr[1], qr[2])` prepares $|\Phi^+\rangle = (|00\rangle + |11\rangle)/\sqrt{2}$ shared between Alice (`q[1]`) and Bob (`q[2]`).
3. **Bell-basis rotation:** `qc.cx(qr[0], qr[1])` and `qc.h(qr[0])` rotate Alice's two qubits into the Bell basis.
4. **Mid-circuit measurements:** `qc.measure(qr[0], cr_z[0])` and `qc.measure(qr[1], cr_x[0])` collapse the entangled system into one of four equiprobable outcomes (25% each in the ideal case).
5. **Dynamic conditional feed-forward using Qiskit `if_test()`:**
   ```python
   with qc.if_test((cr_x, 1)):
       qc.x(qr[2])
   with qc.if_test((cr_z, 1)):
       qc.z(qr[2])
   ```
   Applying `X` first and then `Z` restores $|\psi\rangle$ with exact $+1$ global phase across all four cases:

| `c_z` (`q[0]`) | `c_x` (`q[1]`) | Pre-correction State on `q[2]` | Correction Applied |
|:--------------:|:--------------:|:-------------------------------|:-------------------|
| `0` | `0` | $\alpha\|0\rangle + \beta\|1\rangle = \|\psi\rangle$ | `I` (none) |
| `0` | `1` | $\alpha\|1\rangle + \beta\|0\rangle = X\|\psi\rangle$ | `X` |
| `1` | `0` | $\alpha\|0\rangle - \beta\|1\rangle = Z\|\psi\rangle$ | `Z` |
| `1` | `1` | $\alpha\|1\rangle - \beta\|0\rangle = ZX\|\psi\rangle$ | `X` then `Z` |

6. **Ensemble density-matrix snapshot:** `qc.save_density_matrix(qubits=[2], label="bob_rho", pershot=True)` captures Bob's post-correction reduced density matrix on every simulated shot. Averaging these matrices yields the exact ensemble state $\rho_B = \frac{1}{N}\sum_{i=1}^N \rho_i$, which accurately reflects classical readout-error mis-corrections in noisy dynamic circuits.

---

## 5. Fidelity Verification (`fidelity_verifier.py`)

### Why Computational-Basis Counts Are Insufficient
Measuring Bob's qubit only in the $Z$ basis (`|0⟩`, `|1⟩`) recovers probabilities $|\alpha|^2$ and $|\beta|^2$, discarding relative phase $\phi$. For example, $|+\rangle = (|0\rangle+|1\rangle)/\sqrt{2}$ and $|-\rangle = (|0\rangle-|1\rangle)/\sqrt{2}$ both produce 50% `|0⟩` and 50% `|1⟩`, even though they are orthogonal ($F = |\langle +|-\rangle|^2 = 0$).

### Verification Metrics Implemented
- **Density-matrix fidelity:**
  $$F(|\psi\rangle, \rho_B) = \langle\psi|\rho_B|\psi\rangle$$
  Used for both ideal verification and noisy mixed states via `qiskit.quantum_info.state_fidelity`.
- **Pure-state overlap cross-check:** When output purity $\mathrm{Tr}(\rho_B^2) \ge 0.999$, the dominant eigenstate $|\phi_B\rangle$ is extracted and verified with $F = |\langle\psi|\phi_B\rangle|^2$.
- **Trace distance:** $D(\rho_{\text{in}}, \rho_B) = \frac{1}{2}\mathrm{Tr}|\rho_{\text{in}} - \rho_B|$ ($0$ = identical states).
- **Purity:** $\mathrm{Tr}(\rho_B^2) \in [0.5, 1.0]$ ($1.0$ = pure, $0.5$ = maximally mixed).
- **Bloch separation:** Euclidean distance $\|\vec{r}_{\text{in}} - \vec{r}_B\|_2$ in the Bloch ball.
- **Verification statuses:** `Verified` ($F \ge 0.95$), `Degraded` ($2/3 \le F < 0.95$), `Failed` ($F < 2/3$).

---

## 6. Noise Modeling & Reliability Analysis (`noise_benchmark.py`)

QuantumLink builds a configurable `qiskit_aer.noise.NoiseModel` supporting three hardware error mechanisms:

1. **Single-qubit depolarizing error** (`depolarizing_1q`): Applied to `u`, `h`, `x`, `z`, `ry`, `rz`, `sdg` gates.
2. **Two-qubit depolarizing error** (`depolarizing_2q`): Applied to entangling `cx` gates used in Bell-pair creation and Bell-basis rotation.
3. **Symmetric readout error** (`readout_error`): Bit-flip confusion matrix `[[1 - p, p], [p, 1 - p]]` on mid-circuit measurements of `q[0]` and `q[1]`. Readout errors directly cause Alice to send incorrect classical bits, triggering wrong `if_test()` corrections on Bob's qubit.

### Classical Benchmark ($F_{\text{classical}} = 2/3$)
For an unknown pure single-qubit state sampled uniformly (Haar-random) from the Bloch sphere, the optimal classical measure-and-prepare strategy (without shared entanglement) achieves an average fidelity of $2/3 \approx 0.6667$ (Massar & Popescu, 1995).

### Reliability Sweep Methodology
1. Generates $N$ Haar-random states (`num_random_states`).
2. Evaluates both **ideal** and **noisy** teleportation on every state using Aer's `density_matrix` simulator with per-shot ensemble averaging.
3. Sweeps the noise level from `0` to `max_sweep_noise` across `sweep_steps` points, scaling `1Q`, `2Q`, and `readout` errors proportionally to the user's configured ratio.
4. Reports mean/min/max fidelities, margin above or below `2/3`, sweep curve data, and per-state comparisons.

---

## 7. Database Schema (`backend/database/db.py`)

SQLite table `experiments`:

| Column | Type | Description |
|--------|------|-------------|
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | Unique experiment identifier |
| `name` | `TEXT NOT NULL` | User-provided or auto-generated name |
| `experiment_type` | `TEXT NOT NULL` | `teleportation`, `fidelity`, `reliability`, or `state` |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 timestamp |
| `theta`, `phi` | `REAL` | Input Bloch angles (null for multi-state benchmarks) |
| `shots` | `INTEGER NOT NULL` | Aer simulation shots |
| `mode` | `TEXT NOT NULL` | `ideal` or `noisy` |
| `depolarizing_1q`, `depolarizing_2q`, `readout_error` | `REAL NOT NULL` | Noise probabilities |
| `fidelity` | `REAL` | Primary fidelity result |
| `success` | `INTEGER NOT NULL` | Boolean flag (`1` verified / above `2/3`, `0` otherwise) |
| `num_trials` | `INTEGER NOT NULL` | Number of states evaluated |
| `parameters_json` | `TEXT NOT NULL` | Full JSON configuration snapshot |
| `results_json` | `TEXT NOT NULL` | Full JSON result snapshot |
| `notes` | `TEXT` | Optional experiment notes |

The database file (`backend/quantumlink.db`) is excluded from version control and automatically initialized at server startup.

---

## 8. Verification & Testing Strategy

The automated Pytest suite (`backend/tests/`) contains 25 tests across three modules:
- **`test_states.py`:** Validates all 6 canonical basis states, Bloch coordinate formulas, Haar-random normalization, and `/api/state/*` endpoints including invalid angle rejection (`422`).
- **`test_teleportation.py`:** Asserts two `if_else` dynamic control-flow instructions exist in the Qiskit circuit AST, checks exact fidelity ($F = 1.0$) for all 4 Bell-measurement branches across 7 states, tests 10 repeated Haar-random ideal teleportations, verifies noise degradation, exercises SQLite CRUD + CSV export on a temporary database, and tests `/api/health` and `/api/teleport/run`.
- **`test_fidelity.py`:** Verifies orthogonality of `|+⟩` and `|-⟩` despite identical Z-basis probabilities, exact metrics for maximally mixed density matrix ($I/2$), ideal vs. noisy fidelity analyzer outputs, and monotonicity of the reliability sweep curve.

---

## 9. Scope & Limitations

- Simulations execute on Qiskit Aer's local `density_matrix` backend rather than physical quantum hardware.
- Noise modeling covers depolarizing gate errors and symmetric readout bit-flips; amplitude/phase damping ($T_1/T_2$ thermal relaxation), coherent rotation drift, and crosstalk are outside the current scope.
- To preserve responsive browser latency, per-shot density-matrix snapshot collection is capped per run while full classical shot counts are collected for all requested shots.
- Environment variables are optional; no secrets, tokens, or external services are used.
