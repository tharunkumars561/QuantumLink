import type {
  DashboardSummary,
  ExperimentRecord,
  FidelityAnalysisResult,
  NoiseConfig,
  QuantumStatePayload,
  ReliabilityBenchmarkResult,
  StatePreset,
  TeleportationResult,
} from '../types/quantum'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      'Unable to reach the QuantumLink backend server. Confirm FastAPI is running on http://127.0.0.1:8000.',
      0
    )
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const data = await response.json()
      if (data?.detail) {
        detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
      }
    } catch {
      // keep default message
    }
    throw new ApiError(detail, response.status)
  }

  return response.json() as Promise<T>
}

export const api = {
  health: () => request<{ status: string; qiskit_version: string; aer_version: string }>('/health'),

  // State generation
  getPresets: () => request<{ presets: StatePreset[] }>('/state/presets'),
  generateState: (theta: number, phi: number, label?: string) =>
    request<QuantumStatePayload>('/state/generate', {
      method: 'POST',
      body: JSON.stringify({ theta, phi, label }),
    }),
  randomState: (seed?: number) =>
    request<QuantumStatePayload>('/state/random', {
      method: 'POST',
      body: JSON.stringify({ seed }),
    }),

  // Teleportation lab
  runTeleportation: (payload: {
    theta: number
    phi: number
    shots: number
    mode: 'ideal' | 'noisy'
    noise?: NoiseConfig
    save_experiment?: boolean
    experiment_name?: string
    notes?: string
  }) =>
    request<TeleportationResult>('/teleport/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Fidelity analyzer
  analyzeFidelity: (payload: {
    theta: number
    phi: number
    shots: number
    mode: 'ideal' | 'noisy'
    noise?: NoiseConfig
    save_experiment?: boolean
    experiment_name?: string
  }) =>
    request<FidelityAnalysisResult>('/fidelity/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Reliability & noise analyzer
  runReliabilityBenchmark: (payload: {
    num_random_states: number
    shots: number
    depolarizing_1q: number
    depolarizing_2q: number
    readout_error: number
    sweep_steps?: number
    max_sweep_noise?: number
    seed?: number
    save_experiment?: boolean
    experiment_name?: string
  }) =>
    request<ReliabilityBenchmarkResult>('/noise/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Experiments & dashboard
  getDashboardSummary: () => request<DashboardSummary>('/experiments/summary'),
  listExperiments: (params?: {
    search?: string
    experiment_type?: string
    mode?: string
    limit?: number
  }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.experiment_type && params.experiment_type !== 'all') {
      query.set('experiment_type', params.experiment_type)
    }
    if (params?.mode && params.mode !== 'all') query.set('mode', params.mode)
    if (params?.limit) query.set('limit', String(params.limit))
    const qs = query.toString()
    return request<{ experiments: ExperimentRecord[]; total: number }>(
      `/experiments${qs ? `?${qs}` : ''}`
    )
  },
  getExperiment: (id: number) => request<ExperimentRecord>(`/experiments/${id}`),
  saveExperiment: (payload: {
    name: string
    experiment_type: 'teleportation' | 'fidelity' | 'reliability' | 'state'
    theta?: number | null
    phi?: number | null
    shots?: number
    mode?: 'ideal' | 'noisy'
    depolarizing_1q?: number
    depolarizing_2q?: number
    readout_error?: number
    fidelity?: number | null
    success?: boolean
    num_trials?: number
    parameters?: Record<string, unknown>
    results?: Record<string, unknown>
    notes?: string
  }) =>
    request<ExperimentRecord>('/experiments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteExperiment: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/experiments/${id}`, {
      method: 'DELETE',
    }),
  exportCsvUrl: (params?: { search?: string; experiment_type?: string; mode?: string }) => {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.experiment_type && params.experiment_type !== 'all') {
      query.set('experiment_type', params.experiment_type)
    }
    if (params?.mode && params.mode !== 'all') query.set('mode', params.mode)
    const qs = query.toString()
    return `${API_BASE}/experiments/export/csv${qs ? `?${qs}` : ''}`
  },
}
