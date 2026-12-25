import React, { useMemo, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { BlochCoords } from '../types/quantum'

interface BlochSphereProps {
  vector: BlochCoords
  label?: string
  comparisonVector?: BlochCoords | null
  comparisonLabel?: string
  size?: number
  showControls?: boolean
}

const DEFAULT_AZ = -0.62 // ~-35 deg around Z so X points front-left, Y front-right
const DEFAULT_EL = 0.36 // ~20 deg elevation

export const BlochSphere: React.FC<BlochSphereProps> = ({
  vector,
  label = '|ψ⟩',
  comparisonVector = null,
  comparisonLabel = 'Bob |ψ′⟩',
  size = 300,
  showControls = true,
}) => {
  const [az, setAz] = useState(DEFAULT_AZ)
  const [el, setEl] = useState(DEFAULT_EL)
  const dragRef = useRef<{ x: number; y: number; az: number; el: number } | null>(null)

  const R = size * 0.34
  const cx = size / 2
  const cy = size / 2

  const project = useMemo(() => {
    const cosAz = Math.cos(az)
    const sinAz = Math.sin(az)
    const cosEl = Math.cos(el)
    const sinEl = Math.sin(el)

    // Standard quantum physics convention: Z up, X toward viewer-left, Y toward viewer-right
    return (x: number, y: number, z: number) => {
      const xr = x * sinAz + y * cosAz
      const yr = x * cosAz - y * sinAz
      const sx = cx + xr * R
      const sy = cy - (z * cosEl - yr * sinEl) * R
      const depth = z * sinEl + yr * cosEl
      return { x: sx, y: sy, depth }
    }
  }, [az, el, cx, cy, R])

  const buildCirclePath = (
    fn: (t: number) => [number, number, number],
    frontOnly: boolean,
    segments = 96
  ) => {
    const parts: string[] = []
    let penDown = false
    for (let i = 0; i <= segments; i++) {
      const t = (i / segments) * Math.PI * 2
      const [x, y, z] = fn(t)
      const p = project(x, y, z)
      const visible = frontOnly ? p.depth >= -0.02 : p.depth < 0.02
      if (visible) {
        parts.push(`${penDown ? 'L' : 'M'}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
        penDown = true
      } else {
        penDown = false
      }
    }
    return parts.join(' ')
  }

  const origin = project(0, 0, 0)
  const xPos = project(1.16, 0, 0)
  const xNeg = project(-1.08, 0, 0)
  const yPos = project(0, 1.18, 0)
  const yNeg = project(0, -1.08, 0)
  const zPos = project(0, 0, 1.17)
  const zNeg = project(0, 0, -1.17)

  const tip = project(vector.x, vector.y, vector.z)
  const projXY = project(vector.x, vector.y, 0)
  const compTip = comparisonVector
    ? project(comparisonVector.x, comparisonVector.y, comparisonVector.z)
    : null

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = { x: e.clientX, y: e.clientY, az, el }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    setAz(dragRef.current.az + dx * 0.01)
    setEl(Math.max(-1.25, Math.min(1.25, dragRef.current.el + dy * 0.01)))
  }

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const markerId = comparisonVector ? 'bloch-arrow-pair' : 'bloch-arrow-main'

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full flex justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full max-w-[340px] cursor-grab active:cursor-grabbing select-none touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          role="img"
          aria-label={`Bloch sphere showing vector (${vector.x.toFixed(2)}, ${vector.y.toFixed(2)}, ${vector.z.toFixed(2)})`}
        >
          <defs>
            <radialGradient id="sphereFill" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F5F7FA" />
              <stop offset="100%" stopColor="#E6EDF6" />
            </radialGradient>
            <marker
              id={`${markerId}-blue`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#3978C6" />
            </marker>
            <marker
              id={`${markerId}-teal`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#35B8A5" />
            </marker>
          </defs>

          {/* Outer sphere surface */}
          <circle
            cx={cx}
            cy={cy}
            r={R}
            fill="url(#sphereFill)"
            stroke="#CBD5E1"
            strokeWidth="1.25"
          />

          {/* Back dashed arcs */}
          <path
            d={buildCirclePath((t) => [Math.cos(t), Math.sin(t), 0], false)}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <path
            d={buildCirclePath((t) => [Math.cos(t), 0, Math.sin(t)], false)}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
          <path
            d={buildCirclePath((t) => [0, Math.cos(t), Math.sin(t)], false)}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />

          {/* Coordinate axes */}
          <line
            x1={xNeg.x}
            y1={xNeg.y}
            x2={xPos.x}
            y2={xPos.y}
            stroke="#94A3B8"
            strokeWidth="1"
          />
          <line
            x1={yNeg.x}
            y1={yNeg.y}
            x2={yPos.x}
            y2={yPos.y}
            stroke="#94A3B8"
            strokeWidth="1"
          />
          <line
            x1={zNeg.x}
            y1={zNeg.y}
            x2={zPos.x}
            y2={zPos.y}
            stroke="#94A3B8"
            strokeWidth="1"
          />

          {/* Front solid arcs */}
          <path
            d={buildCirclePath((t) => [Math.cos(t), Math.sin(t), 0], true)}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="1.1"
            strokeOpacity="0.65"
          />
          <path
            d={buildCirclePath((t) => [Math.cos(t), 0, Math.sin(t)], true)}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="0.9"
          />
          <path
            d={buildCirclePath((t) => [0, Math.cos(t), Math.sin(t)], true)}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="0.9"
          />

          {/* Projection helpers for primary vector */}
          <line
            x1={origin.x}
            y1={origin.y}
            x2={projXY.x}
            y2={projXY.y}
            stroke="#3978C6"
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity="0.55"
          />
          <line
            x1={projXY.x}
            y1={projXY.y}
            x2={tip.x}
            y2={tip.y}
            stroke="#3978C6"
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity="0.55"
          />

          {/* Primary state vector */}
          <line
            x1={origin.x}
            y1={origin.y}
            x2={tip.x}
            y2={tip.y}
            stroke="#3978C6"
            strokeWidth="2.6"
            strokeLinecap="round"
            markerEnd={`url(#${markerId}-blue)`}
          />
          <circle cx={tip.x} cy={tip.y} r="3.5" fill="#3978C6" stroke="#FFFFFF" strokeWidth="1" />

          {/* Optional comparison state vector */}
          {compTip && comparisonVector && (
            <>
              <line
                x1={origin.x}
                y1={origin.y}
                x2={compTip.x}
                y2={compTip.y}
                stroke="#35B8A5"
                strokeWidth="2.2"
                strokeDasharray="5 3"
                strokeLinecap="round"
                markerEnd={`url(#${markerId}-teal)`}
              />
              <circle
                cx={compTip.x}
                cy={compTip.y}
                r="3.2"
                fill="#35B8A5"
                stroke="#FFFFFF"
                strokeWidth="1"
              />
            </>
          )}

          {/* Origin dot */}
          <circle cx={origin.x} cy={origin.y} r="2.5" fill="#172B4D" />

          {/* Axis labels */}
          <text
            x={zPos.x}
            y={zPos.y - 6}
            textAnchor="middle"
            className="fill-navy text-[11px] font-semibold font-mono"
          >
            |0⟩ (+Z)
          </text>
          <text
            x={zNeg.x}
            y={zNeg.y + 13}
            textAnchor="middle"
            className="fill-navy text-[11px] font-semibold font-mono"
          >
            |1⟩ (-Z)
          </text>
          <text
            x={xPos.x}
            y={xPos.y + 4}
            textAnchor="middle"
            className="fill-ink-muted text-[10px] font-medium font-mono"
          >
            |+⟩ (X)
          </text>
          <text
            x={yPos.x}
            y={yPos.y + 4}
            textAnchor="middle"
            className="fill-ink-muted text-[10px] font-medium font-mono"
          >
            |+i⟩ (Y)
          </text>
        </svg>
      </div>

      {/* Legend & controls */}
      <div className="mt-2 w-full flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted px-1">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-qblue inline-block" />
            <span className="font-medium text-ink">{label}</span>
            <span className="font-mono text-[11px]">|r|={vector.radius.toFixed(3)}</span>
          </span>
          {comparisonVector && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-qteal inline-block" />
              <span className="font-medium text-ink">{comparisonLabel}</span>
              <span className="font-mono text-[11px]">|r|={comparisonVector.radius.toFixed(3)}</span>
            </span>
          )}
        </div>
        {showControls && (
          <button
            type="button"
            onClick={() => {
              setAz(DEFAULT_AZ)
              setEl(DEFAULT_EL)
            }}
            className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-navy transition-colors"
            title="Reset camera angle"
          >
            <RotateCcw className="w-3 h-3" />
            Reset view
          </button>
        )}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-2 w-full max-w-[320px] text-center">
        <div className="rounded bg-surface-secondary border border-borderc py-1 px-2">
          <div className="text-[10px] uppercase tracking-wider text-ink-muted">⟨X⟩</div>
          <div className="font-mono text-xs font-semibold text-navy">{vector.x.toFixed(3)}</div>
        </div>
        <div className="rounded bg-surface-secondary border border-borderc py-1 px-2">
          <div className="text-[10px] uppercase tracking-wider text-ink-muted">⟨Y⟩</div>
          <div className="font-mono text-xs font-semibold text-navy">{vector.y.toFixed(3)}</div>
        </div>
        <div className="rounded bg-surface-secondary border border-borderc py-1 px-2">
          <div className="text-[10px] uppercase tracking-wider text-ink-muted">⟨Z⟩</div>
          <div className="font-mono text-xs font-semibold text-navy">{vector.z.toFixed(3)}</div>
        </div>
      </div>
    </div>
  )
}
