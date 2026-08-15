import { useId, useMemo, useState, type ReactNode } from 'react'

/**
 * All charts here are hand-built SVG. That keeps the bundle small and lets the
 * visuals sit exactly on the app's design tokens in both themes.
 */

/* ── Calorie ring ──────────────────────────────────────────────────────── */
export function Ring({
  value,
  max,
  size = 168,
  thickness = 13,
  color = 'var(--brand)',
  track = 'var(--surface-2)',
  over = 'var(--bad)',
  children,
}: {
  value: number
  max: number
  size?: number
  thickness?: number
  color?: string
  track?: string
  over?: string
  children?: ReactNode
}) {
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const ratio = max > 0 ? value / max : 0
  const clamped = Math.max(0, Math.min(ratio, 1))
  const isOver = ratio > 1

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(value)} of ${Math.round(max)}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={thickness} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isOver ? over : color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(.22,1,.36,1), stroke 0.3s' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
        }}
      >
        {children}
      </div>
    </div>
  )
}

/* ── Macro donut ───────────────────────────────────────────────────────── */
export interface Slice { label: string; value: number; color: string }

export function Donut({
  slices,
  size = 130,
  thickness = 16,
  center,
}: {
  slices: Slice[]
  size?: number
  thickness?: number
  center?: ReactNode
}) {
  const total = slices.reduce((s, x) => s + x.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let offset = 0

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} role="img" aria-label="Macronutrient split">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={thickness} />
        {total > 0 &&
          slices.map((s) => {
            const frac = s.value / total
            const dash = c * frac
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeDasharray={`${Math.max(dash - 1.5, 0)} ${c - Math.max(dash - 1.5, 0)}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{ transition: 'stroke-dasharray 0.5s ease, stroke-dashoffset 0.5s ease' }}
              />
            )
            offset += dash
            return el
          })}
      </svg>
      {center && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {center}
        </div>
      )}
    </div>
  )
}

/* ── Bar chart ─────────────────────────────────────────────────────────── */
export interface BarDatum { label: string; value: number; highlight?: boolean }

export function BarChart({
  data,
  height = 150,
  goal,
  color = 'var(--brand)',
  overColor = 'var(--bad)',
  format = (v: number) => String(Math.round(v)),
  unit = '',
}: {
  data: BarDatum[]
  height?: number
  goal?: number
  color?: string
  overColor?: string
  format?: (v: number) => string
  unit?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...data.map((d) => d.value), goal ?? 0, 1) * 1.12
  const gap = 6
  const w = 100 / data.length

  return (
    <div>
      <div style={{ position: 'relative', height, display: 'flex', alignItems: 'flex-end', gap: `${gap}px` }}>
        {goal != null && goal > 0 && (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${(goal / max) * 100}%`,
              borderTop: '1.5px dashed var(--border-strong)',
              pointerEvents: 'none',
            }}
          >
            <span
              className="tiny faint"
              style={{ position: 'absolute', right: 0, top: -15, background: 'var(--surface)', paddingLeft: 4 }}
            >
              goal {format(goal)}
            </span>
          </div>
        )}
        {data.map((d, i) => (
          <button
            key={`${d.label}-${i}`}
            type="button"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            title={`${d.label}: ${format(d.value)}${unit}`}
            aria-label={`${d.label}: ${format(d.value)}${unit}`}
            style={{
              flex: 1,
              height: '100%',
              display: 'flex',
              alignItems: 'flex-end',
              minWidth: 0,
              position: 'relative',
            }}
          >
            <div
              style={{
                width: '100%',
                height: `${Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0)}%`,
                borderRadius: '5px 5px 3px 3px',
                background: goal != null && d.value > goal ? overColor : color,
                opacity: hover == null || hover === i ? 1 : 0.45,
                transition: 'height 0.45s cubic-bezier(.22,1,.36,1), opacity 0.15s',
              }}
            />
            {hover === i && d.value > 0 && (
              <span
                className="tiny"
                style={{
                  position: 'absolute',
                  bottom: `calc(${(d.value / max) * 100}% + 5px)`,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'var(--text)',
                  color: 'var(--bg-elevated)',
                  padding: '2px 7px',
                  borderRadius: 6,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              >
                {format(d.value)}{unit}
              </span>
            )}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: `${gap}px`, marginTop: 7 }}>
        {data.map((d, i) => (
          <div
            key={`l-${d.label}-${i}`}
            className="tiny center truncate"
            style={{
              flex: 1,
              width: `${w}%`,
              color: d.highlight ? 'var(--text)' : 'var(--text-faint)',
              fontWeight: d.highlight ? 700 : 500,
            }}
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Line chart ────────────────────────────────────────────────────────── */
export interface LinePoint { label: string; value: number | null }

export function LineChart({
  data,
  height = 190,
  color = 'var(--brand)',
  goal,
  goalLabel = 'goal',
  format = (v: number) => v.toFixed(1),
  trend,
}: {
  data: LinePoint[]
  height?: number
  color?: string
  goal?: number
  goalLabel?: string
  format?: (v: number) => string
  /** Optional secondary series drawn as a soft dashed line (moving average). */
  trend?: Array<number | null>
}) {
  const gid = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)

  const points = useMemo(
    () => data.map((d, i) => ({ ...d, i })).filter((d): d is { label: string; value: number; i: number } => d.value != null),
    [data],
  )

  const W = 320
  const H = height
  const padTop = 14
  const padBottom = 22
  const padX = 8

  const values = [...points.map((p) => p.value), ...(goal != null ? [goal] : []), ...(trend?.filter((v): v is number => v != null) ?? [])]
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1 }
  if (min === max) { min -= 1; max += 1 }
  const span = max - min
  min -= span * 0.12
  max += span * 0.12

  const x = (i: number) => padX + (i / Math.max(data.length - 1, 1)) * (W - padX * 2)
  const y = (v: number) => padTop + (1 - (v - min) / (max - min)) * (H - padTop - padBottom)

  const path = points.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const area =
    points.length > 1
      ? `${path} L${x(points.at(-1)!.i).toFixed(1)},${H - padBottom} L${x(points[0].i).toFixed(1)},${H - padBottom} Z`
      : ''

  const trendPts = (trend ?? [])
    .map((v, i) => ({ v, i }))
    .filter((p): p is { v: number; i: number } => p.v != null)
  const trendPath = trendPts.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')

  if (!points.length) {
    return (
      <div className="empty" style={{ height }}>
        Not enough data yet — log a few entries to see the trend.
      </div>
    )
  }

  const active = hover != null ? points.find((p) => p.i === hover) : null

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        preserveAspectRatio="none"
        role="img"
        aria-label="Trend chart"
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((f) => (
          <line
            key={f}
            x1={padX}
            x2={W - padX}
            y1={padTop + f * (H - padTop - padBottom)}
            y2={padTop + f * (H - padTop - padBottom)}
            stroke="var(--border)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {goal != null && (
          <line
            x1={padX}
            x2={W - padX}
            y1={y(goal)}
            y2={y(goal)}
            stroke="var(--brand)"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            opacity="0.75"
            vectorEffect="non-scaling-stroke"
          />
        )}

        {area && <path d={area} fill={`url(#g-${gid})`} />}
        {trendPath && (
          <path
            d={trendPath}
            fill="none"
            stroke="var(--text-faint)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {points.map((p) => (
          <circle
            key={p.i}
            cx={x(p.i)}
            cy={y(p.value)}
            r={hover === p.i ? 4.5 : 2.6}
            fill={color}
            stroke="var(--surface)"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {data.map((_, i) => (
          <rect
            key={`hit-${i}`}
            x={x(i) - (W / Math.max(data.length, 1)) / 2}
            y={0}
            width={W / Math.max(data.length, 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>

      <div className="row row--between tiny faint" style={{ marginTop: -4 }}>
        <span>{data[0]?.label}</span>
        {goal != null && (
          <span style={{ color: 'var(--brand)' }}>
            {goalLabel} {format(goal)}
          </span>
        )}
        <span>{data.at(-1)?.label}</span>
      </div>

      {active && (
        <div
          className="tiny"
          style={{
            position: 'absolute',
            top: 0,
            left: `${(x(active.i) / W) * 100}%`,
            transform: 'translateX(-50%)',
            background: 'var(--text)',
            color: 'var(--bg-elevated)',
            padding: '3px 8px',
            borderRadius: 6,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {active.label} · {format(active.value)}
        </div>
      )}
    </div>
  )
}

/* ── Sparkline ─────────────────────────────────────────────────────────── */
export function Sparkline({
  values,
  color = 'var(--brand)',
  width = 90,
  height = 28,
}: {
  values: Array<number | null>
  color?: string
  width?: number
  height?: number
}) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v != null)
  if (pts.length < 2) return <div style={{ width, height }} />
  const vals = pts.map((p) => p.v)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = max - min || 1
  const x = (i: number) => (i / Math.max(values.length - 1, 1)) * width
  const y = (v: number) => height - 2 - ((v - min) / span) * (height - 4)
  const d = pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  return (
    <svg width={width} height={height} aria-hidden="true" style={{ flex: 'none' }}>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ── Stacked macro bar (per-day macro composition) ─────────────────────── */
export function StackedBar({
  segments,
  height = 8,
}: {
  segments: Array<{ value: number; color: string; label: string }>
  height?: number
}) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  return (
    <div className="macro-bar" style={{ height }}>
      {total > 0 &&
        segments.map((s) => (
          <span
            key={s.label}
            title={`${s.label}: ${Math.round((s.value / total) * 100)}%`}
            style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
          />
        ))}
    </div>
  )
}

/* ── Heat strip (habit calendar) ───────────────────────────────────────── */
export function HeatStrip({
  cells,
  columns = 7,
}: {
  cells: Array<{ key: string; intensity: number; title: string }>
  columns?: number
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 4 }}>
      {cells.map((c) => (
        <div
          key={c.key}
          title={c.title}
          style={{
            aspectRatio: '1',
            borderRadius: 4,
            background:
              c.intensity <= 0
                ? 'var(--surface-2)'
                : `color-mix(in srgb, var(--brand) ${Math.round(c.intensity * 100)}%, var(--surface-2))`,
          }}
        />
      ))}
    </div>
  )
}
