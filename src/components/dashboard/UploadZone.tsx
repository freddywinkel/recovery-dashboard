import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import { Loader2, Upload } from 'lucide-react'

interface UploadZoneProps {
  onFile: (f: File) => void
  busy?: boolean
  error?: string | null
}

const ACCEPT_RE = /\.(zip|xml)$/i

/**
 * Drag-and-drop + click-to-browse zone for Health Connect (.zip) and Apple
 * Health (.zip / export.xml) exports. Idle / busy / error states; only files
 * matching .zip/.xml are passed to onFile.
 */
export function UploadZone({ onFile, busy = false, error = null }: UploadZoneProps) {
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
    : `cursor-pointer bg-zinc-900/40 hover:border-zinc-500 ${
        drag ? 'border-zinc-400 bg-zinc-900/70' : 'border-zinc-700'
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
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${stateClass}`}
      >
        {busy ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" strokeWidth={2} />
            <div className="text-sm text-zinc-300">
              Parsing locally — nothing leaves this device
            </div>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-zinc-400" strokeWidth={2} />
            <div className="text-sm text-zinc-200">Drop your export here</div>
            <div className="text-xs text-zinc-500">
              Google Health Connect export (.zip) or Apple Health export (export.zip / export.xml)
            </div>
          </>
        )}
      </div>
      {error && !busy ? <div className="mt-2 text-sm text-rose-400">{error}</div> : null}
      <input
        ref={inputRef}
        type="file"
        accept=".zip,.xml"
        className="hidden"
        onChange={onChange}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  )
}
