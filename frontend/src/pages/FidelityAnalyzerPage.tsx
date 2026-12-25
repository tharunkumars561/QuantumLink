import React, { useState } from 'react'
import { AlertTriangle, Play, ShieldCheck } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BlochSphere } from '../components/BlochSphere'
import {
  Card,
  ErrorBanner,
  InfoBanner,
  LoadingSpinner,
  StatusBadge,
} from '../components/UI'
import { api } from '../services/api'
import type { FidelityAnalysisResult, MatrixEntry, NoiseConfig } from '../types/quantum'
import { fmt, fmtAngle, fmtPercent, getStatusVariant } from '../utils/format'

interface FidelityAnalyzerPageProps {
  theta: number
  phi: number
  onChangeAngles: (theta: number, phi: number) => void
}

const MatrixTable: React.FC<{ title: string; matrix: MatrixEntry[][] }> = ({
  title,
  matrix,
}) => (
  <div>
    <p className="text-xs font-semibold text-navy mb-2">{title}</p>
    <table className="w-full text-[11px] border border-borderc rounded-md overflow-hidden font-mono">
      <tbody>
        {matrix.map((row, r) => (
          <tr key={r} className="border-b last:border-b-0 border-borderc">
            {row.map((cell, c) => (
              <td
                key={c}
                className="py-2.5 px-2 text-center border-r last:border-r-0 border-borderc text-navy bg-surface"
              >
                {cell.real.toFixed(4)}
                {Math.abs(cell.imag) > 1e-6 && (
                  <span className="text-ink-muted">
                    {' '}
                    {cell.imag >= 0 ? '+' : '-'} {Math.abs(cell.imag).toFixed(4)}i
                  </span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

export const FidelityAnalyzerPage: React.FC<FidelityAnalyzerPageProps> = ({
  theta,
  phi,
  onChangeAngles,
}) => {
  const [mode, setMode] = useState<'ideal' | 'noisy'>('ideal')
  const [shots, setShots] = useState(512)
  const [noise, setNoise] = useState<NoiseConfig>({
    depolarizing_1q: 0.03,
    depolarizing_2q: 0.08,
    readout_error: 0.03,
  })
  const [result, setResult] = useState<FidelityAnalysisResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveRun, setSaveRun] = useState(false)

  const handleAnalyze = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.analyzeFidelity({
        theta,
        phi,
        shots,
        mode,
        noise: mode === 'noisy' ? noise : undefined,
        save_experiment: saveRun,
      })
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fidelity verification failed.')
    } finally {
      setLoading(false)
    }
  }

  const comparisonData = result
    ? [
        {
          basis: 'P(|0⟩)',
          Input: Number((result.input_state.probabilities.p0 * 100).toFixed(2)),
          Received: Number((result.output_probabilities.p0 * 100).toFixed(2)),
        },
        {
          basis: 'P(|1⟩)',
          Input: Number((result.input_state.probabilities.p1 * 100).toFixed(2)),
          Received: Number((result.output_probabilities.p1 * 100).toFixed(2)),
        },
      ]
    : []

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={handleAnalyze} />}

      {/* Educational warning required by spec */}
      <InfoBanner tone="amber" title="Important Verification Principle">
        Measuring Bob&apos;s qubit solely in the computational basis (Z-basis) does{' '}
        <strong>not</strong> verify an arbitrary quantum state—for example,{' '}
        <span className="font-mono">|+⟩</span> and <span className="font-mono">|-⟩</span> produce
        identical 50/50 Z-basis probabilities yet are orthogonal (F = 0). QuantumLink verifies both
        amplitude and relative phase φ using full pure-state overlap{' '}
        <span className="font-mono">|⟨ψ|φ_B⟩|²</span> and density-matrix fidelity{' '}
        <span className="font-mono">F = ⟨ψ|ρ_B|ψ⟩</span>.
      </InfoBanner>

      {/* Controls */}
      <Card
        title="Verification Parameters"
        subtitle="Compare Alice's prepared |ψ⟩ with Bob's teleported state under ideal or noisy conditions"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-end">
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">θ (rad)</label>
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
              className="w-full px-3 py-2 text-xs font-mono border border-borderc rounded-md"
            />
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">φ (rad)</label>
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
              className="w-full px-3 py-2 text-xs font-mono border border-borderc rounded-md"
            />
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Mode</label>
            <div className="grid grid-cols-2 rounded-md border border-borderc overflow-hidden">
              <button
                type="button"
                onClick={() => setMode('ideal')}
                className={`py-2 text-xs font-medium ${
                  mode === 'ideal' ? 'bg-navy text-white' : 'bg-surface text-ink'
                }`}
              >
                Ideal
              </button>
              <button
                type="button"
                onClick={() => setMode('noisy')}
                className={`py-2 text-xs font-medium ${
                  mode === 'noisy' ? 'bg-navy text-white' : 'bg-surface text-ink'
                }`}
              >
                Noisy
              </button>
            </div>
          </div>
          <div className="xl:col-span-2">
            <label className="block text-[11px] font-semibold text-navy mb-1">Shots</label>
            <select
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
            >
              {[128, 256, 512, 1024].map((n) => (
                <option key={n} value={n}>
                  {n} shots
                </option>
              ))}
            </select>
          </div>
          <div className="xl:col-span-2 flex items-center h-[34px]">
            <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={saveRun}
                onChange={(e) => setSaveRun(e.target.checked)}
                className="rounded border-borderc text-qblue"
              />
              Save to History
            </label>
          </div>
          <div className="xl:col-span-2">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-semibold disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {loading ? 'Verifying…' : 'Verify Fidelity'}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 items-center text-[11px] text-ink-muted">
          <span>Quick phase test:</span>
          {[
            { label: '|+⟩ (φ=0)', t: Math.PI / 2, p: 0 },
            { label: '|-⟩ (φ=π)', t: Math.PI / 2, p: Math.PI },
            { label: '|+i⟩ (φ=π/2)', t: Math.PI / 2, p: Math.PI / 2 },
            { label: 'Arbitrary', t: 1.13, p: 2.41 },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => onChangeAngles(q.t, q.p)}
              className="px-2 py-1 rounded border border-borderc bg-surface-secondary hover:bg-white font-mono text-[11px] text-navy"
            >
              {q.label}
            </button>
          ))}
          <span className="ml-auto font-mono">
            {fmtAngle(theta)} · {fmtAngle(phi)}
          </span>
        </div>

        {mode === 'noisy' && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-surface-secondary border border-borderc">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-navy">1Q Depolarizing</span>
                <span className="font-mono text-qblue">{fmtPercent(noise.depolarizing_1q)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.25}
                step={0.005}
                value={noise.depolarizing_1q}
                onChange={(e) =>
                  setNoise((p) => ({ ...p, depolarizing_1q: parseFloat(e.target.value) }))
                }
                className="q-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-navy">2Q CX Depolarizing</span>
                <span className="font-mono text-qblue">{fmtPercent(noise.depolarizing_2q)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.4}
                step={0.01}
                value={noise.depolarizing_2q}
                onChange={(e) =>
                  setNoise((p) => ({ ...p, depolarizing_2q: parseFloat(e.target.value) }))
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
                  setNoise((p) => ({ ...p, readout_error: parseFloat(e.target.value) }))
                }
                className="q-slider"
              />
            </div>
          </div>
        )}
      </Card>

      {loading && (
        <Card>
          <LoadingSpinner label="Computing pure-state and density-matrix fidelity…" />
        </Card>
      )}

      {!loading && result && (
        <>
          {/* Fidelity Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-borderc rounded-lg p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted uppercase tracking-wide">
                  Fidelity Score
                </span>
                <StatusBadge variant={getStatusVariant(result.fidelity)}>
                  {result.status}
                </StatusBadge>
              </div>
              <p className="mt-2 text-2xl font-semibold font-mono text-navy">
                {fmt(result.fidelity, 6)}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                {result.overlap_check.abs_inner_product_sq !== null
                  ? `Pure |⟨ψ|φ⟩|² = ${fmt(result.overlap_check.abs_inner_product_sq, 6)}`
                  : 'Mixed-state ⟨ψ|ρ_B|ψ⟩'}
              </p>
            </div>
            <div className="bg-surface border border-borderc rounded-lg p-5">
              <span className="text-xs font-medium text-ink-muted uppercase tracking-wide">
                Trace Distance
              </span>
              <p className="mt-2 text-2xl font-semibold font-mono text-navy">
                {fmt(result.trace_distance, 5)}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">0 = identical states</p>
            </div>
            <div className="bg-surface border border-borderc rounded-lg p-5">
              <span className="text-xs font-medium text-ink-muted uppercase tracking-wide">
                Output Purity Tr(ρ²)
              </span>
              <p className="mt-2 text-2xl font-semibold font-mono text-navy">
                {fmt(result.purity_output, 4)}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                1.0 = pure · 0.5 = maximally mixed
              </p>
            </div>
            <div className="bg-surface border border-borderc rounded-lg p-5">
              <span className="text-xs font-medium text-ink-muted uppercase tracking-wide">
                Bloch Separation
              </span>
              <p className="mt-2 text-2xl font-semibold font-mono text-navy">
                {fmt(result.bloch_distance, 5)}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                Output radius |r| = {fmt(result.output_bloch.radius, 4)}
              </p>
            </div>
          </div>

          {/* Bloch comparison & Z-basis chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card
              className="lg:col-span-6"
              title="Original vs Received Bloch Vectors"
              subtitle="Noise shrinks the Bloch vector radially toward the origin"
            >
              <BlochSphere
                vector={result.input_state.bloch}
                label="Original |ψ⟩"
                comparisonVector={result.output_bloch}
                comparisonLabel="Received ρ_B"
                size={310}
              />
            </Card>
            <Card
              className="lg:col-span-6"
              title="Computational-Basis Probability Comparison"
              subtitle="Necessary check, though insufficient alone to verify relative phase φ"
            >
              <div className="h-[235px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="basis" tick={{ fontSize: 12, fill: '#172B4D' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                    <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(v: unknown) => [`${v}%`, 'Probability']}
                      contentStyle={{ border: '1px solid #E2E8F0', borderRadius: '6px', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Input" fill="#3978C6" radius={[4, 4, 0, 0]} maxBarSize={48} />
                    <Bar dataKey="Received" fill="#35B8A5" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-start gap-2 text-[11px] text-ink-muted p-3 rounded bg-surface-secondary border border-borderc">
                <AlertTriangle className="w-3.5 h-3.5 text-status-warning shrink-0 mt-0.5" />
                <span>{result.explanation}</span>
              </div>
            </Card>
          </div>

          {/* Density Matrix side-by-side */}
          <Card
            title="Density-Matrix Comparison"
            subtitle={result.method}
            action={
              <StatusBadge variant="info">
                <ShieldCheck className="w-3 h-3" />
                {result.mode.toUpperCase()}
              </StatusBadge>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <MatrixTable title="Original Input State ρ_in = |ψ⟩⟨ψ|" matrix={result.input_state.density_matrix} />
              <MatrixTable title="Bob Received State ρ_B (from Aer)" matrix={result.output_density_matrix} />
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
