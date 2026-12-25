import React, { useState } from 'react'
import { Activity, CheckCircle2, Play, Save } from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Card,
  ErrorBanner,
  InfoBanner,
  LoadingSpinner,
  StatCard,
  StatusBadge,
} from '../components/UI'
import { api } from '../services/api'
import type { ReliabilityBenchmarkResult } from '../types/quantum'
import { fmt, fmtPercent } from '../utils/format'

export const ReliabilityAnalyzerPage: React.FC = () => {
  const [depol1q, setDepol1q] = useState(0.02)
  const [depol2q, setDepol2q] = useState(0.05)
  const [readoutErr, setReadoutErr] = useState(0.02)
  const [numStates, setNumStates] = useState(8)
  const [shots, setShots] = useState(256)
  const [sweepSteps, setSweepSteps] = useState(6)
  const [maxSweepNoise, setMaxSweepNoise] = useState(0.25)
  const [saveRun, setSaveRun] = useState(true)
  const [expName, setExpName] = useState('')
  const [result, setResult] = useState<ReliabilityBenchmarkResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRun = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.runReliabilityBenchmark({
        num_random_states: numStates,
        shots,
        depolarizing_1q: depol1q,
        depolarizing_2q: depol2q,
        readout_error: readoutErr,
        sweep_steps: sweepSteps,
        max_sweep_noise: maxSweepNoise,
        save_experiment: saveRun,
        experiment_name: expName.trim() || undefined,
      })
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reliability benchmark failed.')
    } finally {
      setLoading(false)
    }
  }

  const sweepChartData = (result?.sweep || []).map((p) => ({
    noise: `${(p.noise_level * 100).toFixed(1)}%`,
    noiseVal: Number((p.noise_level * 100).toFixed(1)),
    Ideal: Number(p.ideal_fidelity.toFixed(4)),
    Noisy: Number(p.noisy_fidelity.toFixed(4)),
    Classical: Number(p.classical_limit.toFixed(4)),
  }))

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={handleRun} />}

      <InfoBanner tone="blue" title="Classical Communication Benchmark: F_classical = 2/3 ≈ 0.6667">
        For an unknown pure single-qubit state sampled uniformly (Haar-random) over the Bloch sphere,
        the optimal classical measure-and-prepare strategy without entanglement achieves an average
        fidelity of <strong>2/3</strong> (Massar &amp; Popescu, 1995). Maintaining noisy average
        teleportation fidelity strictly above 0.6667 demonstrates genuine quantum communication
        advantage.
      </InfoBanner>

      {/* Configuration card */}
      <Card
        title="Noise Model & Benchmark Configuration"
        subtitle="Evaluate depolarizing gate errors and readout errors across multiple Haar-random states"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold text-navy">1-Qubit Depolarizing Error</span>
              <span className="font-mono text-qblue">{fmtPercent(depol1q)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.2}
              step={0.005}
              value={depol1q}
              onChange={(e) => setDepol1q(parseFloat(e.target.value))}
              className="q-slider"
            />
            <p className="text-[10px] text-ink-muted mt-1">Applied to u, h, x, z gates</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold text-navy">2-Qubit CX Depolarizing Error</span>
              <span className="font-mono text-qblue">{fmtPercent(depol2q)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.35}
              step={0.01}
              value={depol2q}
              onChange={(e) => setDepol2q(parseFloat(e.target.value))}
              className="q-slider"
            />
            <p className="text-[10px] text-ink-muted mt-1">Applied to entangling CNOT gates</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold text-navy">Symmetric Readout Error</span>
              <span className="font-mono text-qblue">{fmtPercent(readoutErr)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.25}
              step={0.005}
              value={readoutErr}
              onChange={(e) => setReadoutErr(parseFloat(e.target.value))}
              className="q-slider"
            />
            <p className="text-[10px] text-ink-muted mt-1">Bit-flip probability in mid-circuit measurements</p>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-borderc grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Random States</label>
            <select
              value={numStates}
              onChange={(e) => setNumStates(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
            >
              {[4, 6, 8, 12, 16, 20].map((n) => (
                <option key={n} value={n}>
                  {n} states
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Shots / State</label>
            <select
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
            >
              {[64, 128, 256, 512].map((n) => (
                <option key={n} value={n}>
                  {n} shots
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Sweep Steps</label>
            <select
              value={sweepSteps}
              onChange={(e) => setSweepSteps(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
            >
              {[4, 6, 8, 10].map((n) => (
                <option key={n} value={n}>
                  {n} points
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Max Sweep Noise</label>
            <select
              value={maxSweepNoise}
              onChange={(e) => setMaxSweepNoise(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
            >
              {[0.15, 0.25, 0.35, 0.45].map((v) => (
                <option key={v} value={v}>
                  {(v * 100).toFixed(0)}%
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Name (optional)</label>
            <input
              type="text"
              placeholder="e.g. Gate error sweep"
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={handleRun}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-semibold disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {loading ? 'Benchmarking…' : 'Run Benchmark'}
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-ink">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={saveRun}
              onChange={(e) => setSaveRun(e.target.checked)}
              className="rounded border-borderc text-qblue"
            />
            <Save className="w-3.5 h-3.5 text-ink-muted" />
            Save benchmark summary to Experiment History
          </label>
          {result?.experiment_id && (
            <span className="inline-flex items-center gap-1 text-status-success font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Saved as #{result.experiment_id}
            </span>
          )}
        </div>
      </Card>

      {loading && (
        <Card>
          <LoadingSpinner label="Simulating ideal and noisy teleportation across Haar-random states and noise sweep…" />
        </Card>
      )}

      {!loading && result && (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Ideal Avg Fidelity"
              value={fmt(result.ideal_summary.average_fidelity, 4)}
              subtext={`Range ${fmt(result.ideal_summary.min_fidelity, 4)} – ${fmt(result.ideal_summary.max_fidelity, 4)}`}
              icon={<Activity className="w-4 h-4" />}
              accent="green"
            />
            <StatCard
              label="Noisy Avg Fidelity"
              value={fmt(result.noisy_summary.average_fidelity, 4)}
              subtext={`Range ${fmt(result.noisy_summary.min_fidelity, 3)} – ${fmt(result.noisy_summary.max_fidelity, 3)}`}
              icon={<Activity className="w-4 h-4" />}
              accent={result.noisy_summary.above_classical_limit ? 'blue' : 'navy'}
            />
            <StatCard
              label="vs Classical Limit (2/3)"
              value={result.noisy_summary.above_classical_limit ? 'Above 2/3' : 'Below 2/3'}
              subtext={`Margin ${(result.noisy_summary.average_fidelity - result.classical_limit >= 0 ? '+' : '')}${fmt(result.noisy_summary.average_fidelity - result.classical_limit, 4)}`}
              icon={<Activity className="w-4 h-4" />}
              accent="teal"
            />
            <StatCard
              label="Execution Time"
              value={`${(result.execution_time_ms / 1000).toFixed(2)} s`}
              subtext={`${result.num_random_states} random states · ${result.sweep.length} sweep points`}
              icon={<Activity className="w-4 h-4" />}
              accent="navy"
            />
          </div>

          {/* Fidelity vs Noise Graph */}
          <Card
            title="Fidelity vs Noise Level (Ideal vs Noisy vs Classical Limit)"
            subtitle="Sweep scales 1Q depolarizing, 2Q CX depolarizing, and readout errors proportionally"
          >
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sweepChartData} margin={{ top: 10, right: 24, left: -8, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="noise"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    label={{
                      value: 'Scaled Max Channel Noise Probability',
                      position: 'insideBottom',
                      offset: -6,
                      fontSize: 11,
                      fill: '#64748B',
                    }}
                  />
                  <YAxis
                    domain={[0.4, 1.03]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    label={{
                      value: 'Average Fidelity',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 16,
                      fontSize: 11,
                      fill: '#64748B',
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <ReferenceLine
                    y={2 / 3}
                    stroke="#D97706"
                    strokeDasharray="6 4"
                    strokeWidth={1.6}
                    label={{
                      value: 'Classical limit (2/3)',
                      position: 'right',
                      fill: '#D97706',
                      fontSize: 10,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Ideal"
                    stroke="#16A34A"
                    strokeWidth={2.2}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Noisy"
                    stroke="#3978C6"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Per-state comparison table */}
          <Card
            title="Per-State Ideal vs Noisy Comparison"
            subtitle={`Haar-random single-qubit states tested at 1Q=${fmtPercent(depol1q)}, 2Q=${fmtPercent(depol2q)}, Readout=${fmtPercent(readoutErr)}`}
            padding="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-surface-secondary border-b border-borderc text-ink-muted text-left">
                    <th className="py-2.5 px-4 font-semibold">#</th>
                    <th className="py-2.5 px-4 font-semibold">State</th>
                    <th className="py-2.5 px-4 font-semibold text-right">θ (rad)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">φ (rad)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Ideal F</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Noisy F</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Δ (Noisy − Ideal)</th>
                    <th className="py-2.5 px-4 font-semibold text-center">vs 2/3 Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderc">
                  {result.state_trials.map((t) => (
                    <tr key={t.index} className="hover:bg-surface-secondary/50">
                      <td className="py-2.5 px-4 font-mono text-ink-muted">{t.index}</td>
                      <td className="py-2.5 px-4 font-medium text-navy">{t.state_label}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{fmt(t.theta, 3)}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{fmt(t.phi, 3)}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-status-success font-semibold">
                        {fmt(t.ideal_fidelity, 5)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-navy font-semibold">
                        {fmt(t.noisy_fidelity, 4)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-ink-muted">
                        {fmt(t.delta, 4)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <StatusBadge variant={t.above_classical ? 'success' : 'error'}>
                          {t.above_classical ? 'Above 2/3' : 'Below 2/3'}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <p className="text-[11px] text-ink-muted leading-relaxed">
            <strong>Benchmark assumption:</strong> {result.classical_limit_assumption}
          </p>
        </>
      )}
    </div>
  )
}
