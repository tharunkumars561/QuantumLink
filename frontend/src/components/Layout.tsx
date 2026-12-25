import React, { useState } from 'react'
import {
  Activity,
  Atom,
  BookOpen,
  ChevronRight,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react'

export type PageId =
  | 'dashboard'
  | 'state-generator'
  | 'teleportation'
  | 'fidelity'
  | 'reliability'
  | 'history'
  | 'about'

interface NavItem {
  id: PageId
  label: string
  shortLabel: string
  icon: React.ComponentType<{ className?: string }>
  description: string
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    icon: LayoutDashboard,
    description: 'Overview of experiments, fidelity metrics, and activity',
  },
  {
    id: 'state-generator',
    label: 'Quantum State Generator',
    shortLabel: 'State Generator',
    icon: Atom,
    description: 'Prepare arbitrary single-qubit states and inspect the Bloch sphere',
  },
  {
    id: 'teleportation',
    label: 'Teleportation Lab',
    shortLabel: 'Teleportation Lab',
    icon: GitBranch,
    description: '3-qubit dynamic circuit with mid-circuit measurements and if_test()',
  },
  {
    id: 'fidelity',
    label: 'Fidelity Analyzer',
    shortLabel: 'Fidelity Analyzer',
    icon: ShieldCheck,
    description: 'Verify received states with pure-state and density-matrix fidelity',
  },
  {
    id: 'reliability',
    label: 'Reliability Analyzer',
    shortLabel: 'Reliability Analyzer',
    icon: Activity,
    description: 'Noise modeling, sweeps, and comparison to the 2/3 classical limit',
  },
  {
    id: 'history',
    label: 'Experiment History',
    shortLabel: 'Experiment History',
    icon: History,
    description: 'Search, inspect, and export saved SQLite experiment records',
  },
  {
    id: 'about',
    label: 'About Project',
    shortLabel: 'About Project',
    icon: BookOpen,
    description: 'Scientific concepts, architecture, objectives, and limitations',
  },
]

interface LayoutProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  backendStatus: { connected: boolean; qiskitVersion?: string; aerVersion?: string }
  children: React.ReactNode
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  backendStatus,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const current = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0]

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div className="h-16 px-5 border-b border-borderc flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard')
            setMobileOpen(false)
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-8 h-8 rounded-md bg-navy flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="white" strokeWidth="2">
              <circle cx="12" cy="12" r="9" strokeOpacity="0.4" />
              <ellipse cx="12" cy="12" rx="9" ry="4" stroke="#35B8A5" />
              <circle cx="12" cy="12" r="2" fill="#FFFFFF" stroke="none" />
              <line x1="12" y1="12" x2="17" y2="6.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-bold text-navy leading-tight tracking-tight">
              QuantumLink
            </div>
            <div className="text-[10px] text-ink-muted leading-tight">
              Dynamic Circuit Lab
            </div>
          </div>
        </button>
        <button
          type="button"
          className="lg:hidden p-1 text-ink-muted hover:text-navy"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.id === activePage
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id)
                setMobileOpen(false)
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-qblue-soft text-qblue border border-blue-200/70'
                  : 'text-ink hover:bg-white hover:text-navy border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-qblue' : 'text-ink-muted'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Engine status footer */}
      <div className="p-4 border-t border-borderc bg-white/60 shrink-0">
        <div className="flex items-center gap-2 text-xs font-medium text-navy">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              backendStatus.connected ? 'bg-status-success' : 'bg-status-error'
            }`}
          />
          <span>{backendStatus.connected ? 'Qiskit Backend Online' : 'Backend Disconnected'}</span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted font-mono">
          {backendStatus.connected
            ? `Qiskit ${backendStatus.qiskitVersion || '2.x'} · Aer ${backendStatus.aerVersion || ''}`
            : 'Start FastAPI on :8000'}
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-surface-sidebar border-r border-borderc z-20 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-navy/25"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-surface-sidebar border-r border-borderc h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-10 h-16 bg-surface border-b border-borderc px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-borderc text-ink-muted hover:text-navy hover:bg-surface-secondary"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                <span>QuantumLink</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-ink font-medium truncate">{current.shortLabel}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-navy tracking-tight truncate">
                {current.label}
              </h1>
            </div>
          </div>

          <div className="hidden md:block text-right max-w-xs">
            <p className="text-[11px] text-ink-muted truncate">{current.description}</p>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 bg-surface-secondary/60 px-4 sm:px-6 lg:px-8 py-6 min-w-0">
          <div className="max-w-[1320px] mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
