import React, { useCallback, useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, RotateCcw, Shuffle, Sparkles } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BlochSphere } from '../components/BlochSphere'
import { Card, ErrorBanner, InfoBanner, StatusBadge } from '../components/UI'
import { api } from '../services/api'
import type { QuantumStatePayload, StatePreset } from '../types/quantum'
import { fmt, fmtAngle, fmtPercent } from '../utils/format'

interface StateGeneratorPageProps {
  theta: number
  phi: number
  preparedState: QuantumStatePayload | null
  onChangeAngles: (theta: number, phi: number) => void
  onStatePrepared: (state: QuantumStatePayload) => void
  onProceedToTeleport: () => void
}

const FALLBACK_PRESETS: StatePreset[] = [
  { label: '|0⟩', theta: 0, phi: 0 },
  { label: '|1⟩', theta: Math.PI, phi: 0 },
  { label: '|+⟩', theta: Math.PI / 2, phi: 0 },
  { label: '|-⟩', theta: Math.PI / 2, phi: Math.PI },
  { label: '|+i⟩', theta: Math.PI / 2, phi: Math.PI / 2 },
  { label: '|-i⟩', theta: Math.PI / 2, phi: (3 * Math.PI) / 2 },
]

export const StateGeneratorPage: React.FC<StateGeneratorPageProps> = ({
  theta,
  phi,
  preparedState,
  onChangeAngles,
  onStatePrepared,
  onProceedToTeleport,
}) => {
  const [presets, setPresets] = useState<StatePreset[]>(FALLBACK_PRESETS)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preparedNotice, setPreparedNotice] = useState(false)

  useEffect(() => {
    api
      .getPresets()
      .then((res) => setPresets(res.presets))
      .catch(() => {
        // Keep canonical angle presets locally for slider convenience
      })
  }, [])

  const fetchState = useCallback(
    async (t: number, p: number, showPrepared = false) => {
      setLoading(true)
      setError(null)
      try {
        const result = await api.generateState(t, p)
        onStatePrepared(result)
        if (showPrepared) {
          setPreparedNotice(true)
          setTimeout(() => setPreparedNotice(false), 3000)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to compute state on backend.')
      } finally {
        setLoading(false)
      }
    },
    [onStatePrepared]
  )

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchState(theta, phi)
    }, 90)
    return () => clearTimeout(timer)
  }, [theta, phi, fetchState])

  const handleRandom = async () => {
    setLoading(true)
    setError(null)
    try {
      const rand = await api.randomState()
      onChangeAngles(rand.theta, rand.phi)
      onStatePrepared(rand)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate random state.')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    onChangeAngles(0, 0)
    setPreparedNotice(false)
  }

  const probData = preparedState
    ? [
        { basis: '|0⟩', probability: Number((preparedState.probabilities.p0 * 100).toFixed(2)), fill: '#3978C6' },
        { basis: '|1⟩', probability: Number((preparedState.probabilities.p1 * 100).toFixed(2)), fill: '#35B8A5' },
      ]
    : []

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={() => fetchState(theta, phi)} />}

      <InfoBanner tone="blue">
        Parameterized single-qubit pure state:{' '}
        <span className="font-mono font-semibold">
          |ψ⟩ = cos(θ/2)|0⟩ + e^(iφ)sin(θ/2)|1⟩
        </span>{' '}
        with polar angle θ ∈ [0, π] and azimuthal phase φ ∈ [0, 2π]. Calculations are verified and
        normalized by the Python backend.
      </InfoBanner>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls panel */}
        <Card
          className="lg:col-span-5"
          title="State Parameters"
          subtitle="Adjust spherical Bloch coordinates or choose a canonical basis state"
          action={
            preparedState?.is_normalized && (
              <StatusBadge variant="success">
                <CheckCircle2 className="w-3 h-3" />
                Normalized
              </StatusBadge>
            )
          }
        >
          <div className="space-y-6">
            {/* Theta slider */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="theta-slider" className="text-xs font-semibold text-navy">
                  Polar Angle (θ)
                </label>
                <span className="text-xs font-mono text-qblue font-medium">{fmtAngle(theta)}</span>
              </div>
              <input
                id="theta-slider"
                type="range"
                min={0}
                max={Math.PI}
                step={0.01}
                value={theta}
                onChange={(e) => onChangeAngles(parseFloat(e.target.value), phi)}
                className="q-slider"
              />
              <div className="flex justify-between text-[10px] text-ink-muted font-mono mt-1">
                <span>0 (|0⟩)</span>
                <span>π/2 (Equator)</span>
                <span>π (|1⟩)</span>
              </div>
            </div>

            {/* Phi slider */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="phi-slider" className="text-xs font-semibold text-navy">
                  Relative Phase (φ)
                </label>
                <span className="text-xs font-mono text-[#1E8A7B] font-medium">{fmtAngle(phi)}</span>
              </div>
              <input
                id="phi-slider"
                type="range"
                min={0}
                max={2 * Math.PI}
                step={0.01}
                value={phi}
                onChange={(e) => onChangeAngles(theta, parseFloat(e.target.value))}
                className="q-slider"
              />
              <div className="flex justify-between text-[10px] text-ink-muted font-mono mt-1">
                <span>0</span>
                <span>π/2</span>
                <span>π</span>
                <span>3π/2</span>
                <span>2π</span>
              </div>
            </div>

            {/* Presets */}
            <div>
              <p className="text-xs font-semibold text-navy mb-2">Canonical Basis Presets</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {presets.map((preset) => {
                  const isActive =
                    Math.abs(preset.theta - theta) < 0.03 &&
                    Math.abs((preset.phi % (2 * Math.PI)) - (phi % (2 * Math.PI))) < 0.03
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onChangeAngles(preset.theta, preset.phi)}
                      className={`py-1.5 rounded-md font-mono text-xs font-medium border transition-colors ${
                        isActive
                          ? 'bg-navy text-white border-navy'
                          : 'bg-surface border-borderc text-ink hover:bg-surface-secondary'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Primary buttons */}
            <div className="pt-2 border-t border-borderc space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleRandom}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-borderc bg-surface text-xs font-medium text-ink hover:bg-surface-secondary disabled:opacity-50"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Random State
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-borderc bg-surface text-xs font-medium text-ink hover:bg-surface-secondary"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset |0⟩
                </button>
              </div>
              <button
                type="button"
                onClick={() => fetchState(theta, phi, true)}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loading ? 'Preparing State…' : 'Prepare State'}
              </button>
              {preparedNotice && (
                <p className="text-[11px] text-status-success font-medium text-center">
                  State prepared and synced with Teleportation Lab and Fidelity Analyzer.
                </p>
              )}
              <button
                type="button"
                onClick={onProceedToTeleport}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-qblue/30 bg-qblue-soft text-qblue hover:bg-blue-100/70 text-xs font-medium transition-colors"
              >
                Send to Teleportation Lab
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </Card>

        {/* Bloch sphere panel */}
        <Card
          className="lg:col-span-7"
          title="Bloch Sphere Visualization"
          subtitle="Drag anywhere on the sphere to inspect the state vector in 3D"
          action={
            preparedState && (
              <StatusBadge variant="info">{preparedState.label}</StatusBadge>
            )
          }
        >
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-full md:w-[58%]">
              <BlochSphere
                vector={preparedState?.bloch || { x: 0, y: 0, z: 1, radius: 1 }}
                label={preparedState?.label || '|ψ⟩'}
                size={310}
              />
            </div>
            <div className="w-full md:w-[42%] space-y-4">
              <div className="p-3.5 rounded-lg bg-surface-secondary border border-borderc">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Statevector (Dirac Notation)
                </p>
                <p className="font-mono text-xs text-navy break-words leading-relaxed">
                  {preparedState?.dirac || 'Connect backend to compute statevector.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <div className="p-3 rounded-lg bg-surface border border-borderc">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy">Amplitude α (|0⟩)</span>
                    <span className="text-[11px] font-mono text-qblue">
                      |α|² = {fmtPercent(preparedState?.probabilities.p0)}
                    </span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-ink mt-1">
                    {preparedState?.alpha.formatted ?? '—'}
                  </p>
                  <p className="text-[10px] text-ink-muted font-mono mt-0.5">
                    mag {fmt(preparedState?.alpha.magnitude)} · phase {fmt(preparedState?.alpha.phase_rad, 3)} rad
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface border border-borderc">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy">Amplitude β (|1⟩)</span>
                    <span className="text-[11px] font-mono text-[#1E8A7B]">
                      |β|² = {fmtPercent(preparedState?.probabilities.p1)}
                    </span>
                  </div>
                  <p className="font-mono text-sm font-semibold text-ink mt-1">
                    {preparedState?.beta.formatted ?? '—'}
                  </p>
                  <p className="text-[10px] text-ink-muted font-mono mt-0.5">
                    mag {fmt(preparedState?.beta.magnitude)} · phase {fmt(preparedState?.beta.phase_rad, 3)} rad
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-md bg-surface-secondary border border-borderc text-xs">
                <span className="text-ink-muted">Normalization |α|² + |β|²</span>
                <span className="font-mono font-semibold text-navy">
                  {fmt(preparedState?.norm_squared, 8)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Bottom row: Probabilities chart + density matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card
          className="lg:col-span-6"
          title="Computational-Basis Measurement Probabilities"
          subtitle="Theoretical Z-basis measurement outcomes P(|0⟩) and P(|1⟩)"
        >
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={probData} margin={{ top: 10, right: 20, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="basis"
                  tick={{ fontSize: 12, fill: '#172B4D', fontWeight: 600 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, 'Probability']}
                  contentStyle={{
                    border: '1px solid #E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="probability" radius={[4, 4, 0, 0]} maxBarSize={72}>
                  {probData.map((entry) => (
                    <Cell key={entry.basis} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          className="lg:col-span-6"
          title="Pure-State Density Matrix ρ = |ψ⟩⟨ψ|"
          subtitle="Off-diagonal entries encode quantum coherence and relative phase φ"
        >
          {preparedState ? (
            <div className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-borderc rounded-md overflow-hidden">
                  <thead>
                    <tr className="bg-surface-secondary text-ink-muted">
                      <th className="py-2 px-3 border-b border-r border-borderc text-left font-medium">
                        ρ
                      </th>
                      <th className="py-2 px-3 border-b border-r border-borderc text-center font-mono">
                        ⟨0|
                      </th>
                      <th className="py-2 px-3 border-b border-borderc text-center font-mono">
                        ⟨1|
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {preparedState.density_matrix.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="py-3 px-3 border-r border-b last:border-b-0 border-borderc bg-surface-secondary text-ink-muted font-semibold">
                          |{rIdx}⟩
                        </td>
                        {row.map((cell, cIdx) => {
                          const sign = cell.imag >= 0 ? '+' : '-'
                          return (
                            <td
                              key={cIdx}
                              className="py-3 px-3 text-center border-r last:border-r-0 border-b border-borderc text-navy"
                            >
                              {cell.real.toFixed(4)}{' '}
                              {Math.abs(cell.imag) > 1e-6 && (
                                <span className="text-ink-muted">
                                  {sign} {Math.abs(cell.imag).toFixed(4)}i
                                </span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-ink-muted leading-relaxed">
                Notice that the diagonal elements match P(|0⟩) and P(|1⟩), while the off-diagonal
                coherence terms ρ₀₁ = αβ* and ρ₁₀ = α*β preserve the phase information φ required
                for quantum fidelity verification.
              </p>
            </div>
          ) : (
            <p className="text-xs text-ink-muted py-6 text-center">
              Waiting for backend state computation…
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
