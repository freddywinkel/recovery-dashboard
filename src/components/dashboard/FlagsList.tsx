import { AlertTriangle, CheckCircle2, Info, Sparkles, TriangleAlert } from 'lucide-react'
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

const KIND_STYLE: Record<Marker['kind'], { text: string; bg: string }> = {
  danger: { text: 'text-rose-400', bg: 'bg-rose-400/10' },
  warning: { text: 'text-amber-400', bg: 'bg-amber-400/10' },
  positive: { text: 'text-emerald-400', bg: 'bg-emerald-400/10' },
  info: { text: 'text-zinc-400', bg: 'bg-zinc-400/10' },
}

/**
 * Timeline of engine flags: left rail with the kind icon in a 22px circle on
 * a 10% tone bg, connected by a zinc-800 line; date in 11px zinc-500 tabular
 * above the label. Optional "Engine notes" block (Sparkles icon) at the end.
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
                const style = KIND_STYLE[m.kind]
                const last = i === markers.length - 1
                return (
                  <li key={`${m.date}-${i}`} className="flex gap-3">
                    <span className="flex w-[22px] shrink-0 flex-col items-center">
                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full ${style.bg}`}
                      >
                        <Icon className={`h-3 w-3 ${style.text}`} strokeWidth={2.2} />
                      </span>
                      {!last ? <span className="mt-1 w-px flex-1 bg-zinc-800" /> : null}
                    </span>
                    <span className={`min-w-0 flex-1 ${last ? '' : 'pb-4'}`}>
                      <span className="block text-[11px] leading-4 tabular-nums text-zinc-500">
                        {fmtDay(m.date)}
                      </span>
                      <span className="mt-0.5 block text-sm leading-5 text-zinc-300">
                        {m.label}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : null}

          {hasNotes ? (
            <div className={markers.length > 0 ? 'mt-4 border-t border-zinc-800 pt-4' : ''}>
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 text-zinc-500" strokeWidth={2} />
                Engine notes
              </div>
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
