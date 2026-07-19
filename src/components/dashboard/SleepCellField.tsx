import type { CSSProperties } from 'react'
import type { SleepNight } from '@/lib/types'
import { EmptyState, Panel, TRACK_HEX, ZONE_HEX, fmtDay, fmtMinutes } from './_shared'

interface SleepCellFieldProps {
  nights: SleepNight[]
  /** Minutes of sleep needed per night; the 8-cell column maps to this. Default 480 (8h). */
  needMin?: number
}

const UNFILLED = TRACK_HEX // dune — empty hour cells sit on the standard track

function cellColor(hoursAsleep: number): string {
  if (hoursAsleep < 6) return ZONE_HEX.red
  if (hoursAsleep < 7) return ZONE_HEX.amber
  return ZONE_HEX.green
}

const KEY = [
  ['<6 h', ZONE_HEX.red],
  ['6–7 h', ZONE_HEX.amber],
  ['≥7 h', ZONE_HEX.green],
] as const

/**
 * Pure CSS-grid heat field: one column per night, 8 cells of 1h each (scaled
 * to needMin), filled bottom-up, partial last cell via CSS gradient, color by
 * duration state (<6h terracotta, 6–7h apricot, ≥7h euca). Hovering a column
 * gives it a soft zone-colored highlight.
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
            className="grid gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
          >
            {cols.map((c) => (
              <div
                key={c.date}
                className="flex flex-col-reverse gap-[2px] rounded-[4px] p-[2px] -m-[2px] transition-colors duration-150 hover:bg-[var(--col-hover)]"
                style={{ '--col-hover': `${c.color}1a` } as CSSProperties}
                title={c.title}
              >
                {Array.from({ length: 8 }, (_, i) => {
                  const f = Math.max(0, Math.min(1, c.fill - i))
                  const background =
                    f >= 1
                      ? c.color
                      : f <= 0
                        ? UNFILLED
                        : `linear-gradient(to top, ${c.color} ${(f * 100).toFixed(1)}%, ${UNFILLED} ${(f * 100).toFixed(1)}%)`
                  return <div key={i} className="h-[14px] rounded-[2px]" style={{ background }} />
                })}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] tabular-nums text-ink-soft">
            <span>{labels[0]}</span>
            {cols.length > 2 ? <span>{labels[mid]}</span> : null}
            {cols.length > 1 ? <span>{labels[labels.length - 1]}</span> : null}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {KEY.map(([label, color]) => (
              <span
                key={label}
                className="flex items-center gap-1.5 rounded-full border border-line bg-dune/60 px-2 py-0.5 text-[10px] tabular-nums text-ink-soft"
              >
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} />
                {label}
              </span>
            ))}
          </div>
        </>
      )}
    </Panel>
  )
}
