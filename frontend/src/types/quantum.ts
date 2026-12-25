export interface ComplexValue {
  real: number
  imag: number
  magnitude: number
  phase_rad: number
  formatted: string
}

export interface MatrixEntry {
  real: number
  imag: number
}

export interface BlochCoords {
  x: number
  y: number
  z: number
  radius: number
}

export interface QuantumStatePayload {
  label: string
  theta: number
  phi: number
  alpha: ComplexValue
  beta: ComplexValue
  probabilities: {
    p0: number
    p1: number
  }
  bloch: BlochCoords
  pauli_expectations: {
    x: number
    y: number
    z: number
  }
  norm_squared: number
  is_normalized: boolean
  density_matrix: MatrixEntry[][]
  dirac: string
}

export interface StatePreset {
  label: string
  theta: number
  phi: number
}

export interface BellOutcomeBranch {
  outcome_bits: string // "<m0><m1>" corresponding to (c_z, c_x)
  c_z_bit: number // q0 measurement -> Z correction
  c_x_bit: number // q1 measurement -> X correction
  correction: string
  correction_gates: string[]
  probability: number
  counts: number
  fidelity: number
  bob_bloch: BlochCoords
  bob_density_matrix: MatrixEntry[][]
  bob_probabilities: {
    p0: number
    p1: number
  }
  verified: boolean
}

export interface CircuitStep {
  step: number
  title: string
  actor: 'Alice' | 'Shared' | 'Classical' | 'Bob' | 'Verification'
  gate: string
  description: string
  qubits: string[]
}

export interface TeleportationResult {
  mode: 'ideal' | 'noisy'
  theta: number
  phi: number
  shots: number
  noise_config: NoiseConfig
  input_state: QuantumStatePayload
  output_state: {
    bloch: BlochCoords
    probabilities: {
      p0: number
      p1: number
    }
    density_matrix: MatrixEntry[][]
    purity: number
    state_label?: string
  }
  fidelity: number
  trace_distance: number
  bloch_distance: number
  verified: boolean
  verification_status: 'Verified' | 'Degraded' | 'Failed'
  verification_method: string
  classical_counts: Record<string, number>
  bell_outcomes: BellOutcomeBranch[]
  circuit_steps: CircuitStep[]
  circuit_ascii: string
  bob_basis_counts: {
    z: { '0': number; '1': number }
    x?: { '+': number; '-': number }
    y?: { '+i': number; '-i': number }
  }
  execution_time_ms: number
  bit_ordering_note: string
  explanation: string
  experiment_id?: number | null
}

export interface NoiseConfig {
  depolarizing_1q: number
  depolarizing_2q: number
  readout_error: number
}

export interface FidelityAnalysisResult {
  mode: 'ideal' | 'noisy'
  method: string
  fidelity: number
  trace_distance: number
  bloch_distance: number
  purity_input: number
  purity_output: number
  input_state: QuantumStatePayload
  output_bloch: BlochCoords
  output_probabilities: {
    p0: number
    p1: number
  }
  output_density_matrix: MatrixEntry[][]
  overlap_check: {
    abs_inner_product_sq: number | null
    density_matrix_fidelity: number
  }
  verified: boolean
  status: 'Verified' | 'Degraded' | 'Failed'
  explanation: string
  measurement_basis_warning: string
}

export interface NoiseSweepPoint {
  noise_level: number
  depolarizing_1q: number
  depolarizing_2q: number
  readout_error: number
  ideal_fidelity: number
  noisy_fidelity: number
  min_fidelity: number
  max_fidelity: number
  std_fidelity: number
  classical_limit: number
  above_classical: boolean
  trials: {
    trial: number
    theta: number
    phi: number
    ideal_fidelity: number
    noisy_fidelity: number
  }[]
}

export interface ReliabilityBenchmarkResult {
  shots: number
  num_random_states: number
  classical_limit: number
  classical_limit_assumption: string
  ideal_summary: {
    average_fidelity: number
    min_fidelity: number
    max_fidelity: number
    success_rate: number
  }
  noisy_summary: {
    average_fidelity: number
    min_fidelity: number
    max_fidelity: number
    success_rate: number
    above_classical_limit: boolean
    configured_noise: NoiseConfig
  }
  sweep: NoiseSweepPoint[]
  state_trials: {
    index: number
    theta: number
    phi: number
    state_label: string
    ideal_fidelity: number
    noisy_fidelity: number
    delta: number
    above_classical: boolean
  }[]
  execution_time_ms: number
  experiment_id?: number | null
}

export interface ExperimentRecord {
  id: number
  name: string
  experiment_type: 'teleportation' | 'fidelity' | 'reliability' | 'state'
  created_at: string
  theta: number | null
  phi: number | null
  shots: number
  mode: 'ideal' | 'noisy'
  depolarizing_1q: number
  depolarizing_2q: number
  readout_error: number
  fidelity: number | null
  success: boolean
  num_trials: number
  parameters: Record<string, unknown>
  results: Record<string, unknown>
  notes: string
}

export interface DashboardSummary {
  total_experiments: number
  average_fidelity: number | null
  successful_teleportations: number
  ideal_experiments: number
  noisy_experiments: number
  recent_experiments: ExperimentRecord[]
  activity_series: {
    date: string
    count: number
    avg_fidelity: number | null
  }[]
}
