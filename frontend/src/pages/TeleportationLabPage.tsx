import React, { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Play,
  Radio,
  Save,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BlochSphere } from '../components/BlochSphere'
import { QuantumCircuitDiagram } from '../components/QuantumCircuitDiagram'
import {
  Card,
  ErrorBanner,
  InfoBanner,
  LoadingSpinner,
  StatusBadge,
} from '../components/UI'
import { api } from '../services/api'
import type { NoiseConfig, TeleportationResult } from '../types/quantum'
import { fmt, fmtAngle, fmtPercent, getStatusVariant } from '../utils/format'

interface TeleportationLabPageProps {
  theta: number
  phi: number
  result: TeleportationResult | null
  onChangeAngles: (theta: number, phi: number) => void
  onResult: (res: TeleportationResult) => void
  onNavigateFidelity: () => void
}

export const TeleportationLabPage: React.FC<TeleportationLabPageProps> = ({
  theta,
  phi,
  result,
  onChangeAngles,
  onResult,
  onNavigateFidelity,
}) => {
  const [shots, setShots] = useState(1024)
  const [mode, setMode] = useState<'ideal' | 'noisy'>('ideal')
  const [noise, setNoise] = useState<NoiseConfig>({
    depolarizing_1q: 0.02,
    depolarizing_2q: 0.05,
    readout_error: 0.02,
  })
  const [saveToDb, setSaveToDb] = useState(true)
  const [expName, setExpName] = useState('')
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null)
  const [showAscii, setShowAscii] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRun = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.runTeleportation({
        theta,
        phi,
        shots,
        mode,
        noise: mode === 'noisy' ? noise : undefined,
        save_experiment: saveToDb,
        experiment_name: expName.trim() || undefined,
      })
      onResult(res)
      setSelectedBranch(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.')
    } finally {
      setLoading(false)
    }
  }

  const activeBranch = result?.bell_outcomes.find((b) => b.outcome_bits === selectedBranch) || null

  const countsChartData = result
    ? result.bell_outcomes.map((b) => ({
        outcome: `${b.outcome_bits} (${b.correction_gates.join('→') || 'I'})`,
        bits: b.outcome_bits,
        counts: b.counts,
        probability: Number((b.probability * 100).toFixed(1)),
      }))
    : []

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={handleRun} />}

      {/* Configuration toolbar */}
      <Card
        title="Simulation Configuration"
        subtitle="Configure Alice's input state, Aer shot count, dynamic noise model, and SQLite persistence"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-end">
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">
              Input θ (rad)
            </label>
            <input
              type="number"
              min={0}
              max={Number(Math.PI.toFixed(4))}
              step={0.05}
              value={Number(theta.toFixed(4))}
              onChange={(e) => {
                const v = parseFloat(e.target.value)
                if (!Number.isNaN(v)) onChangeAngles(Math.max(0, Math.min(Math.PI, v)), phi)
              }}
              className="w-full px-3 py-2 text-xs font-mono border border-borderc rounded-md focus:outline-none focus:border-qblue"
            />
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">
              Input φ (rad)
            </label>
            <input
              type="number"
              min={0}
              max={Number((2 * Math.PI).toFixed(4))}
              step={0.05}
              value={Number(phi.toFixed(4))}
              onChange={(e) => {
                const v = parseFloat(e.target.value)
                if (!Number.isNaN(v)) onChangeAngles(theta, Math.max(0, Math.min(2 * Math.PI, v)))
              }}
              className="w-full px-3 py-2 text-xs font-mono border border-borderc rounded-md focus:outline-none focus:border-qblue"
            />
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Shots</label>
            <select
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface focus:outline-none focus:border-qblue"
            >
              {[128, 256, 512, 1024, 2048, 4096].map((n) => (
                <option key={n} value={n}>
                  {n} shots
                </option>
              ))}
            </select>
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Mode</label>
            <div className="grid grid-cols-2 rounded-md border border-borderc overflow-hidden">
              <button
                type="button"
                onClick={() => setMode('ideal')}
                className={`py-2 text-xs font-medium transition-colors ${
                  mode === 'ideal' ? 'bg-navy text-white' : 'bg-surface text-ink hover:bg-surface-secondary'
                }`}
              >
                Ideal
              </button>
              <button
                type="button"
                onClick={() => setMode('noisy')}
                className={`py-2 text-xs font-medium transition-colors ${
                  mode === 'noisy' ? 'bg-navy text-white' : 'bg-surface text-ink hover:bg-surface-secondary'
                }`}
              >
                Noisy
              </button>
            </div>
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">
              Experiment Name (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Bell check |+i⟩"
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md focus:outline-none focus:border-qblue"
            />
          </div>
          <div className="xl:col-span-2">
            <button
              type="button"
              onClick={handleRun}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {loading ? 'Running…' : 'Run Simulation'}
            </button>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-borderc flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={saveToDb}
              onChange={(e) => setSaveToDb(e.target.checked)}
              className="rounded border-borderc text-qblue focus:ring-qblue"
            />
            <Save className="w-3.5 h-3.5 text-ink-muted" />
            Save run to Experiment History (SQLite)
          </label>
          <span className="text-[11px] text-ink-muted font-mono">
            θ = {fmtAngle(theta)} · φ = {fmtAngle(phi)}
          </span>
        </div>

        {mode === 'noisy' && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-surface-secondary border border-borderc">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-navy">1Q Depolarizing Error</span>
                <span className="font-mono text-qblue">{fmtPercent(noise.depolarizing_1q)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.25}
                step={0.005}
                value={noise.depolarizing_1q}
                onChange={(e) =>
                  setNoise((prev) => ({ ...prev, depolarizing_1q: parseFloat(e.target.value) }))
                }
                className="q-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-navy">2Q CX Depolarizing Error</span>
                <span className="font-mono text-qblue">{fmtPercent(noise.depolarizing_2q)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.4}
                step={0.01}
                value={noise.depolarizing_2q}
                onChange={(e) =>
                  setNoise((prev) => ({ ...prev, depolarizing_2q: parseFloat(e.target.value) }))
                }
                className="q-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-navy">Readout Error</span>
                <span className="font-mono text-qblue">{fmtPercent(noise.readout_error)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.3}
                step={0.005}
                value={noise.readout_error}
                onChange={(e) =>
                  setNoise((prev) => ({ ...prev, readout_error: parseFloat(e.target.value) }))
                }
                className="q-slider"
              />
            </div>
          </div>
        )}
      </Card>

      {/* Alice -> Classical Channel -> Bob Visual Schematic */}
      <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-stretch">
        <div className="md:col-span-4 bg-surface border border-borderc rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-navy">Alice (Sender)</span>
            <StatusBadge variant="info">q[0], q[1]</StatusBadge>
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Holds unknown input state <span className="font-mono text-navy">|ψ⟩</span> on <span className="font-mono">q[0]</span> and one half of the Bell pair <span className="font-mono">q[1]</span>. Performs CX + H and mid-circuit measurement.
          </p>
          {result && (
            <div className="mt-3 p-2.5 rounded bg-surface-secondary border border-borderc text-[11px] font-mono text-navy">
              {result.input_state.dirac}
            </div>
          )}
        </div>

        <div className="md:col-span-3 flex flex-col items-center justify-center bg-qblue-soft/60 border border-blue-200/70 rounded-lg p-4 text-center">
          <Radio className="w-5 h-5 text-qblue mb-1.5" />
          <p className="text-xs font-semibold text-navy">Classical Feed-Forward</p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            Transmits 2 bits <span className="font-mono text-navy">(c_z, c_x)</span>
          </p>
          {activeBranch && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-blue-200 text-xs font-mono font-semibold text-qblue">
              c_z={activeBranch.c_z_bit}, c_x={activeBranch.c_x_bit}
              <ArrowRight className="w-3 h-3" />
              {activeBranch.correction_gates.join('→') || 'I'}
            </div>
          )}
        </div>

        <div className="md:col-span-4 bg-surface border border-borderc rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-navy">Bob (Receiver)</span>
            <StatusBadge variant="info">q[2]</StatusBadge>
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Holds entangled qubit <span className="font-mono">q[2]</span>. Executes conditional{' '}
            <span className="font-mono text-navy">if_test(c_x==1) X</span> and{' '}
            <span className="font-mono text-navy">if_test(c_z==1) Z</span> gates to recover <span className="font-mono">|ψ⟩</span>.
          </p>
          {result && (
            <div className="mt-3 flex items-center justify-between p-2.5 rounded bg-surface-secondary border border-borderc text-[11px]">
              <span className="text-ink-muted">Verified Fidelity</span>
              <span className="font-mono font-semibold text-navy">{fmt(result.fidelity, 6)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Circuit Diagram */}
      <Card
        title="Three-Qubit Dynamic Teleportation Circuit"
        subtitle="Click any Bell measurement outcome below to highlight its active if_test() correction gates"
        action={
          result && (
            <button
              type="button"
              onClick={() => setShowAscii((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-borderc text-[11px] font-medium text-ink hover:bg-surface-secondary"
            >
              <Terminal className="w-3 h-3" />
              {showAscii ? 'Hide Qiskit ASCII' : 'Show Qiskit ASCII'}
            </button>
          )
        }
      >
        <QuantumCircuitDiagram
          theta={theta}
          phi={phi}
          highlightOutcome={activeBranch}
        />
        {showAscii && result && (
          <pre className="mt-4 p-4 rounded-md bg-surface-secondary border border-borderc text-[11px] font-mono text-navy overflow-x-auto leading-snug">
            {result.circuit_ascii}
          </pre>
        )}
      </Card>

      {loading && (
        <Card>
          <LoadingSpinner label="Executing Qiskit Aer density_matrix dynamic circuit simulation…" />
        </Card>
      )}

      {!loading && result && (
        <>
          {/* Execution Results Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card
              className="lg:col-span-5"
              title="Execution Result"
              subtitle={`Completed in ${result.execution_time_ms.toFixed(1)} ms · ${result.shots} shots`}
              action={
                <StatusBadge variant={getStatusVariant(result.fidelity)}>
                  {result.verification_status}
                </StatusBadge>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-surface-secondary border border-borderc">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">State Fidelity</p>
                    <p className="text-xl font-semibold font-mono text-navy mt-1">
                      {fmt(result.fidelity, 5)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-secondary border border-borderc">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">Output Purity</p>
                    <p className="text-xl font-semibold font-mono text-navy mt-1">
                      {fmt(result.output_state.purity, 4)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-secondary border border-borderc">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">Trace Distance</p>
                    <p className="text-base font-semibold font-mono text-navy mt-1">
                      {fmt(result.trace_distance, 5)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-secondary border border-borderc">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">Bloch Distance</p>
                    <p className="text-base font-semibold font-mono text-navy mt-1">
                      {fmt(result.bloch_distance, 5)}
                    </p>
                  </div>
                </div>

                <InfoBanner tone={result.fidelity >= 0.95 ? 'green' : result.fidelity >= 2 / 3 ? 'amber' : 'blue'}>
                  {result.explanation}
                </InfoBanner>

                <div className="text-[11px] text-ink-muted leading-relaxed p-3 rounded bg-surface-secondary border border-borderc">
                  <span className="font-semibold text-navy">Classical bit ordering: </span>
                  {result.bit_ordering_note}
                </div>

                {result.experiment_id && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-status-success font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Saved to SQLite database as Experiment #{result.experiment_id}.
                  </p>
                )}

                <button
                  type="button"
                  onClick={onNavigateFidelity}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-qblue/30 bg-qblue-soft text-qblue hover:bg-blue-100/70 text-xs font-medium transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Inspect in Fidelity Analyzer
                </button>
              </div>
            </Card>

            <Card
              className="lg:col-span-7"
              title="Alice vs Bob Bloch Vector Comparison"
              subtitle="Solid blue = Alice input |ψ⟩ · Dashed teal = Bob received state ρ_B"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <BlochSphere
                  vector={result.input_state.bloch}
                  label="Alice |ψ⟩"
                  comparisonVector={activeBranch ? activeBranch.bob_bloch : result.output_state.bloch}
                  comparisonLabel={activeBranch ? `Bob (${activeBranch.outcome_bits})` : 'Bob ρ_B'}
                  size={290}
                />
                <div className="h-[240px] w-full">
                  <p className="text-xs font-semibold text-navy mb-2">
                    Classical Measurement Outcomes (c_z, c_x)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={countsChartData} margin={{ top: 6, right: 12, left: -16, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="bits"
                        tick={{ fontSize: 11, fill: '#172B4D', fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [String(val), 'Shots']}
                        contentStyle={{
                          border: '1px solid #E2E8F0',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="counts" fill="#35B8A5" radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
          </div>

          {/* All 4 Bell correction branches table */}
          <Card
            title="Bell-Measurement Branches & Conditional Corrections"
            subtitle="Click a row to highlight that classical branch on the circuit diagram and Bloch sphere"
            padding="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-surface-secondary border-b border-borderc text-ink-muted text-left">
                    <th className="py-2.5 px-4 font-semibold">Bits (c_z c_x)</th>
                    <th className="py-2.5 px-4 font-semibold">q[0] → c_z</th>
                    <th className="py-2.5 px-4 font-semibold">q[1] → c_x</th>
                    <th className="py-2.5 px-4 font-semibold">if_test() Correction</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Shots</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Prob.</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Branch Fidelity</th>
                    <th className="py-2.5 px-4 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {result.bell_outcomes.map((branch) => {
                    const isSelected = selectedBranch === branch.outcome_bits
                    return (
                      <tr
                        key={branch.outcome_bits}
                        onClick={() =>
                          setSelectedBranch(isSelected ? null : branch.outcome_bits)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-qblue-soft' : 'hover:bg-surface-secondary/60'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-navy">
                          {branch.outcome_bits}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-ink">{branch.c_z_bit}</td>
                        <td className="py-2.5 px-4 font-mono text-ink">{branch.c_x_bit}</td>
                        <td className="py-2.5 px-4 font-mono text-qblue font-medium">
                          {branch.correction}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono">{branch.counts}</td>
                        <td className="py-2.5 px-4 text-right font-mono">
                          {fmtPercent(branch.probability)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-navy">
                          {fmt(branch.fidelity, 5)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <StatusBadge variant={getStatusVariant(branch.fidelity)}>
                            {branch.verified ? 'Verified' : 'Degraded'}
                          </StatusBadge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Protocol Execution Steps */}
          <Card title="Protocol Execution Steps" subtitle="Dynamic circuit execution sequence">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {result.circuit_steps.map((s) => (
                <div
                  key={s.step}
                  className="p-3.5 rounded-lg border border-borderc bg-surface-secondary/50"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-qblue">
                      Step {s.step} · {s.actor}
                    </span>
                    <Cpu className="w-3.5 h-3.5 text-ink-muted" />
                  </div>
                  <p className="text-xs font-semibold text-navy">{s.title}</p>
                  <p className="font-mono text-[10px] text-[#1E8A7B] mt-0.5">{s.gate}</p>
                  <p className="text-[11px] text-ink-muted mt-1.5 leading-relaxed">
                    {s.description}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
