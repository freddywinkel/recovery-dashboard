import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DailyMetrics } from '@/lib/types'
import {
  AXIS_TICK,
  EmptyState,
  Panel,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE_HEX,
  fmtDay,
} from './_shared'

interface BodyCompChartProps {
  daily: DailyMetrics[]
}

/**
 * Weight (kg, emerald, with points, left axis) and body fat % (amber, right
 * axis) as gradient-filled areas with a shared dark tooltip. Missing days
 * render as gaps.
 */
export function BodyCompChart({ daily }: BodyCompChartProps) {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date))
  const data = sorted.map((d) => ({
    label: fmtDay(d.date),
    weight: d.weightKg ?? null,
    bodyFat: d.bodyFatPct ?? null,
  }))

  const hasWeight = data.some((r) => r.weight != null)
  const hasBodyFat = data.some((r) => r.bodyFat != null)

  return (
    <Panel title="Body composition">
      {!hasWeight && !hasBodyFat ? (
        <EmptyState height={220} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ZONE_HEX.green} stopOpacity={0.15} />
                  <stop offset="100%" stopColor={ZONE_HEX.green} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="bodyFatFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ZONE_HEX.amber} stopOpacity={0.12} />
                  <stop offset="100%" stopColor={ZONE_HEX.amber} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="label"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: '#27272a' }}
                minTickGap={24}
              />
              <YAxis
                yAxisId="w"
                domain={['auto', 'auto']}
                width={38}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="bf"
                orientation="right"
                domain={['auto', 'auto']}
                width={32}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                cursor={{ stroke: '#3f3f46' }}
                formatter={(v: unknown, name: unknown) =>
                  name === 'Weight' ? [`${v} kg`, 'Weight'] : [`${v} %`, 'Body fat']
                }
              />
              {hasWeight ? (
                <Area
                  isAnimationActive={false}
                  yAxisId="w"
                  type="monotone"
                  dataKey="weight"
                  name="Weight"
                  stroke={ZONE_HEX.green}
                  strokeWidth={1.8}
                  fill="url(#weightFill)"
                  dot={{ r: 2, fill: ZONE_HEX.green, strokeWidth: 0 }}
                  connectNulls
                />
              ) : null}
              {hasBodyFat ? (
                <Area
                  isAnimationActive={false}
                  yAxisId="bf"
                  type="monotone"
                  dataKey="bodyFat"
                  name="Body fat"
                  stroke={ZONE_HEX.amber}
                  strokeWidth={1.6}
                  fill="url(#bodyFatFill)"
                  dot={false}
                  connectNulls={false}
                />
              ) : null}
            </AreaChart>
          </ResponsiveContainer>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-zinc-500">
            {hasWeight ? (
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded" style={{ backgroundColor: ZONE_HEX.green }} />
                Weight (kg)
              </span>
            ) : null}
            {hasBodyFat ? (
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded" style={{ backgroundColor: ZONE_HEX.amber }} />
                Body fat (%)
              </span>
            ) : null}
          </div>
        </>
      )}
    </Panel>
  )
}
