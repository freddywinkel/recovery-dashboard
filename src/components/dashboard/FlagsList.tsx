import { AlertTriangle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Marker } from '@/lib/types'
import { Panel, fmtDay } from './_shared'

interface FlagsListProps {
  markers: Marker[]
  notes?: string[]
}

const KIND_ICON: Record<Marker['kind'], LucideIcon> = {
  danger: AlertTriangle,
  warning: TriangleAlert,
  positive: CheckCircle2,
  info: Info,
}

const KIND_COLOR: Record<Marker['kind'], string> = {
  danger: 'text-rose-400',
  warning: 'text-amber-400',
  positive: 'text-emerald-400',
  info: 'text-zinc-400',
}

/**
 * Timeline-style list of engine flags (date left in tabular mono, kind-colored
 * icon, zinc-300 label) with an optional "Engine notes" block at the end.
 */
export function FlagsList({ markers, notes }: FlagsListProps) {
  const hasNotes = (notes?.length ?? 0) > 0

  return (
    <Panel title="Flags & markers">
      {markers.length === 0 && !hasNotes ? (
        <div className="flex h-24 items-center justify-center text-sm text-zinc-500">
          No flags yet
        </div>
      ) : (
        <>
          {markers.length > 0 ? (
            <ol>
              {markers.map((m, i) => {
                const Icon = KIND_ICON[m.kind]
                const last = i === markers.length - 1
                return (
                  <li key={`${m.date}-${i}`} className="flex gap-3">
                    <span className="w-14 shrink-0 pt-0.5 text-right font-mono text-[11px] tabular-nums leading-5 text-zinc-500">
                      {fmtDay(m.date)}
                    </span>
                    <span className="flex w-4 shrink-0 flex-col items-center">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${KIND_COLOR[m.kind]}`}
                        strokeWidth={2}
                      />
                      {!last ? <span className="mt-1 w-px flex-1 bg-zinc-800" /> : null}
                    </span>
                    <span className={`min-w-0 flex-1 text-sm text-zinc-300 ${last ? '' : 'pb-4'}`}>
                      {m.label}
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : null}

          {hasNotes ? (
            <div className={markers.length > 0 ? 'mt-4 border-t border-zinc-800 pt-4' : ''}>
              <div className="text-xs font-medium text-zinc-400">Engine notes</div>
              <ul className="mt-2 space-y-1.5">
                {notes!.map((n, i) => (
                  <li key={i} className="text-xs italic leading-5 text-zinc-500">
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </Panel>
  )
}
