import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type DeltaTone = 'up-bad' | 'down-bad' | 'good' | 'neutral'

interface MetricCardProps {
  label: string
  value: string | number
  unit?: string
  delta?: { text: string; tone: DeltaTone }
  spark?: number[]
}

const TONE_PILL: Record<DeltaTone, string> = {
  good: 'bg-emerald-400/10 text-emerald-400',
  neutral: 'bg-zinc-400/10 text-zinc-400',
  'up-bad': 'bg-rose-400/10 text-rose-400',
  'down-bad': 'bg-rose-400/10 text-rose-400',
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
      <polygon points={`${pts} ${w},${h} 0,${h}`} fill="#a1a1aa" opacity={0.1} />
      <polyline
        points={pts}
        fill="none"
        stroke="#a1a1aa"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Compact KPI card: 12px zinc-400 label, 26px medium tabular zinc-50 value,
 * optional delta pill (10% tone bg, ▲/▼ for adverse moves) and inline
 * sparkline with a faint area fill. Border lightens on hover.
 */
export function MetricCard({ label, value, unit, delta, spark }: MetricCardProps) {
  return (
    <Card className="border-zinc-800/80 bg-gradient-to-b from-zinc-900/70 to-zinc-900/40 transition-colors duration-150 hover:border-zinc-700">
      <CardHeader className="pb-1 pt-4">
        <CardTitle className="text-xs font-medium text-zinc-400">{label}</CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-medium leading-8 tabular-nums text-zinc-50">
                {value}
              </span>
              {unit ? <span className="text-sm text-zinc-500">{unit}</span> : null}
            </div>
            {delta ? (
              <div
                className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${TONE_PILL[delta.tone]}`}
              >
                {TONE_GLYPH[delta.tone] ? <span aria-hidden="true">{TONE_GLYPH[delta.tone]}</span> : null}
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
