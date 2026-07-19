import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ZONE } from './_shared'

type DeltaTone = 'up-bad' | 'down-bad' | 'good' | 'neutral'

interface MetricCardProps {
  label: string
  value: string | number
  unit?: string
  delta?: { text: string; tone: DeltaTone }
  spark?: number[]
}

const TONE_PILL: Record<DeltaTone, string> = {
  good: 'bg-eucatint text-euca-deep',
  neutral: 'bg-dune text-ink-soft',
  'up-bad': 'bg-terracotta-soft text-terra-deep',
  'down-bad': 'bg-terracotta-soft text-terra-deep',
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
      <polygon points={`${pts} ${w},${h} 0,${h}`} fill={ZONE.high.hex} opacity={0.12} />
      <polyline
        points={pts}
        fill="none"
        stroke={ZONE.high.hex}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Compact KPI card — the canonical Noordzeemist surface: sand card (22px,
 * hairline, soft shadow), euca eyebrow label, Fraunces tabular value, optional
 * zone-tinted delta pill (▲/▼ for adverse moves) and an euca sparkline with a
 * faint area fill. Border warms to euca on hover.
 */
export function MetricCard({ label, value, unit, delta, spark }: MetricCardProps) {
  return (
    <Card className="transition-colors duration-150 hover:border-euca/40">
      <CardHeader className="pb-1 pt-4">
        <CardTitle className="text-[11.5px] font-extrabold uppercase tracking-[0.13em] text-euca-deep">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="font-display text-[26px] font-semibold leading-8 tracking-[-0.01em] tabular-nums text-ink">
                {value}
              </span>
              {unit ? <span className="text-sm text-ink-soft">{unit}</span> : null}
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
