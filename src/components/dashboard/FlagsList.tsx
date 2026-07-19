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
  danger: { text: 'text-terra-deep', bg: 'bg-terracotta-soft' },
  warning: { text: 'text-ap-deep', bg: 'bg-apricot-soft' },
  positive: { text: 'text-euca-deep', bg: 'bg-eucatint' },
  info: { text: 'text-ink-soft', bg: 'bg-dune' },
}

/**
 * Timeline of engine flags: left rail with the kind icon in a 22px circle on
 * a soft zone-tinted bg (chip-low / chip-warm / chip tones — no harsh red),
 * connected by a hairline; date in 11px ink-soft tabular above the label.
 * Optional "Engine notes" block (Sparkles icon) at the end.
 */
export function FlagsList({ markers, notes }: FlagsListProps) {
  const hasNotes = (notes?.length ?? 0) > 0

  return (
    <Panel title="Flags & markers">
      {markers.length === 0 && !hasNotes ? (
        <div className="flex h-24 items-center justify-center text-sm text-ink-soft">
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
                      {!last ? <span className="mt-1 w-px flex-1 bg-line" /> : null}
                    </span>
                    <span className={`min-w-0 flex-1 ${last ? '' : 'pb-4'}`}>
                      <span className="block text-[11px] leading-4 tabular-nums text-ink-soft">
                        {fmtDay(m.date)}
                      </span>
                      <span className="mt-0.5 block text-sm leading-5 text-ink">
                        {m.label}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : null}

          {hasNotes ? (
            <div className={markers.length > 0 ? 'mt-4 border-t border-line pt-4' : ''}>
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <Sparkles className="h-3.5 w-3.5 text-ink-soft" strokeWidth={2} />
                Engine notes
              </div>
              <ul className="mt-2 space-y-1.5">
                {notes!.map((n, i) => (
                  <li key={i} className="text-xs italic leading-5 text-ink-soft">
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
