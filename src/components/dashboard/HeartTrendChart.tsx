import {
  Area,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DailyMetrics } from '@/lib/types'
import {
  AXIS_TICK,
  EmptyState,
  GRID_STROKE,
  Panel,
  REFERENCE_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE_HEX,
  fmtDay,
  rollingMedian,
} from './_shared'

interface HeartTrendChartProps {
  daily: DailyMetrics[]
}

interface Row {
  label: string
  hrv: number | null
  hrvMed: number | null
  rhr: number | null
  rhrMed: number | null
}

function Series({
  data,
  dataKey,
  medKey,
  name,
  color,
  unit,
}: {
  data: Row[]
  dataKey: 'hrv' | 'rhr'
  medKey: 'hrvMed' | 'rhrMed'
  name: string
  color: string
  unit: string
}) {
  const fillId = `${dataKey}Fill`
  return (
    <div>
      <div className="mb-1 flex items-center gap-4 text-[11px] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
          {name} ({unit})
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-0 w-4 border-t border-dashed"
            style={{ borderColor: REFERENCE_STROKE }}
          />
          7-day median
        </span>
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <ComposedChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.12} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_STROKE }}
            minTickGap={24}
          />
          <YAxis
            domain={['auto', 'auto']}
            width={32}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            cursor={{ stroke: REFERENCE_STROKE, strokeOpacity: 0.35 }}
            formatter={(v: unknown) => [`${v} ${unit}`]}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey={dataKey}
            name={name}
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${fillId})`}
            dot={false}
            connectNulls={false}
          />
          <Line
            isAnimationActive={false}
            type="monotone"
            dataKey={medKey}
            name="7-day median"
            stroke={REFERENCE_STROKE}
            strokeDasharray="4 4"
            strokeWidth={1.2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/**
 * Stacked twin charts: HRV (ms, euca) and resting HR (bpm, apricot), each an
 * area with a soft gradient fill and a dashed ink-soft 7-day median.
 * Missing days render as gaps.
 */
export function HeartTrendChart({ daily }: HeartTrendChartProps) {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date))
  const hrvMed = rollingMedian(sorted.map((d) => d.hrv))
  const rhrMed = rollingMedian(sorted.map((d) => d.restingHR))
  const data: Row[] = sorted.map((d, i) => ({
    label: fmtDay(d.date),
    hrv: d.hrv ?? null,
    hrvMed: hrvMed[i],
    rhr: d.restingHR ?? null,
    rhrMed: rhrMed[i],
  }))

  const hasHrv = data.some((r) => r.hrv != null)
  const hasRhr = data.some((r) => r.rhr != null)

  return (
    <Panel title="Heart trends">
      {!hasHrv && !hasRhr ? (
        <EmptyState height={200} />
      ) : (
        <div className="space-y-5">
          {hasHrv ? (
            <Series
              data={data}
              dataKey="hrv"
              medKey="hrvMed"
              name="HRV"
              color={ZONE_HEX.high}
              unit="ms"
            />
          ) : null}
          {hasRhr ? (
            <Series
              data={data}
              dataKey="rhr"
              medKey="rhrMed"
              name="Resting HR"
              color={ZONE_HEX.medium}
              unit="bpm"
            />
          ) : null}
        </div>
      )}
    </Panel>
  )
}
