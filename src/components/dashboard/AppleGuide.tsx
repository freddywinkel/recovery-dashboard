import { ShieldCheck, Smartphone } from 'lucide-react'
import { Panel } from './_shared'

const STEPS = [
  'Open the Health app on your iPhone.',
  'Tap your profile picture (top right).',
  'Tap "Export All Health Data" and wait for the zip.',
  'Share/AirDrop the zip to this device and drop it above.',
]

/**
 * Static 4-step Apple Health export guide with an honest local-parsing note
 * and a quiet "large exports take a minute" footnote.
 */
export function AppleGuide() {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Smartphone className="h-3.5 w-3.5" strokeWidth={2} />
          Apple Watch users
        </span>
      }
    >
      <ol className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-medium tabular-nums text-zinc-300">
              {i + 1}
            </span>
            <span className="text-sm leading-5 text-zinc-300">{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex items-start gap-2 rounded-md border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" strokeWidth={2} />
        <p className="text-xs italic leading-5 text-zinc-500">
          Browsers can't read Apple Health directly — this app parses your export file locally;
          nothing leaves the device.
        </p>
      </div>
      <p className="mt-3 text-[11px] leading-4 text-zinc-600">
        Large exports (hundreds of MB) can take a minute to parse — that's normal.
      </p>
    </Panel>
  )
}
