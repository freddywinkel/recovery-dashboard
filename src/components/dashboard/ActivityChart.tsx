import {
  Bar,
  CartesianGrid,
  Cell,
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
  GRID_STROKE,
  Panel,
  REFERENCE_STROKE,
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
 * Daily steps bars (euca, apricot for exceptional days, rounded tops) with a
 * trailing 7-day average line (ink-soft), plus a compact workout list below
 * with a per-type icon (latest first, max 8 rows + "N more").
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

  // Exceptional days (mean + 1.5σ) get a warm apricot highlight.
  const stepValues = data.map((r) => r.steps).filter((v): v is number => v != null)
  const meanSteps = stepValues.reduce((a, b) => a + b, 0) / Math.max(stepValues.length, 1)
  const sdSteps = Math.sqrt(
    stepValues.reduce((a, b) => a + (b - meanSteps) ** 2, 0) / Math.max(stepValues.length, 1),
  )
  const exceptionalSteps = stepValues.length ? meanSteps + 1.5 * sdSteps : Infinity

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
                <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                <XAxis
                  dataKey="label"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={{ stroke: GRID_STROKE }}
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
                  cursor={{ fill: 'rgba(143, 180, 163, 0.08)' }}
                  formatter={(v: unknown, name: unknown) => [
                    `${Number(v).toLocaleString()} steps`,
                    name === 'avg' ? '7-day avg' : 'Steps',
                  ]}
                />
                <Bar dataKey="steps" name="steps" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {data.map((r, i) => (
                    <Cell
                      key={i}
                      fill={
                        r.steps != null && r.steps >= exceptionalSteps
                          ? ZONE_HEX.medium
                          : ZONE_HEX.high
                      }
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="avg"
                  name="avg"
                  stroke={REFERENCE_STROKE}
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
            <div className="mt-4 border-t border-line pt-3">
              <ul className="divide-y divide-line">
                {shown.map((w, i) => {
                  const Icon = workoutIcon(w.type)
                  return (
                    <li key={`${w.date}-${i}`} className="flex items-center gap-3 py-1.5 text-sm">
                      <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-dune">
                        <Icon className="h-3 w-3 text-euca-deep" strokeWidth={2} />
                      </span>
                      <span className="w-14 shrink-0 text-[11px] tabular-nums text-ink-soft">
                        {fmtDay(w.date)}
                      </span>
                      <span className="min-w-0 flex-1 truncate capitalize text-ink">
                        {w.type}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                        {w.minutes} min
                      </span>
                      <span className="w-16 shrink-0 text-right text-xs tabular-nums text-ink-soft">
                        {w.calories != null ? `${w.calories} kcal` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {more > 0 ? <div className="pt-2 text-xs text-ink-soft">+{more} more</div> : null}
            </div>
          ) : null}
        </>
      )}
    </Panel>
  )
}
