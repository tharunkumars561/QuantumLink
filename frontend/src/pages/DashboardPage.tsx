import React, { useEffect, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Atom,
  CheckCircle2,
  FlaskConical,
  GitBranch,
  History,
  Plus,
  RefreshCw,
  ShieldCheck,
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
import { Card, EmptyState, ErrorBanner, StatCard, StatusBadge } from '../components/UI'
import type { PageId } from '../components/Layout'
import { api } from '../services/api'
import type { DashboardSummary } from '../types/quantum'
import { fmt, fmtDateTime, fmtShortDate, getStatusVariant } from '../utils/format'

interface DashboardPageProps {
  onNavigate: (page: PageId) => void
  backendConnected: boolean
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  backendConnected,
}) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadSummary = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getDashboardSummary()
      setSummary(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSummary()
  }, [backendConnected])

  const activityData = (summary?.activity_series || []).map((p) => ({
    ...p,
    label: fmtShortDate(p.date),
  }))

  const quickModules: {
    id: PageId
    title: string
    description: string
    icon: React.ComponentType<{ className?: string }>
    color: string
  }[] = [
    {
      id: 'state-generator',
      title: 'Quantum State Generator',
      description: 'Tune θ and φ angles, visualize on the Bloch sphere, and inspect complex amplitudes.',
      icon: Atom,
      color: 'text-qblue bg-qblue-soft',
    },
    {
      id: 'teleportation',
      title: 'Teleportation Lab',
      description: 'Execute the 3-qubit dynamic circuit with Bell measurements and Qiskit if_test().',
      icon: GitBranch,
      color: 'text-[#1E8A7B] bg-qteal-soft',
    },
    {
      id: 'fidelity',
      title: 'Fidelity Analyzer',
      description: 'Compare Alice’s input state and Bob’s received density matrix with phase verification.',
      icon: ShieldCheck,
      color: 'text-navy bg-surface-secondary',
    },
    {
      id: 'reliability',
      title: 'Reliability Analyzer',
      description: 'Benchmark depolarizing and readout noise against the 2/3 classical average fidelity limit.',
      icon: Activity,
      color: 'text-status-warning bg-amber-50',
    },
    {
      id: 'history',
      title: 'Experiment History',
      description: 'Search, filter, inspect, and export stored SQLite experiments as CSV.',
      icon: History,
      color: 'text-ink-muted bg-surface-secondary',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Intro hero strip */}
      <div className="bg-surface border border-borderc rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(23,43,77,0.04)]">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-qblue mb-1.5">
            <span>Qiskit 2.x Dynamic Circuits</span>
            <span>·</span>
            <span>Local Aer Simulation</span>
          </div>
          <h2 className="text-xl font-semibold text-navy tracking-tight">
            Interactive Quantum Teleportation & Communication Reliability Platform
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">
            Prepare arbitrary single-qubit states, execute mid-circuit Bell measurements with real
            conditional <code className="font-mono text-xs bg-surface-secondary px-1 py-0.5 rounded text-navy">if_test()</code> feed-forward,
            verify state fidelity, and evaluate noise robustness against the classical 2/3 benchmark.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadSummary}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-borderc bg-surface text-xs font-medium text-ink hover:bg-surface-secondary transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('teleportation')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Experiment
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadSummary} />}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Experiments"
          value={loading ? '…' : summary?.total_experiments ?? 0}
          subtext={
            summary && summary.total_experiments > 0
              ? `${summary.ideal_experiments} ideal · ${summary.noisy_experiments} noisy`
              : 'No experiments saved yet'
          }
          icon={<FlaskConical className="w-4 h-4" />}
          accent="navy"
        />
        <StatCard
          label="Average Fidelity"
          value={
            loading
              ? '…'
              : summary?.average_fidelity !== null && summary?.average_fidelity !== undefined
                ? fmt(summary.average_fidelity, 4)
                : '—'
          }
          subtext="Mean ⟨ψ|ρ_B|ψ⟩ across saved runs"
          icon={<ShieldCheck className="w-4 h-4" />}
          accent="blue"
        />
        <StatCard
          label="Successful Teleportations"
          value={loading ? '…' : summary?.successful_teleportations ?? 0}
          subtext="Verified runs meeting fidelity threshold"
          icon={<CheckCircle2 className="w-4 h-4" />}
          accent="green"
        />
        <StatCard
          label="Classical Benchmark"
          value="0.6667"
          subtext="2/3 optimal measure-and-prepare limit"
          icon={<Activity className="w-4 h-4" />}
          accent="teal"
        />
      </div>

      {/* Main grid: Activity chart + Recent experiments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card
          className="lg:col-span-7"
          title="Experiment Activity"
          subtitle="Saved simulations grouped by date from SQLite storage"
        >
          {activityData.length === 0 ? (
            <EmptyState
              icon={<Activity className="w-5 h-5" />}
              title="No recorded activity yet"
              description="Run a simulation in Teleportation Lab or Reliability Analyzer with Save to History enabled to populate this chart."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('teleportation')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-qblue text-white text-xs font-medium hover:bg-qblue-hover"
                >
                  Open Teleportation Lab
                </button>
              }
            />
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name: string) =>
                      name === 'count' ? [String(val), 'Experiments'] : [String(val), name]
                    }
                  />
                  <Bar dataKey="count" fill="#3978C6" radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          className="lg:col-span-5"
          title="Recent Experiments"
          subtitle="Latest results persisted locally"
          action={
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-qblue hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          }
          padding="p-0"
        >
          {!summary || summary.recent_experiments.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<History className="w-5 h-5" />}
                title="Empty experiment log"
                description="Your SQLite database is initialized and ready. No placeholder or fabricated results are displayed."
              />
            </div>
          ) : (
            <div className="divide-y divide-borderc">
              {summary.recent_experiments.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="w-full px-5 py-3.5 text-left hover:bg-surface-secondary/70 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-navy truncate">{exp.name}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5 flex items-center gap-1.5">
                      <span className="capitalize">{exp.experiment_type}</span>
                      <span>·</span>
                      <span className="capitalize">{exp.mode}</span>
                      <span>·</span>
                      <span>{fmtDateTime(exp.created_at)}</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge variant={getStatusVariant(exp.fidelity)}>
                      F={fmt(exp.fidelity, 3)}
                    </StatusBadge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick navigation cards */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
          Platform Modules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="group text-left bg-surface border border-borderc rounded-lg p-4 hover:border-qblue/50 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`w-8 h-8 rounded-md flex items-center justify-center mb-3 ${mod.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-semibold text-navy group-hover:text-qblue transition-colors">
                    {mod.title}
                  </h4>
                  <p className="text-[11px] text-ink-muted mt-1 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-qblue">
                  Open <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
