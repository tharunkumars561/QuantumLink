import React from 'react'

interface QuantumCircuitDiagramProps {
  theta: number
  phi: number
  highlightOutcome?: { c_z_bit: number; c_x_bit: number } | null
}

export const QuantumCircuitDiagram: React.FC<QuantumCircuitDiagramProps> = ({
  theta,
  phi,
  highlightOutcome = null,
}) => {
  const yQ0 = 56
  const yQ1 = 112
  const yQ2 = 168
  const yCz = 224
  const yCx = 256

  const xStart = 98
  const xEnd = 824

  const activeX = highlightOutcome ? highlightOutcome.c_x_bit === 1 : true
  const activeZ = highlightOutcome ? highlightOutcome.c_z_bit === 1 : true

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 850 296"
        className="w-full min-w-[700px] h-auto"
        role="img"
        aria-label="Three-qubit dynamic quantum teleportation circuit with Qiskit if_test feed-forward"
      >
        {/* Subtle region headers */}
        <rect x="108" y="12" width="112" height="190" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="164" y="28" textAnchor="middle" className="fill-ink-muted text-[10px] font-semibold uppercase tracking-wide">
          1. Prepare |ψ⟩
        </text>

        <rect x="234" y="12" width="128" height="190" rx="6" fill="#F0FAF8" stroke="#CCF0EA" />
        <text x="298" y="28" textAnchor="middle" className="fill-[#1E7F72] text-[10px] font-semibold uppercase tracking-wide">
          2. Bell Pair
        </text>

        <rect x="376" y="12" width="134" height="190" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="443" y="28" textAnchor="middle" className="fill-ink-muted text-[10px] font-semibold uppercase tracking-wide">
          3. Bell Basis
        </text>

        <rect x="524" y="12" width="112" height="190" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
        <text x="580" y="28" textAnchor="middle" className="fill-ink-muted text-[10px] font-semibold uppercase tracking-wide">
          4. Mid-Circuit Meas
        </text>

        <rect x="650" y="12" width="166" height="190" rx="6" fill="#EEF4FC" stroke="#C7DDF6" />
        <text x="733" y="28" textAnchor="middle" className="fill-qblue text-[10px] font-semibold uppercase tracking-wide">
          5. if_test() Feed-Forward
        </text>

        {/* Wire labels */}
        <text x="88" y={yQ0 - 4} textAnchor="end" className="fill-navy text-[12px] font-semibold font-mono">
          q[0]
        </text>
        <text x="88" y={yQ0 + 10} textAnchor="end" className="fill-ink-muted text-[10px]">
          Alice msg
        </text>

        <text x="88" y={yQ1 - 4} textAnchor="end" className="fill-navy text-[12px] font-semibold font-mono">
          q[1]
        </text>
        <text x="88" y={yQ1 + 10} textAnchor="end" className="fill-ink-muted text-[10px]">
          Alice Bell
        </text>

        <text x="88" y={yQ2 - 4} textAnchor="end" className="fill-navy text-[12px] font-semibold font-mono">
          q[2]
        </text>
        <text x="88" y={yQ2 + 10} textAnchor="end" className="fill-ink-muted text-[10px]">
          Bob target
        </text>

        <text x="88" y={yCz + 4} textAnchor="end" className="fill-ink-muted text-[11px] font-semibold font-mono">
          c_z (q0)
        </text>
        <text x="88" y={yCx + 4} textAnchor="end" className="fill-ink-muted text-[11px] font-semibold font-mono">
          c_x (q1)
        </text>

        {/* Quantum wires */}
        <line x1={xStart} y1={yQ0} x2={xEnd} y2={yQ0} stroke="#475569" strokeWidth="1.5" />
        <line x1={xStart} y1={yQ1} x2={xEnd} y2={yQ1} stroke="#475569" strokeWidth="1.5" />
        <line x1={xStart} y1={yQ2} x2={xEnd} y2={yQ2} stroke="#475569" strokeWidth="1.5" />

        {/* Classical double wires */}
        <line x1={xStart} y1={yCz - 2} x2={xEnd} y2={yCz - 2} stroke="#94A3B8" strokeWidth="1.2" />
        <line x1={xStart} y1={yCz + 2} x2={xEnd} y2={yCz + 2} stroke="#94A3B8" strokeWidth="1.2" />
        <line x1={xStart} y1={yCx - 2} x2={xEnd} y2={yCx - 2} stroke="#94A3B8" strokeWidth="1.2" />
        <line x1={xStart} y1={yCx + 2} x2={xEnd} y2={yCx + 2} stroke="#94A3B8" strokeWidth="1.2" />

        {/* Gate 1: U(theta, phi, 0) on q[0] */}
        <rect x="122" y={yQ0 - 18} width="84" height="36" rx="4" fill="#172B4D" />
        <text x="164" y={yQ0 - 2} textAnchor="middle" className="fill-white text-[11px] font-semibold font-mono">
          U(θ, φ, 0)
        </text>
        <text x="164" y={yQ0 + 11} textAnchor="middle" className="fill-[#CBD5E1] text-[9px] font-mono">
          {theta.toFixed(2)}, {phi.toFixed(2)}
        </text>

        {/* Gate 2: H on q[1] */}
        <rect x="248" y={yQ1 - 17} width="34" height="34" rx="4" fill="#35B8A5" />
        <text x="265" y={yQ1 + 5} textAnchor="middle" className="fill-white text-[14px] font-bold font-mono">
          H
        </text>

        {/* Gate 3: CX(q[1], q[2]) */}
        <line x1="326" y1={yQ1} x2="326" y2={yQ2 + 12} stroke="#35B8A5" strokeWidth="2.2" />
        <circle cx="326" cy={yQ1} r="5.5" fill="#35B8A5" />
        <circle cx="326" cy={yQ2} r="12" fill="#FFFFFF" stroke="#35B8A5" strokeWidth="2.2" />
        <line x1="316" y1={yQ2} x2="336" y2={yQ2} stroke="#35B8A5" strokeWidth="2" />
        <line x1="326" y1={yQ2 - 10} x2="326" y2={yQ2 + 10} stroke="#35B8A5" strokeWidth="2" />

        {/* Gate 4: CX(q[0], q[1]) */}
        <line x1="412" y1={yQ0} x2="412" y2={yQ1 + 12} stroke="#3978C6" strokeWidth="2.2" />
        <circle cx="412" cy={yQ0} r="5.5" fill="#3978C6" />
        <circle cx="412" cy={yQ1} r="12" fill="#FFFFFF" stroke="#3978C6" strokeWidth="2.2" />
        <line x1="402" y1={yQ1} x2="422" y2={yQ1} stroke="#3978C6" strokeWidth="2" />
        <line x1="412" y1={yQ1 - 10} x2="412" y2={yQ1 + 10} stroke="#3978C6" strokeWidth="2" />

        {/* Gate 5: H on q[0] */}
        <rect x="456" y={yQ0 - 17} width="34" height="34" rx="4" fill="#3978C6" />
        <text x="473" y={yQ0 + 5} textAnchor="middle" className="fill-white text-[14px] font-bold font-mono">
          H
        </text>

        {/* Measurement q[0] -> c_z */}
        <line x1="554" y1={yQ0 + 17} x2="554" y2={yCz} stroke="#64748B" strokeWidth="1.3" strokeDasharray="3 2" />
        <circle cx="554" cy={yCz} r="3.5" fill="#64748B" />
        <rect x="537" y={yQ0 - 17} width="34" height="34" rx="4" fill="#FFFFFF" stroke="#172B4D" strokeWidth="1.8" />
        <path d="M 544 63 A 10 10 0 0 1 564 63" fill="none" stroke="#172B4D" strokeWidth="1.5" />
        <line x1="554" y1="63" x2="562" y2="49" stroke="#172B4D" strokeWidth="1.5" />

        {/* Measurement q[1] -> c_x */}
        <line x1="602" y1={yQ1 + 17} x2="602" y2={yCx} stroke="#64748B" strokeWidth="1.3" strokeDasharray="3 2" />
        <circle cx="602" cy={yCx} r="3.5" fill="#64748B" />
        <rect x="585" y={yQ1 - 17} width="34" height="34" rx="4" fill="#FFFFFF" stroke="#172B4D" strokeWidth="1.8" />
        <path d="M 592 119 A 10 10 0 0 1 612 119" fill="none" stroke="#172B4D" strokeWidth="1.5" />
        <line x1="602" y1="119" x2="610" y2="105" stroke="#172B4D" strokeWidth="1.5" />

        {/* Conditional X gate (controlled by c_x) */}
        <line
          x1="696"
          y1={yQ2 + 17}
          x2="696"
          y2={yCx}
          stroke={activeX ? '#3978C6' : '#CBD5E1'}
          strokeWidth={activeX ? '1.8' : '1.2'}
          strokeDasharray="4 3"
        />
        <circle cx="696" cy={yCx} r="4" fill={activeX ? '#3978C6' : '#CBD5E1'} />
        <rect
          x="674"
          y={yQ2 - 17}
          width="44"
          height="34"
          rx="4"
          fill={activeX ? '#3978C6' : '#F1F5F9'}
          stroke={activeX ? '#2E66AC' : '#CBD5E1'}
          strokeWidth="1.4"
        />
        <text
          x="696"
          y={yQ2 + 5}
          textAnchor="middle"
          className={`${activeX ? 'fill-white' : 'fill-ink-muted'} text-[13px] font-bold font-mono`}
        >
          X
        </text>
        <text x="696" y={yQ2 - 22} textAnchor="middle" className="fill-ink-muted text-[9px] font-mono">
          c_x==1
        </text>

        {/* Conditional Z gate (controlled by c_z) */}
        <line
          x1="766"
          y1={yQ2 + 17}
          x2="766"
          y2={yCz}
          stroke={activeZ ? '#172B4D' : '#CBD5E1'}
          strokeWidth={activeZ ? '1.8' : '1.2'}
          strokeDasharray="4 3"
        />
        <circle cx="766" cy={yCz} r="4" fill={activeZ ? '#172B4D' : '#CBD5E1'} />
        <rect
          x="744"
          y={yQ2 - 17}
          width="44"
          height="34"
          rx="4"
          fill={activeZ ? '#172B4D' : '#F1F5F9'}
          stroke={activeZ ? '#172B4D' : '#CBD5E1'}
          strokeWidth="1.4"
        />
        <text
          x="766"
          y={yQ2 + 5}
          textAnchor="middle"
          className={`${activeZ ? 'fill-white' : 'fill-ink-muted'} text-[13px] font-bold font-mono`}
        >
          Z
        </text>
        <text x="766" y={yQ2 - 22} textAnchor="middle" className="fill-ink-muted text-[9px] font-mono">
          c_z==1
        </text>

        {/* Output state label */}
        <text x="826" y={yQ2 + 4} textAnchor="start" className="fill-qteal text-[12px] font-bold font-mono">
          |ψ⟩
        </text>
      </svg>
    </div>
  )
}
