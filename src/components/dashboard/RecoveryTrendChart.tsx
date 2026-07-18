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
import { AXIS_TICK, EmptyState, Panel, ZONE_HEX, fmtDay, median } from './_shared'

interface RecoveryTrendChartProps {
  days: RecoveryDay[]
}

function zoneOf(score: number): string {
  if (score < 34) return ZONE_HEX.red
  if (score < 67) return ZONE_HEX.amber
  return ZONE_HEX.green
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
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <div className="text-zinc-500">{String(label)}</div>
      <div className="mt-1 flex items-center gap-1.5 tabular-nums text-zinc-100">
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
 * Recovery score over time: emerald area (30% → 0 gradient, 1.75px line) on
 * zone reference bands (0–33 rose / 34–66 amber / 67–100 emerald), horizontal-
 * only grid, dashed median, Y fixed 0–100, tooltip with a colored zone dot.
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
                <stop offset="0%" stopColor={ZONE_HEX.green} stopOpacity={0.3} />
                <stop offset="100%" stopColor={ZONE_HEX.green} stopOpacity={0} />
              </linearGradient>
            </defs>
            {/* zone bands */}
            <ReferenceArea y1={0} y2={33.5} fill={ZONE_HEX.red} fillOpacity={0.07} />
            <ReferenceArea y1={33.5} y2={66.5} fill={ZONE_HEX.amber} fillOpacity={0.07} />
            <ReferenceArea y1={66.5} y2={100} fill={ZONE_HEX.green} fillOpacity={0.07} />
            <CartesianGrid horizontal vertical={false} stroke="#27272a" strokeOpacity={0.5} />
            {med != null ? (
              <ReferenceLine y={med} stroke="#71717a" strokeDasharray="4 4" strokeWidth={1} />
            ) : null}
            <XAxis
              dataKey="label"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: '#27272a' }}
              minTickGap={24}
            />
            <YAxis
              domain={[0, 100]}
              width={30}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<TrendTip />} cursor={{ stroke: '#3f3f46' }} />
            <Area
              type="monotone"
              dataKey="score"
              stroke={ZONE_HEX.green}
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
