import type { DailyMetrics, HealthDataset, Marker, SleepNight, Workout } from '@/lib/types'

const DEMO_URL = `${import.meta.env.BASE_URL}demo/freddy.json`

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Light runtime validation — the demo file ships with the app, so we only
 *  guard against a missing/corrupt fetch, not every field. */
function assertHealthDataset(data: unknown): asserts data is HealthDataset {
  if (!isObject(data)) throw new Error('Demo dataset is not an object')
  if (data.source !== 'demo') throw new Error('Demo dataset: source must be "demo"')
  if (typeof data.displayName !== 'string') throw new Error('Demo dataset: displayName missing')
  if (!isObject(data.dateRange) || typeof data.dateRange.start !== 'string' || typeof data.dateRange.end !== 'string') {
    throw new Error('Demo dataset: dateRange missing')
  }
  const { daily, nights, workouts, markers } = data as {
    daily: DailyMetrics[]
    nights: SleepNight[]
    workouts: Workout[]
    markers: Marker[]
  }
  if (!Array.isArray(daily) || daily.length === 0) throw new Error('Demo dataset: daily is empty')
  if (!Array.isArray(nights)) throw new Error('Demo dataset: nights missing')
  if (!Array.isArray(workouts)) throw new Error('Demo dataset: workouts missing')
  if (!Array.isArray(markers)) throw new Error('Demo dataset: markers missing')
  if (typeof daily[0].date !== 'string') throw new Error('Demo dataset: daily rows malformed')
}

/**
 * Load the bundled demo dataset (Freddy · Fitbit Charge 6) so the app can boot
 * before any takeout upload. Uses BASE_URL so it works under vite dev, preview,
 * and any sub-path deployment (vite base is './').
 */
export async function loadDemo(): Promise<HealthDataset> {
  const res = await fetch(DEMO_URL)
  if (!res.ok) throw new Error(`Failed to load demo dataset: HTTP ${res.status} from ${DEMO_URL}`)
  const data: unknown = await res.json()
  assertHealthDataset(data)
  return data
}
