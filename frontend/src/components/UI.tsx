import React from 'react'
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'

interface CardProps {
  title?: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  padding?: string
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  action,
  children,
  className = '',
  padding = 'p-5',
}) => (
  <div className={`bg-surface border border-borderc rounded-lg shadow-[0_1px_2px_rgba(23,43,77,0.04)] ${className}`}>
    {(title || action) && (
      <div className="px-5 py-3.5 border-b border-borderc flex flex-wrap items-center justify-between gap-2">
        <div>
          {title && <h3 className="text-sm font-semibold text-navy">{title}</h3>}
          {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
    )}
    <div className={padding}>{children}</div>
  </div>
)

interface StatCardProps {
  label: string
  value: string | number
  subtext?: string
  icon: React.ReactNode
  accent?: 'blue' | 'teal' | 'navy' | 'green'
}

const ACCENT_MAP = {
  blue: 'bg-qblue-soft text-qblue',
  teal: 'bg-qteal-soft text-[#1E8A7B]',
  navy: 'bg-surface-secondary text-navy',
  green: 'bg-green-50 text-status-success',
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon,
  accent = 'blue',
}) => (
  <div className="bg-surface border border-borderc rounded-lg p-5 shadow-[0_1px_2px_rgba(23,43,77,0.04)]">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-muted uppercase tracking-wide">{label}</p>
        <p className="mt-2 text-2xl font-semibold text-navy tracking-tight tabular-nums">{value}</p>
        {subtext && <p className="mt-1 text-xs text-ink-muted">{subtext}</p>}
      </div>
      <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>
        {icon}
      </div>
    </div>
  </div>
)

interface StatusBadgeProps {
  variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'
  children: React.ReactNode
}

const BADGE_MAP = {
  success: 'bg-green-50 text-status-success border-green-200',
  warning: 'bg-amber-50 text-status-warning border-amber-200',
  error: 'bg-red-50 text-status-error border-red-200',
  info: 'bg-qblue-soft text-qblue border-blue-200',
  neutral: 'bg-surface-secondary text-ink-muted border-borderc',
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ variant, children }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${BADGE_MAP[variant]}`}
  >
    {children}
  </span>
)

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="flex items-start gap-3 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-status-error">
    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
    <div className="flex-1 min-w-0">
      <p className="font-medium">Operation Error</p>
      <p className="text-xs text-red-700 mt-0.5">{message}</p>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="text-xs font-medium px-2.5 py-1 rounded bg-white border border-red-200 hover:bg-red-50 transition-colors"
      >
        Retry
      </button>
    )}
  </div>
)

export const InfoBanner: React.FC<{ title?: string; children: React.ReactNode; tone?: 'blue' | 'teal' | 'amber' | 'green' }> = ({
  title,
  children,
  tone = 'blue',
}) => {
  const styles = {
    blue: 'bg-qblue-soft border-blue-200 text-navy',
    teal: 'bg-qteal-soft border-[#BFEAE3] text-[#144B44]',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    green: 'bg-green-50 border-green-200 text-green-900',
  }
  const Icon = tone === 'green' ? CheckCircle2 : Info
  return (
    <div className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-xs leading-relaxed ${styles[tone]}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5 opacity-80" />
      <div className="flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  )
}

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Running quantum simulation…' }) => (
  <div className="flex items-center justify-center gap-2.5 py-8 text-sm text-ink-muted">
    <Loader2 className="w-4 h-4 animate-spin text-qblue" />
    <span>{label}</span>
  </div>
)

export const EmptyState: React.FC<{
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-4">
    <div className="w-11 h-11 rounded-full bg-surface-secondary border border-borderc flex items-center justify-center text-ink-muted mb-3">
      {icon}
    </div>
    <h4 className="text-sm font-semibold text-navy">{title}</h4>
    <p className="text-xs text-ink-muted mt-1 max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
)
