import { Activity } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { HealthDataset } from '@/lib/types'

interface AppHeaderProps {
  dataset: HealthDataset | null
}

export function AppHeader({ dataset }: AppHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-line px-6 py-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))]">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-eucatint ring-1 ring-euca/30">
          <Activity className="h-5 w-5 text-euca-deep" strokeWidth={2.25} />
        </div>
        <div>
          <h1 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">Recover</h1>
          <p className="text-xs text-ink-soft">Personal health recovery dashboard</p>
        </div>
      </div>

      {/* Source badge slot — populated once a dataset is loaded */}
      <div className="flex min-w-0 items-center gap-2">
        {dataset ? (
          <>
            <Badge
              variant="outline"
              className="hidden border-line bg-sand font-mono text-[11px] tabular-nums text-ink-soft sm:inline-flex"
            >
              {dataset.source} · {dataset.dateRange.start} → {dataset.dateRange.end}
            </Badge>
            <Badge
              variant="outline"
              className="max-w-full shrink border-euca/40 bg-eucatint text-euca-deep"
            >
              <span className="truncate">{dataset.displayName}</span>
            </Badge>
          </>
        ) : (
          <Badge variant="outline" className="border-line bg-sand text-ink-soft">
            No data source
          </Badge>
        )}
      </div>
    </header>
  )
}
