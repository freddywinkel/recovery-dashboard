import { useCallback, useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

export interface PwaUpdate {
  needRefresh: boolean
  update: () => void
  dismiss: () => void
}

/**
 * Registers the service worker (once, on mount) and exposes update state.
 *
 * - `needRefresh` becomes true when a new service worker is waiting.
 * - `update()` activates the waiting worker and reloads the page.
 * - `dismiss()` hides the prompt until the next update is found.
 */
export function usePwaUpdate(): PwaUpdate {
  const [needRefresh, setNeedRefresh] = useState(false)
  const updateServiceWorkerRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null)

  useEffect(() => {
    updateServiceWorkerRef.current = registerSW({
      onNeedRefresh() {
        setNeedRefresh(true)
      },
    })
  }, [])

  const update = useCallback(() => {
    void updateServiceWorkerRef.current?.(true)
  }, [])

  const dismiss = useCallback(() => {
    setNeedRefresh(false)
  }, [])

  return { needRefresh, update, dismiss }
}
