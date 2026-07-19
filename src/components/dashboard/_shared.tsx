import type { CSSProperties, ReactNode } from 'react'
import { format, parseISO } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Zone system — Noir Clinical × Noordzeemist.
 * high = euca, medium = apricot, low = terracotta (muted, never harsh red).
 * `hex`  — raw chart stroke/fill color (recharts needs hex/rgba, not Tailwind classes)
 * `soft` — matching tint fill (zone reference areas, badge backgrounds)
 * `deep` — readable text/icon color on top of `soft`
 */
export const ZONE = {
  high: {
    hex: '#8fb4a3', // euca
    soft: 'rgba(143, 180, 163, 0.18)', // euca-tint
    deep: '#9dbfb0', // euca-deep
    label: 'Recovered',
  },
  medium: {
    hex: '#d9a88b', // apricot
    soft: 'rgba(217, 168, 139, 0.15)', // apricot-soft
    deep: '#e0b79c', // ap-deep
    label: 'Strained',
  },
  low: {
    hex: '#cd7a5f', // terracotta
    soft: 'rgba(205, 122, 95, 0.16)', // terracotta-soft
    deep: '#dfa08b', // terra-deep
    label: 'At risk',
  },
} as const

export type ZoneKey = keyof typeof ZONE // 'high' | 'medium' | 'low'

/** Tailwind pill classes per zone (tint bg + deep text) — for badges, delta pills, legend chips. */
export const ZONE_PILL: Record<ZoneKey, string> = {
  high: 'bg-eucatint text-euca-deep',
  medium: 'bg-apricot-soft text-ap-deep',
  low: 'bg-terracotta-soft text-terra-deep',
}

/**
 * Zone accent hexes for recharts strokes/fills.
 * Semantic keys high/medium/low are canonical; the legacy keys green/amber/red
 * mirror the data model (`RecoveryDay.zone`) and map onto the same colors.
 */
export const ZONE_HEX = {
  high: ZONE.high.hex,
  medium: ZONE.medium.hex,
  low: ZONE.low.hex,
  green: ZONE.high.hex,
  amber: ZONE.medium.hex,
  red: ZONE.low.hex,
} as const

/** Shared recharts chrome — raised tooltip on hairline border, ink text, lift shadow. */
export const TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: '#333d38', // raised
  border: '1px solid rgba(255, 255, 255, 0.09)', // line
  borderRadius: 14,
  fontSize: 12,
  color: '#edf1ed', // ink
  fontVariantNumeric: 'tabular-nums',
  boxShadow: '0 5px 12px -4px rgba(0, 0, 0, 0.4)', // lift
}

export const TOOLTIP_LABEL_STYLE: CSSProperties = { color: '#a9b7b0', marginBottom: 2 } // ink-soft

export const AXIS_TICK = { fill: '#a9b7b0', fontSize: 11 } as const // ink-soft

/** Chart grid lines — a touch subtler than the card hairline. */
export const GRID_STROKE = 'rgba(255, 255, 255, 0.06)'

/** Dashed reference lines (medians, targets) inside charts. */
export const REFERENCE_STROKE = '#a9b7b0' // ink-soft

/** Ring/bar track behind a zone-colored value. */
export const TRACK_HEX = '#29322e' // dune

/** Centered empty state used by every chart when there is nothing to plot. */
export function EmptyState({ height = 180 }: { height?: number }) {
  return (
    <div className="flex items-center justify-center text-sm text-ink-soft" style={{ height }}>
      No data yet
    </div>
  )
}

/**
 * Standard dashboard panel: sand surface, 1px hairline border, 22px radius,
 * soft layered shadow. Title is a Noordzeemist eyebrow (11.5px extrabold
 * uppercase, euca-deep) with an optional right slot.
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
    <Card className={className}>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2 pt-4">
        <CardTitle className="text-[11.5px] font-extrabold uppercase tracking-[0.13em] text-euca-deep">
          {title}
        </CardTitle>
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
