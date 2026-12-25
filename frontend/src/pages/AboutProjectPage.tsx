import React from 'react'
import { Card } from '../components/UI'

const SECTIONS = [
  {
    title: '1. Quantum Teleportation',
    body: 'Quantum teleportation transfers an unknown single-qubit quantum state |ψ⟩ from Alice to Bob without physically transporting the particle carrying it. Instead, Alice and Bob share an entangled Bell pair and combine a local Bell-basis measurement with two classical bits of communication. Alice’s original state is destroyed upon measurement, obeying the no-cloning theorem.',
  },
  {
    title: '2. Entanglement & Bell Pair',
    body: 'Before communication begins, a Hadamard gate H(q[1]) followed by a CNOT gate CX(q[1], q[2]) prepares the maximally entangled Bell state |Φ⁺⟩ = (|00⟩ + |11⟩)/√2. Neither qubit possesses an independent pure state on its own, yet measurements on q[1] and q[2] are perfectly correlated—forming the quantum resource that enables teleportation.',
  },
  {
    title: '3. Bell-Basis Measurement',
    body: 'Alice entangles her message qubit q[0] with her Bell-pair qubit q[1] via CX(q[0], q[1]) and applies H(q[0]). Measuring both qubits projects Bob’s distant qubit q[2] into one of four Pauli-rotated versions of |ψ⟩: |ψ⟩, X|ψ⟩, Z|ψ⟩, or ZX|ψ⟩—each occurring with 25% probability in an ideal circuit.',
  },
  {
    title: '4. Classical Feed-Forward with if_test()',
    body: 'Because quantum entanglement alone cannot transmit information faster than light, Alice sends her two classical measurement bits (c_z from q[0], c_x from q[1]) to Bob. Using Qiskit 2.x dynamic circuit control flow—with qc.if_test((c_x, 1)): qc.x(q[2]) and with qc.if_test((c_z, 1)): qc.z(q[2])—Bob conditionally applies Pauli corrections inside the same circuit execution to reconstruct |ψ⟩ exactly.',
  },
  {
    title: '5. Quantum Fidelity Verification',
    body: 'Measuring Bob’s qubit in only the computational basis (Z-basis) cannot confirm that relative phase φ survived teleportation (for instance, |+⟩ and |-⟩ have identical 50/50 Z-basis counts). QuantumLink extracts Bob’s reduced density matrix ρ_B and computes fidelity F = ⟨ψ|ρ_B|ψ⟩ (which reduces to |⟨ψ|φ_B⟩|² for pure states), alongside trace distance and purity Tr(ρ²).',
  },
  {
    title: '6. Noise & Communication Reliability',
    body: 'Real quantum hardware suffers from gate errors (modeled here as 1-qubit and 2-qubit depolarizing channels) and mid-circuit measurement readout errors (which trigger incorrect X or Z feed-forward gates). Reliability Analyzer sweeps noise probabilities across Haar-random states and compares average fidelity against the optimal classical measure-and-prepare bound of 2/3 ≈ 0.6667.',
  },
]

export const AboutProjectPage: React.FC = () => (
  <div className="space-y-6">
    <Card
      title="About QuantumLink"
      subtitle="Interactive Quantum Teleportation and Communication Reliability Analysis Platform Using Dynamic Circuits"
    >
      <p className="text-sm text-ink leading-relaxed max-w-4xl">
        QuantumLink is a local, open-source educational and experimental quantum computing platform
        built with <strong>React, TypeScript, Tailwind CSS, FastAPI, Qiskit 2.x, Qiskit Aer, NumPy,
        Pandas, and SQLite</strong>. Every simulation executes locally without external paid APIs or
        cloud quantum queues, making it ideal for coursework, laboratory verification, and
        dynamic-circuit demonstrations.
      </p>
    </Card>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {SECTIONS.map((s) => (
        <Card key={s.title} title={s.title}>
          <p className="text-xs text-ink-muted leading-relaxed">{s.body}</p>
        </Card>
      ))}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card title="Project Objectives">
        <ul className="list-disc pl-4 space-y-1.5 text-xs text-ink-muted leading-relaxed">
          <li>Prepare and normalize arbitrary single-qubit quantum states with Bloch visualization.</li>
          <li>Simulate true 3-qubit quantum teleportation using Qiskit <span className="font-mono text-navy">if_test()</span> dynamic circuits.</li>
          <li>Verify both amplitude and relative phase across all four Bell-measurement correction branches.</li>
          <li>Quantify noisy channel degradation relative to the 2/3 classical average fidelity limit.</li>
          <li>Persist, filter, inspect, and export reproducible experiment logs via SQLite and CSV.</li>
        </ul>
      </Card>
      <Card title="Scope & Known Limitations">
        <ul className="list-disc pl-4 space-y-1.5 text-xs text-ink-muted leading-relaxed">
          <li>Simulations run locally on Qiskit Aer&apos;s <span className="font-mono text-navy">density_matrix</span> simulator rather than physical QPUs.</li>
          <li>Noise modeling focuses on symmetric depolarizing gate errors and symmetric readout bit-flips (no T₁/T₂ thermal relaxation or crosstalk calibration).</li>
          <li>To keep interactive latency fast in browsers, per-shot density-matrix averaging caps snapshot extraction per run while collecting full classical shot counts.</li>
          <li>Intended strictly as a single-qubit teleportation and educational reliability benchmark.</li>
        </ul>
      </Card>
    </div>
  </div>
)
