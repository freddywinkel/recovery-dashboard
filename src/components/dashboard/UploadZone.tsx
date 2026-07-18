import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import { AlertCircle, CheckCircle2, FileArchive, Loader2 } from 'lucide-react'

interface UploadZoneProps {
  onFile: (f: File) => void
  busy?: boolean
  error?: string | null
  /** Optional success line, e.g. "Google Health export — 106 days imported". */
  success?: string | null
}

const ACCEPT_RE = /\.(zip|xml)$/i

/**
 * Drag-and-drop + click-to-browse zone for the whole Google Takeout
 * "Google Health" zip and the Apple Health export (export.zip / export.xml).
 * Idle / dragover / busy / error / success states; only files matching
 * .zip/.xml are passed to onFile. Keyboard accessible (Enter/Space).
 */
export function UploadZone({ onFile, busy = false, error = null, success = null }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)

  const pick = () => {
    if (!busy) inputRef.current?.click()
  }

  const handleFiles = (files: FileList | null) => {
    if (busy) return
    const f = files?.[0]
    if (f && ACCEPT_RE.test(f.name)) onFile(f)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDrag(false)
    handleFiles(e.dataTransfer.files)
  }

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files)
    e.target.value = '' // allow re-selecting the same file
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick()
    }
  }

  const stateClass = busy
    ? 'cursor-wait border-zinc-800 bg-zinc-900/40'
    : `cursor-pointer hover:border-zinc-600 ${
        drag
          ? 'border-emerald-500 bg-emerald-500/5'
          : 'border-zinc-700 bg-zinc-900/40'
      }`

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a health data export (.zip or .xml)"
        aria-disabled={busy}
        onClick={pick}
        onKeyDown={onKeyDown}
        onDragOver={(e) => {
          e.preventDefault()
          if (!busy) setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={`flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center transition-colors duration-200 ${stateClass}`}
      >
        {busy ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-zinc-400" strokeWidth={2} />
            <div className="text-sm text-zinc-300">
              Parsing locally — nothing leaves this device
            </div>
          </>
        ) : (
          <>
            <FileArchive
              className={`h-8 w-8 transition-transform duration-200 ${
                drag ? '-translate-y-1 text-emerald-400' : 'text-zinc-500'
              }`}
              strokeWidth={2}
            />
            <div className={`text-sm font-medium ${drag ? 'text-emerald-300' : 'text-zinc-200'}`}>
              Drop your export zip here
            </div>
            <div className="max-w-md text-xs leading-5 text-zinc-400">
              The entire Google Takeout (Google Health) zip or Apple Health export.zip — no need to
              unzip anything.
            </div>
            <div className="text-[11px] text-zinc-600">
              .zip or .xml · parsed locally, never uploaded
            </div>
          </>
        )}
      </div>

      {error && !busy ? (
        <div className="mt-3 flex items-start gap-2 text-sm text-rose-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
          <div>
            <div>{error}</div>
            <div className="mt-0.5 text-xs text-rose-400/70">
              Make sure it's the unmodified export zip
            </div>
          </div>
        </div>
      ) : null}

      {success && !busy && !error ? (
        <div className="mt-3 flex items-center gap-2 text-sm text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
          {success}
        </div>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept=".zip,.xml,application/zip"
        className="hidden"
        onChange={onChange}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  )
}
