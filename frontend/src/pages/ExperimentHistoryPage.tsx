import React, { useCallback, useEffect, useState } from 'react'
import {
  Download,
  Eye,
  History,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Card, EmptyState, ErrorBanner, StatusBadge } from '../components/UI'
import { api } from '../services/api'
import type { ExperimentRecord } from '../types/quantum'
import { fmt, fmtDateTime, fmtPercent, getStatusVariant } from '../utils/format'

export const ExperimentHistoryPage: React.FC = () => {
  const [experiments, setExperiments] = useState<ExperimentRecord[]>([])
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all')
  const [selected, setSelected] = useState<ExperimentRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchExperiments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.listExperiments({
        search: search.trim() || undefined,
        experiment_type: typeFilter,
        mode: modeFilter,
      })
      setExperiments(res.experiments)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load experiment history.')
    } finally {
      setLoading(false)
    }
  }, [search, typeFilter, modeFilter])

  useEffect(() => {
    const timer = setTimeout(fetchExperiments, 120)
    return () => clearTimeout(timer)
  }, [fetchExperiments])

  const handleDelete = async (id: number) => {
    try {
      await api.deleteExperiment(id)
      if (selected?.id === id) setSelected(null)
      fetchExperiments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete experiment.')
    }
  }

  const csvUrl = api.exportCsvUrl({
    search: search.trim() || undefined,
    experiment_type: typeFilter,
    mode: modeFilter,
  })

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={fetchExperiments} />}

      {/* Filter bar */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search experiment name, notes, or type…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-borderc rounded-md focus:outline-none focus:border-qblue"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
          >
            <option value="all">All Types</option>
            <option value="teleportation">Teleportation</option>
            <option value="fidelity">Fidelity</option>
            <option value="reliability">Reliability</option>
          </select>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-borderc rounded-md bg-surface"
          >
            <option value="all">All Modes</option>
            <option value="ideal">Ideal</option>
            <option value="noisy">Noisy</option>
          </select>
          <button
            type="button"
            onClick={fetchExperiments}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-borderc text-xs font-medium text-ink hover:bg-surface-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={csvUrl}
            download="quantumlink_experiments.csv"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-qblue hover:bg-qblue-hover text-white text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-borderc text-xs font-medium text-ink hover:bg-surface-secondary no-print"
            title="Print / Save as PDF via browser"
          >
            <Printer className="w-3.5 h-3.5" />
            PDF / Print
          </button>
        </div>
      </Card>

      {/* Experiments table */}
      <Card
        title="Stored Experiment Records"
        subtitle={`${experiments.length} record${experiments.length === 1 ? '' : 's'} matched in SQLite database`}
        padding="p-0"
      >
        {!loading && experiments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<History className="w-5 h-5" />}
              title="No matching experiments found"
              description="Run a simulation with 'Save to History' enabled, or adjust your search and filter criteria."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-surface-secondary border-b border-borderc text-ink-muted text-left">
                  <th className="py-2.5 px-4 font-semibold">ID</th>
                  <th className="py-2.5 px-4 font-semibold">Experiment</th>
                  <th className="py-2.5 px-4 font-semibold">Type</th>
                  <th className="py-2.5 px-4 font-semibold">Mode</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Shots</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Fidelity</th>
                  <th className="py-2.5 px-4 font-semibold">Noise (1q/2q/RO)</th>
                  <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-4 font-semibold text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderc">
                {experiments.map((exp) => (
                  <tr key={exp.id} className="hover:bg-surface-secondary/50">
                    <td className="py-2.5 px-4 font-mono text-ink-muted">#{exp.id}</td>
                    <td className="py-2.5 px-4 font-medium text-navy max-w-[240px] truncate">
                      {exp.name}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-ink">{exp.experiment_type}</td>
                    <td className="py-2.5 px-4">
                      <StatusBadge variant={exp.mode === 'ideal' ? 'info' : 'warning'}>
                        {exp.mode}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono">{exp.shots}</td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusBadge variant={getStatusVariant(exp.fidelity)}>
                        {fmt(exp.fidelity, 4)}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-ink-muted">
                      {exp.mode === 'ideal'
                        ? '0% / 0% / 0%'
                        : `${fmtPercent(exp.depolarizing_1q, 1)} / ${fmtPercent(exp.depolarizing_2q, 1)} / ${fmtPercent(exp.readout_error, 1)}`}
                    </td>
                    <td className="py-2.5 px-4 text-ink-muted whitespace-nowrap">
                      {fmtDateTime(exp.created_at)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelected(exp)}
                          className="p-1.5 rounded hover:bg-qblue-soft text-qblue"
                          title="Inspect details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(exp.id)}
                          className="p-1.5 rounded hover:bg-red-50 text-status-error"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Experiment Detail Panel */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/30 p-4">
          <div className="bg-surface border border-borderc rounded-lg shadow-lg max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-borderc flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono text-ink-muted">Experiment #{selected.id}</p>
                <h3 className="text-base font-semibold text-navy">{selected.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded hover:bg-surface-secondary text-ink-muted"
                aria-label="Close detail modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded bg-surface-secondary border border-borderc">
                  <div className="text-[10px] uppercase text-ink-muted">Fidelity</div>
                  <div className="font-mono font-semibold text-navy mt-0.5">
                    {fmt(selected.fidelity, 6)}
                  </div>
                </div>
                <div className="p-3 rounded bg-surface-secondary border border-borderc">
                  <div className="text-[10px] uppercase text-ink-muted">Mode</div>
                  <div className="capitalize font-semibold text-navy mt-0.5">{selected.mode}</div>
                </div>
                <div className="p-3 rounded bg-surface-secondary border border-borderc">
                  <div className="text-[10px] uppercase text-ink-muted">Shots</div>
                  <div className="font-mono font-semibold text-navy mt-0.5">{selected.shots}</div>
                </div>
                <div className="p-3 rounded bg-surface-secondary border border-borderc">
                  <div className="text-[10px] uppercase text-ink-muted">Trials</div>
                  <div className="font-mono font-semibold text-navy mt-0.5">
                    {selected.num_trials}
                  </div>
                </div>
              </div>

              <div>
                <p className="font-semibold text-navy mb-1">Parameters (JSON)</p>
                <pre className="p-3 rounded bg-surface-secondary border border-borderc font-mono text-[11px] overflow-x-auto text-ink">
                  {JSON.stringify(selected.parameters, null, 2)}
                </pre>
              </div>
              <div>
                <p className="font-semibold text-navy mb-1">Results (JSON)</p>
                <pre className="p-3 rounded bg-surface-secondary border border-borderc font-mono text-[11px] overflow-x-auto text-ink">
                  {JSON.stringify(selected.results, null, 2)}
                </pre>
              </div>
              {selected.notes && (
                <div>
                  <p className="font-semibold text-navy mb-1">Notes</p>
                  <p className="text-ink-muted">{selected.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
