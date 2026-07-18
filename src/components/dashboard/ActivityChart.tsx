import {
  Bar,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Bike, Dumbbell, Flame, Footprints } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DailyMetrics, Workout } from '@/lib/types'
import {
  AXIS_TICK,
  EmptyState,
  Panel,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  ZONE_HEX,
  fmtDay,
  rollingMean,
} from './_shared'

interface ActivityChartProps {
  daily: DailyMetrics[]
  workouts: Workout[]
}

const MAX_WORKOUT_ROWS = 8

/** Heuristic workout-type → icon mapping. */
function workoutIcon(type: string): LucideIcon {
  const t = type.toLowerCase()
  if (/(run|walk|hike|jog)/.test(t)) return Footprints
  if (/(cycl|bike|ride|spin)/.test(t)) return Bike
  if (/(strength|weight|lift|gym|train|cross)/.test(t)) return Dumbbell
  return Flame
}

/**
 * Daily steps bars (neutral zinc, rounded tops) with a trailing 7-day average
 * line (emerald), plus a compact workout list below with a per-type icon
 * (latest first, max 8 rows + "N more").
 */
export function ActivityChart({ daily, workouts }: ActivityChartProps) {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date))
  const avg = rollingMean(sorted.map((d) => d.steps))
  const data = sorted.map((d, i) => ({
    label: fmtDay(d.date),
    steps: d.steps ?? null,
    avg: avg[i] != null ? Math.round(avg[i] as number) : null,
  }))
  const hasSteps = data.some((r) => r.steps != null)

  const sortedWorkouts = [...workouts].sort((a, b) => b.date.localeCompare(a.date))
  const shown = sortedWorkouts.slice(0, MAX_WORKOUT_ROWS)
  const more = sortedWorkouts.length - shown.length

  return (
    <Panel title="Activity & workouts">
      {data.length === 0 && shown.length === 0 ? (
        <EmptyState height={200} />
      ) : (
        <>
          {hasSteps ? (
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={{ stroke: '#27272a' }}
                  minTickGap={24}
                />
                <YAxis
                  width={40}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : `${v}`)}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  cursor={{ fill: 'rgba(63,63,70,0.15)' }}
                  formatter={(v: unknown, name: unknown) => [
                    `${Number(v).toLocaleString()} steps`,
                    name === 'avg' ? '7-day avg' : 'Steps',
                  ]}
                />
                <Bar
                  dataKey="steps"
                  name="steps"
                  fill="#52525b"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="avg"
                  name="avg"
                  stroke={ZONE_HEX.green}
                  strokeWidth={1.6}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState height={120} />
          )}

          {shown.length > 0 ? (
            <div className="mt-4 border-t border-zinc-800 pt-3">
              <ul className="divide-y divide-zinc-900">
                {shown.map((w, i) => {
                  const Icon = workoutIcon(w.type)
                  return (
                    <li key={`${w.date}-${i}`} className="flex items-center gap-3 py-1.5 text-sm">
                      <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-zinc-800/70">
                        <Icon className="h-3 w-3 text-zinc-400" strokeWidth={2} />
                      </span>
                      <span className="w-14 shrink-0 text-[11px] tabular-nums text-zinc-500">
                        {fmtDay(w.date)}
                      </span>
                      <span className="min-w-0 flex-1 truncate capitalize text-zinc-300">
                        {w.type}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-zinc-400">
                        {w.minutes} min
                      </span>
                      <span className="w-16 shrink-0 text-right text-xs tabular-nums text-zinc-500">
                        {w.calories != null ? `${w.calories} kcal` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {more > 0 ? <div className="pt-2 text-xs text-zinc-500">+{more} more</div> : null}
            </div>
          ) : null}
        </>
      )}
    </Panel>
  )
}
