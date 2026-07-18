import {
  Area,
  AreaChart,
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
  Panel,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE_HEX,
  fmtDay,
  median,
} from './_shared'

interface RecoveryTrendChartProps {
  days: RecoveryDay[]
}

/**
 * Recovery score over time: emerald area on faint zone reference bands
 * (0–33 rose / 34–66 amber / 67–100 emerald), dashed median, Y fixed 0–100.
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
                <stop offset="0%" stopColor={ZONE_HEX.green} stopOpacity={0.25} />
                <stop offset="100%" stopColor={ZONE_HEX.green} stopOpacity={0} />
              </linearGradient>
            </defs>
            {/* zone bands */}
            <ReferenceArea y1={0} y2={33.5} fill={ZONE_HEX.red} fillOpacity={0.05} />
            <ReferenceArea y1={33.5} y2={66.5} fill={ZONE_HEX.amber} fillOpacity={0.05} />
            <ReferenceArea y1={66.5} y2={100} fill={ZONE_HEX.green} fillOpacity={0.05} />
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
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              cursor={{ stroke: '#3f3f46' }}
              formatter={(v: unknown) => [`${v}`, 'Score']}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke={ZONE_HEX.green}
              strokeWidth={1.8}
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
