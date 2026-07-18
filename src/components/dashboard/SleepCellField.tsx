import type { SleepNight } from '@/lib/types'
import { EmptyState, Panel, ZONE_HEX, fmtDay, fmtMinutes } from './_shared'

interface SleepCellFieldProps {
  nights: SleepNight[]
  /** Minutes of sleep needed per night; the 8-cell column maps to this. Default 480 (8h). */
  needMin?: number
}

const UNFILLED = 'rgba(63, 63, 70, 0.35)' // zinc-700 @ 35%

function cellColor(hoursAsleep: number): string {
  if (hoursAsleep < 6) return ZONE_HEX.red
  if (hoursAsleep < 7) return ZONE_HEX.amber
  return ZONE_HEX.green
}

/**
 * Pure CSS-grid heat field: one column per night, 8 cells of 1h each (scaled
 * to needMin), filled bottom-up, partial last cell via CSS gradient, color by
 * duration state (<6h rose, 6–7h amber, ≥7h emerald).
 */
export function SleepCellField({ nights, needMin = 480 }: SleepCellFieldProps) {
  const sorted = [...nights].sort((a, b) => a.date.localeCompare(b.date))
  const cellMin = needMin / 8

  const cols = sorted.map((n) => {
    const hrs = n.minutesAsleep / 60
    const fill = Math.max(0, Math.min(8, n.minutesAsleep / cellMin))
    return {
      date: n.date,
      title: `${fmtDay(n.date)} — ${fmtMinutes(n.minutesAsleep)}`,
      color: cellColor(hrs),
      fill,
    }
  })

  const labels = cols.map((c) => fmtDay(c.date))
  const mid = Math.floor(cols.length / 2)

  return (
    <Panel title="Sleep by night">
      {cols.length === 0 ? (
        <EmptyState height={140} />
      ) : (
        <>
          <div
            className="grid gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(3px, 1fr))` }}
          >
            {cols.map((c) => (
              <div key={c.date} className="flex flex-col-reverse gap-[2px]" title={c.title}>
                {Array.from({ length: 8 }, (_, i) => {
                  const f = Math.max(0, Math.min(1, c.fill - i))
                  const background =
                    f >= 1
                      ? c.color
                      : f <= 0
                        ? UNFILLED
                        : `linear-gradient(to top, ${c.color} ${(f * 100).toFixed(1)}%, ${UNFILLED} ${(f * 100).toFixed(1)}%)`
                  return <div key={i} className="h-3 rounded-[2px]" style={{ background }} />
                })}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] tabular-nums text-zinc-500">
            <span>{labels[0]}</span>
            {cols.length > 2 ? <span>{labels[mid]}</span> : null}
            {cols.length > 1 ? <span>{labels[labels.length - 1]}</span> : null}
          </div>
          <div className="mt-2 flex items-center gap-4 text-[10px] text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: ZONE_HEX.red }} />
              &lt;6 h
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: ZONE_HEX.amber }} />
              6–7 h
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: ZONE_HEX.green }} />
              ≥7 h
            </span>
          </div>
        </>
      )}
    </Panel>
  )
}
