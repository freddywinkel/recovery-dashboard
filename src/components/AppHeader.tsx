import { Activity } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { HealthDataset } from '@/lib/types'

interface AppHeaderProps {
  dataset: HealthDataset | null
}

export function AppHeader({ dataset }: AppHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))]">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/30">
          <Activity className="h-5 w-5 text-emerald-400" strokeWidth={2.25} />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-50">Recover</h1>
          <p className="text-xs text-zinc-500">Personal health recovery dashboard</p>
        </div>
      </div>

      {/* Source badge slot — populated once a dataset is loaded */}
      <div className="flex items-center gap-2">
        {dataset ? (
          <>
            <Badge
              variant="outline"
              className="hidden border-zinc-700 bg-zinc-900 font-mono text-[11px] tabular-nums text-zinc-400 sm:inline-flex"
            >
              {dataset.source} · {dataset.dateRange.start} → {dataset.dateRange.end}
            </Badge>
            <Badge
              variant="outline"
              className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            >
              {dataset.displayName}
            </Badge>
          </>
        ) : (
          <Badge variant="outline" className="border-zinc-700 bg-zinc-900 text-zinc-500">
            No data source
          </Badge>
        )}
      </div>
    </header>
  )
}
