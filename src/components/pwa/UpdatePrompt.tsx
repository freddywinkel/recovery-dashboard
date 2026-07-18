import { RefreshCw } from 'lucide-react'
import { usePwaUpdate } from '@/pwa'

/**
 * Bottom-center toast shown when a new version of the app is available.
 * Self-contained: wires up service-worker registration via usePwaUpdate(),
 * so the integrator only needs to mount <UpdatePrompt /> once.
 */
export function UpdatePrompt() {
  const { needRefresh, update, dismiss } = usePwaUpdate()

  if (!needRefresh) return null

  return (
    <div
      role="alert"
      aria-live="polite"
      className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
    >
      <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4 shadow-lg shadow-black/40">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/10">
          <RefreshCw className="h-5 w-5 text-emerald-400" aria-hidden="true" />
        </div>
        <p className="min-w-0 flex-1 text-sm font-medium text-zinc-100">
          A new version of Recover is ready
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          >
            Later
          </button>
          <button
            type="button"
            onClick={update}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  )
}

export default UpdatePrompt
