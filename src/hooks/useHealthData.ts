import { useCallback, useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import type { HealthDataset, RecoveryReport } from '@/lib/types'
import { loadDemo } from '@/lib/demo'
import { computeRecovery } from '@/lib/recovery'
import { isGoogleHealthZip, parseGoogleHealthZip } from '@/lib/parsers/google'
import { isAppleHealthExport, parseAppleHealthExport } from '@/lib/parsers/apple'

export interface HealthDataState {
  dataset: HealthDataset | null
  report: RecoveryReport | null
  loading: boolean
  error: string | null
  /** One-line confirmation after a successful import, e.g. "Apple Health export — 106 days imported". */
  success: string | null
  /** Detect the export type (.zip / .xml), parse it locally and replace the current dataset. */
  importFile: (file: File) => Promise<void>
  /** Re-attempt loading the bundled demo dataset (used by the error card). */
  retryDemo: () => void
}

const APPLE_EXPORT_RE = /(^|\/)apple_health_export\/export\.xml$/i
const EXPORT_XML_RE = /(^|\/)export\.xml$/i

/**
 * Detect and parse an uploaded health export. Everything happens in the
 * browser — the file never leaves the device.
 */
async function parseImportFile(file: File): Promise<HealthDataset> {
  const name = file.name.toLowerCase()

  if (name.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file)
    const entries = Object.keys(zip.files).filter((n) => !zip.files[n].dir)

    // Google Health (Fitbit) takeout — the parser re-opens the zip itself
    // because it needs random access to many entries.
    if (isGoogleHealthZip(entries)) return parseGoogleHealthZip(file)

    // Apple Health export.zip — stream just the export.xml entry.
    const appleEntry =
      entries.find((e) => APPLE_EXPORT_RE.test(e)) ?? entries.find((e) => EXPORT_XML_RE.test(e))
    if (appleEntry) {
      const blob = await zip.files[appleEntry].async('blob')
      return parseAppleHealthExport(blob)
    }

    throw new Error(
      'Unrecognized zip: expected "Takeout/Google Health/" (Google) or "apple_health_export/export.xml" (Apple)',
    )
  }

  if (name.endsWith('.xml')) {
    const head = await file.slice(0, 8192).text()
    if (isAppleHealthExport(file.name, head)) return parseAppleHealthExport(file)
    throw new Error('This XML file does not look like an Apple Health export')
  }

  throw new Error('Unsupported file type — drop a .zip or .xml health export')
}

/**
 * Data-access hook for the Recover dashboard.
 *
 * On mount it loads the bundled demo dataset and computes the recovery report.
 * `importFile` parses a user-supplied Google/Apple export fully client-side and
 * swaps both dataset and report; failures surface as an `error` string while
 * the previous dataset stays on screen.
 */
const SOURCE_LABEL: Record<HealthDataset['source'], string> = {
  'google-health': 'Google Health export',
  'apple-health': 'Apple Health export',
  demo: 'Demo dataset',
}

export function useHealthData(): HealthDataState {
  const [dataset, setDataset] = useState<HealthDataset | null>(null)
  const [report, setReport] = useState<RecoveryReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  // Generation counter guards against stale async completions (StrictMode
  // double-effect, or a demo fetch resolving after an import started).
  const gen = useRef(0)

  const applyDataset = useCallback((ds: HealthDataset) => {
    setDataset(ds)
    setReport(computeRecovery(ds))
  }, [])

  const bootDemo = useCallback(async () => {
    const g = ++gen.current
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const ds = await loadDemo()
      if (g !== gen.current) return
      applyDataset(ds)
    } catch (e) {
      if (g !== gen.current) return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (g === gen.current) setLoading(false)
    }
  }, [applyDataset])

  useEffect(() => {
    void bootDemo()
  }, [bootDemo])

  const importFile = useCallback(
    async (file: File) => {
      const g = ++gen.current
      setLoading(true)
      setError(null)
      setSuccess(null)
      try {
        const ds = await parseImportFile(file)
        if (g !== gen.current) return
        applyDataset(ds)
        setSuccess(`${SOURCE_LABEL[ds.source] ?? 'Health export'} — ${ds.daily.length} days imported`)
      } catch (e) {
        if (g !== gen.current) return
        setError(e instanceof Error ? e.message : `Could not parse ${file.name}`)
      } finally {
        if (g === gen.current) setLoading(false)
      }
    },
    [applyDataset],
  )

  return {
    dataset,
    report,
    loading,
    error,
    success,
    importFile,
    retryDemo: () => void bootDemo(),
  }
}
