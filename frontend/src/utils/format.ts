export function fmt(value: number | null | undefined, digits = 4): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toFixed(digits)
}

export function fmtPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(digits)}%`
}

export function fmtAngle(rad: number | null | undefined): string {
  if (rad === null || rad === undefined || Number.isNaN(rad)) return '—'
  const piRatio = rad / Math.PI
  const known: [number, string][] = [
    [0, '0'],
    [0.25, 'π/4'],
    [0.5, 'π/2'],
    [0.75, '3π/4'],
    [1, 'π'],
    [1.25, '5π/4'],
    [1.5, '3π/2'],
    [1.75, '7π/4'],
    [2, '2π'],
  ]
  for (const [ratio, label] of known) {
    if (Math.abs(piRatio - ratio) < 0.015) {
      return `${rad.toFixed(3)} rad (${label})`
    }
  }
  return `${rad.toFixed(3)} rad (${piRatio.toFixed(2)}π)`
}

export function fmtDateTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function fmtShortDate(dateStr: string): string {
  try {
    const d = new Date(`${dateStr}T00:00:00`)
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return dateStr
  }
}

export function getStatusVariant(
  fidelity: number | null | undefined
): 'success' | 'warning' | 'error' | 'neutral' {
  if (fidelity === null || fidelity === undefined) return 'neutral'
  if (fidelity >= 0.95) return 'success'
  if (fidelity >= 2 / 3) return 'warning'
  return 'error'
}
