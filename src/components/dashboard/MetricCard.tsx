import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type DeltaTone = 'up-bad' | 'down-bad' | 'good' | 'neutral'

interface MetricCardProps {
  label: string
  value: string | number
  unit?: string
  delta?: { text: string; tone: DeltaTone }
  spark?: number[]
}

const TONE_CLASS: Record<DeltaTone, string> = {
  good: 'text-emerald-400',
  neutral: 'text-zinc-400',
  'up-bad': 'text-rose-400',
  'down-bad': 'text-rose-400',
}

const TONE_GLYPH: Partial<Record<DeltaTone, string>> = {
  'up-bad': '▲',
  'down-bad': '▼',
}

function Sparkline({ values }: { values: number[] }) {
  const w = 72
  const h = 24
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * w).toFixed(1)},${(
          h - 1 - ((v - min) / span) * (h - 2)
        ).toFixed(1)}`,
    )
    .join(' ')
  return (
    <svg width={w} height={h} aria-hidden="true" className="shrink-0">
      <polyline points={pts} fill="none" stroke="#a1a1aa" strokeWidth={1.5} />
    </svg>
  )
}

/**
 * Compact KPI card: 12px zinc-400 label, 24px tabular zinc-50 value,
 * optional tone-colored delta (▲/▼ for adverse moves) and inline sparkline.
 */
export function MetricCard({ label, value, unit, delta, spark }: MetricCardProps) {
  return (
    <Card className="border-zinc-800 bg-zinc-900/60">
      <CardHeader className="pb-1 pt-4">
        <CardTitle className="text-xs font-medium text-zinc-400">{label}</CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-semibold tabular-nums text-zinc-50">{value}</span>
              {unit ? <span className="text-sm text-zinc-500">{unit}</span> : null}
            </div>
            {delta ? (
              <div className={`mt-1 text-xs tabular-nums ${TONE_CLASS[delta.tone]}`}>
                {TONE_GLYPH[delta.tone] ? `${TONE_GLYPH[delta.tone]} ` : ''}
                {delta.text}
              </div>
            ) : null}
          </div>
          {spark && spark.length >= 2 ? <Sparkline values={spark} /> : null}
        </div>
      </CardContent>
    </Card>
  )
}
