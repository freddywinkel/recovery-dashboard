import type { LucideIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface PlaceholderCardProps {
  title: string
  description: string
  icon: LucideIcon
}

/**
 * Placeholder shown on each tab until the corresponding
 * dashboard module is implemented by a follow-up agent.
 */
export function PlaceholderCard({ title, description, icon: Icon }: PlaceholderCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 space-y-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-dune ring-1 ring-line">
          <Icon className="h-4 w-4 text-ink-soft" strokeWidth={2} />
        </div>
        <CardTitle className="font-display text-base font-semibold tracking-[-0.01em] text-ink">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-ink-soft">{description}</p>
        <div className="mt-6 flex h-32 items-center justify-center rounded-2xl border border-dashed border-line">
          <span className="font-mono text-xs uppercase tracking-widest text-ink-soft/60 [font-variant-numeric:tabular-nums]">
            module pending
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
