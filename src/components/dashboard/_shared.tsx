import type { CSSProperties, ReactNode } from 'react'
import { format, parseISO } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** Zone accent hex trio — the only accents allowed in the dashboard. */
export const ZONE_HEX = {
  green: '#34d399', // emerald-400
  amber: '#fbbf24', // amber-400
  red: '#fb7185', // rose-400
} as const

/** Shared dark recharts tooltip chrome (zinc-900 bg, zinc-800 border, tabular values). */
export const TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: '#18181b', // zinc-900
  border: '1px solid #27272a', // zinc-800
  borderRadius: 8,
  fontSize: 12,
  color: '#e4e4e7', // zinc-200
  fontVariantNumeric: 'tabular-nums',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
}

export const TOOLTIP_LABEL_STYLE: CSSProperties = { color: '#a1a1aa', marginBottom: 2 }

export const AXIS_TICK = { fill: '#71717a', fontSize: 11 } as const

/** Centered empty state used by every chart when there is nothing to plot. */
export function EmptyState({ height = 180 }: { height?: number }) {
  return (
    <div className="flex items-center justify-center text-sm text-zinc-500" style={{ height }}>
      No data yet
    </div>
  )
}

/**
 * Standard dashboard panel: subtle gradient surface (zinc-900/70 → zinc-900/40),
 * 1px zinc-800/80 border, rounded-xl, 12px zinc-400 title with optional right slot.
 */
export function Panel({
  title,
  right,
  children,
  className = '',
}: {
  title: ReactNode
  /** Optional content rendered at the right end of the title row. */
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card
      className={`rounded-xl border-zinc-800/80 bg-gradient-to-b from-zinc-900/70 to-zinc-900/40 ${className}`}
    >
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2 pt-4">
        <CardTitle className="text-xs font-medium text-zinc-400">{title}</CardTitle>
        {right ? <div className="shrink-0">{right}</div> : null}
      </CardHeader>
      <CardContent className="pb-4">{children}</CardContent>
    </Card>
  )
}

/** '2025-07-05' -> 'Jul 5' */
export function fmtDay(d: string): string {
  const parsed = parseISO(d)
  return Number.isNaN(parsed.getTime()) ? d : format(parsed, 'MMM d')
}

/** '2025-07-04T22:31:00' -> '22:31' */
export function fmtTime(iso: string): string {
  const parsed = parseISO(iso)
  return Number.isNaN(parsed.getTime()) ? iso : format(parsed, 'HH:mm')
}

/** 261 -> '4 h 21 min' */
export function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return `${h} h ${m} min`
}

export function median(values: number[]): number | null {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  if (!clean.length) return null
  const mid = Math.floor(clean.length / 2)
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2
}

/** Trailing rolling median over the last `window` entries, ignoring null/undefined. */
export function rollingMedian(
  values: Array<number | null | undefined>,
  window = 7,
): Array<number | null> {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1)
    const nums = slice.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    return median(nums)
  })
}

/** Trailing rolling mean over the last `window` entries, ignoring null/undefined. */
export function rollingMean(
  values: Array<number | null | undefined>,
  window = 7,
): Array<number | null> {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1)
    const nums = slice.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    if (!nums.length) return null
    return nums.reduce((a, b) => a + b, 0) / nums.length
  })
}
