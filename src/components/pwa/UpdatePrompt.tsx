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
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-4 shadow-lift">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-eucatint">
          <RefreshCw className="h-5 w-5 text-euca-deep" aria-hidden="true" />
        </div>
        <p className="min-w-0 flex-1 text-sm font-medium text-ink">
          A new version of Recover is ready
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-dune hover:text-ink"
          >
            Later
          </button>
          <button
            type="button"
            onClick={update}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-btn px-3.5 text-sm font-extrabold text-btn-ink shadow-btn transition-all hover:bg-euca-deep active:scale-[0.99]"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  )
}

export default UpdatePrompt
