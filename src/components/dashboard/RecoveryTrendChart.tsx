import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { RecoveryDay } from '@/lib/types'
import {
  AXIS_TICK,
  EmptyState,
  GRID_STROKE,
  Panel,
  REFERENCE_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE,
  ZONE_HEX,
  fmtDay,
  median,
} from './_shared'

interface RecoveryTrendChartProps {
  days: RecoveryDay[]
}

function zoneOf(score: number): string {
  if (score < 34) return ZONE_HEX.low
  if (score < 67) return ZONE_HEX.medium
  return ZONE_HEX.high
}

function TrendTip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ value?: unknown }>
  label?: unknown
}) {
  if (!active || !payload || payload.length === 0) return null
  const score = Number(payload[0].value)
  if (!Number.isFinite(score)) return null
  return (
    <div style={TOOLTIP_STYLE} className="px-3 py-2">
      <div style={TOOLTIP_LABEL_STYLE}>{String(label)}</div>
      <div className="mt-1 flex items-center gap-1.5 tabular-nums">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: zoneOf(score) }}
        />
        Score {score}
      </div>
    </div>
  )
}

/**
 * Recovery score over time: euca area (30% → 0 gradient, 1.75px line) on soft
 * zone reference bands (0–33 terracotta / 34–66 apricot / 67–100 euca),
 * horizontal-only grid, dashed median, Y fixed 0–100, raised tooltip with a
 * colored zone dot.
 */
export function RecoveryTrendChart({ days }: RecoveryTrendChartProps) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date))
  const data = sorted.map((d) => ({ label: fmtDay(d.date), score: d.score }))
  const med = median(sorted.map((d) => d.score))

  return (
    <Panel title="Recovery trend">
      {data.length === 0 ? (
        <EmptyState height={200} />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="recoveryTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ZONE_HEX.high} stopOpacity={0.3} />
                <stop offset="100%" stopColor={ZONE_HEX.high} stopOpacity={0} />
              </linearGradient>
            </defs>
            {/* zone bands — pre-tinted soft fills at half strength (≈ old 7% raw-hex intensity) */}
            <ReferenceArea y1={0} y2={33.5} fill={ZONE.low.soft} fillOpacity={0.5} />
            <ReferenceArea y1={33.5} y2={66.5} fill={ZONE.medium.soft} fillOpacity={0.5} />
            <ReferenceArea y1={66.5} y2={100} fill={ZONE.high.soft} fillOpacity={0.5} />
            <CartesianGrid horizontal vertical={false} stroke={GRID_STROKE} />
            {med != null ? (
              <ReferenceLine y={med} stroke={REFERENCE_STROKE} strokeDasharray="4 4" strokeWidth={1} />
            ) : null}
            <XAxis
              dataKey="label"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID_STROKE }}
              minTickGap={24}
            />
            <YAxis
              domain={[0, 100]}
              width={30}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<TrendTip />} cursor={{ stroke: REFERENCE_STROKE, strokeOpacity: 0.35 }} />
            <Area
              type="monotone"
              dataKey="score"
              stroke={ZONE_HEX.high}
              strokeWidth={1.75}
              fill="url(#recoveryTrendFill)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Panel>
  )
}
