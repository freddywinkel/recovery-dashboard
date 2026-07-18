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
    <Card className="border-zinc-800 bg-zinc-900/60">
      <CardHeader className="flex flex-row items-center gap-3 space-y-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-800 ring-1 ring-zinc-700">
          <Icon className="h-4 w-4 text-zinc-400" strokeWidth={2} />
        </div>
        <CardTitle className="text-base font-medium text-zinc-200">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-zinc-500">{description}</p>
        <div className="mt-6 flex h-32 items-center justify-center rounded-md border border-dashed border-zinc-800">
          <span className="font-mono text-xs uppercase tracking-widest text-zinc-600 [font-variant-numeric:tabular-nums]">
            module pending
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
