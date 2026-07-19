import {
  Bar,
  BarChart,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SleepNight } from '@/lib/types'
import {
  AXIS_TICK,
  EmptyState,
  GRID_STROKE,
  Panel,
  REFERENCE_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE,
  fmtDay,
  fmtTime,
} from './_shared'

/**
 * Stage palette in the Noordzeemist register: deep/REM borrow the calm zone
 * hues (euca / apricot), light is a recessive ink-soft wash, wake a soft
 * terracotta veil. Fixed semantic mapping, independent of zone thresholds.
 */
const STAGE_COLOR = {
  deep: ZONE.high.hex, // euca — restorative depth
  rem: ZONE.medium.hex, // apricot — warm secondary
  light: 'rgba(169, 183, 176, 0.38)', // ink-soft @ 38% — neutral, recessive
  wake: 'rgba(205, 122, 95, 0.45)', // terracotta @ 45%
} as const

const MAX_NIGHTS = 14

const STAGES = [
  ['Deep', STAGE_COLOR.deep],
  ['REM', STAGE_COLOR.rem],
  ['Light', STAGE_COLOR.light],
  ['Wake', STAGE_COLOR.wake],
] as const

interface NightRow {
  date: string
  label: string
  deep: number
  rem: number
  light: number
  wake: number
  total: number
  asleepH: number
  startTime: string
  endTime: string
  efficiency?: number
}

function SleepTip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload: NightRow }>
}) {
  if (!active || !payload || payload.length === 0) return null
  const n = payload[0].payload
  return (
    <div className="px-3 py-2 text-xs" style={TOOLTIP_STYLE}>
      <div className="flex items-baseline justify-between gap-6">
        <span className="font-medium">{n.label}</span>
        <span className="tabular-nums">{n.asleepH.toFixed(1)} h asleep</span>
      </div>
      <div className="mt-0.5 tabular-nums" style={TOOLTIP_LABEL_STYLE}>
        {n.startTime} – {n.endTime}
        {n.efficiency != null ? ` · ${n.efficiency}% efficiency` : ''}
      </div>
      <div className="mt-1.5 space-y-0.5">
        {(
          [
            ['Deep', n.deep, STAGE_COLOR.deep],
            ['REM', n.rem, STAGE_COLOR.rem],
            ['Light', n.light, STAGE_COLOR.light],
            ['Wake', n.wake, STAGE_COLOR.wake],
          ] as const
        ).map(([name, hrs, color]) => (
          <div key={name} className="flex items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
            <span className="w-10 text-ink-soft">{name}</span>
            <span className="flex-1 text-right tabular-nums">{hrs.toFixed(1)} h</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Horizontal stacked stage bars per night (deep/rem/light/wake) with rounded
 * outer ends, asleep-hours label at each bar end, dashed 8h reference and
 * legend chips. Shows the most recent 14 nights.
 */
export function SleepNightBars({ nights }: { nights: SleepNight[] }) {
  const sorted = [...nights].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_NIGHTS)

  const rows: NightRow[] = sorted.map((n) => {
    const by: Record<string, number> = { deep: 0, rem: 0, light: 0, wake: 0 }
    for (const s of n.stages) by[s.level] = (by[s.level] ?? 0) + s.minutes
    const deep = by.deep / 60
    const rem = by.rem / 60
    const light = by.light / 60
    const wake = by.wake / 60
    return {
      date: n.date,
      label: fmtDay(n.date),
      deep,
      rem,
      light,
      wake,
      total: deep + rem + light + wake,
      asleepH: n.minutesAsleep / 60,
      startTime: fmtTime(n.start),
      endTime: fmtTime(n.end),
      efficiency: n.efficiency,
    }
  })

  const maxT = Math.max(9, ...rows.map((r) => Math.ceil(r.total + 0.5)))
  const height = Math.min(260, Math.max(180, rows.length * 26))

  return (
    <Panel title="Sleep stages by night">
      {rows.length === 0 ? (
        <EmptyState height={200} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 4, right: 48, bottom: 0, left: 0 }}
              barCategoryGap="32%"
            >
              <XAxis
                type="number"
                domain={[0, maxT]}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: GRID_STROKE }}
                tickFormatter={(v: number) => `${v}h`}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={46}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<SleepTip />} cursor={{ fill: 'rgba(143, 180, 163, 0.08)' }} />
              <ReferenceLine
                x={8}
                stroke={REFERENCE_STROKE}
                strokeDasharray="4 4"
                label={{ value: '8h', position: 'top', fill: AXIS_TICK.fill, fontSize: 10 }}
              />
              {/* outer ends rounded: first segment on the left, last on the right */}
              <Bar
                dataKey="deep"
                stackId="s"
                fill={STAGE_COLOR.deep}
                radius={[3, 0, 0, 3]}
                isAnimationActive={false}
              />
              <Bar dataKey="rem" stackId="s" fill={STAGE_COLOR.rem} isAnimationActive={false} />
              <Bar dataKey="light" stackId="s" fill={STAGE_COLOR.light} isAnimationActive={false} />
              <Bar
                dataKey="wake"
                stackId="s"
                fill={STAGE_COLOR.wake}
                radius={[0, 3, 3, 0]}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="asleepH"
                  position="right"
                  fill={AXIS_TICK.fill}
                  fontSize={11}
                  formatter={(v: unknown) => `${Number(v).toFixed(1)}h`}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {STAGES.map(([name, color]) => (
              <span
                key={name}
                className="flex items-center gap-1.5 rounded-full border border-line bg-dune/60 px-2 py-0.5 text-[10px] text-ink-soft"
              >
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} />
                {name}
              </span>
            ))}
          </div>
        </>
      )}
    </Panel>
  )
}
