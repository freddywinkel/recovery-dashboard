import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  Activity,
  BedDouble,
  Download,
  HeartPulse,
  Import,
  LayoutDashboard,
  Scale,
  TriangleAlert,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { AppHeader } from '@/components/AppHeader'
import { UpdatePrompt } from '@/components/pwa/UpdatePrompt'
import { useHealthData } from '@/hooks/useHealthData'
import type { DailyMetrics } from '@/lib/types'
import {
  ActivityChart,
  AppleGuide,
  BodyCompChart,
  FlagsList,
  HeartTrendChart,
  MetricCard,
  RecoveryRing,
  RecoveryTrendChart,
  SleepCellField,
  SleepNightBars,
  UploadZone,
} from '@/components/dashboard'
import { EmptyState, Panel, fmtDay, fmtMinutes, median } from '@/components/dashboard/_shared'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'sleep', label: 'Sleep', icon: BedDouble },
  { id: 'heart', label: 'Heart', icon: HeartPulse },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'body', label: 'Body', icon: Scale },
  { id: 'import', label: 'Import', icon: Import },
] as const

const GOOGLE_STEPS = [
  'Go to takeout.google.com and sign in with your Google account.',
  'Click "Deselect all", then scroll down and tick only "Google Health".',
  'Choose "Export once" and download the .zip archive.',
  'Drop the .zip into the upload zone above.',
]

/** Valid (finite, present) values of one metric across the daily series. */
function series(daily: DailyMetrics[], pick: (d: DailyMetrics) => number | undefined): number[] {
  return daily.map(pick).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
}

const last = (xs: number[]): number => xs[xs.length - 1]

/** Median of the first up-to-7 valid values — the "first week" reference. */
const firstWeekMedian = (xs: number[]): number | null => (xs.length ? median(xs.slice(0, 7)) : null)

function fmtSigned(v: number, digits = 1): string {
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`
}

export default function App() {
  const { dataset, report, loading, error, success, importFile, retryDemo } = useHealthData()

  const daily = useMemo(
    () => [...(dataset?.daily ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [dataset],
  )

  // ---- Initial-load states -------------------------------------------------
  if (loading && !dataset) {
    return (
      <div className="dark flex min-h-dvh items-center justify-center bg-zinc-950 text-zinc-100">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="size-6 text-emerald-400" />
          <p className="text-sm text-zinc-500">Loading demo data…</p>
        </div>
      </div>
    )
  }

  if (!dataset) {
    return (
      <div className="dark flex min-h-dvh items-center justify-center bg-zinc-950 px-6 text-zinc-100">
        <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-center">
          <TriangleAlert className="mx-auto h-6 w-6 text-amber-400" strokeWidth={2} />
          <h2 className="mt-3 text-base font-medium text-zinc-100">
            Could not load the demo dataset
          </h2>
          <p className="mt-1 text-sm text-zinc-500">{error ?? 'Unknown error'}</p>
          <Button className="mt-4" variant="outline" onClick={retryDemo}>
            Try again
          </Button>
        </div>
      </div>
    )
  }

  // ---- Metric cards --------------------------------------------------------
  const rhr = series(daily, (d) => d.restingHR)
  const hrv = series(daily, (d) => d.hrv)
  const sleep = series(daily, (d) => d.sleepMinutes)
  const steps = series(daily, (d) => d.steps)
  const vo2 = series(daily, (d) => d.vo2max)
  const weight = series(daily, (d) => d.weightKg)

  const cards: ReactNode[] = []

  if (rhr.length > 0) {
    const latest = last(rhr)
    const base = firstWeekMedian(rhr)
    const delta = base != null ? latest - base : null
    cards.push(
      <MetricCard
        key="rhr"
        label="Resting HR"
        value={latest.toFixed(1)}
        unit="bpm"
        spark={rhr.slice(-30)}
        delta={
          delta != null
            ? {
                text: `${fmtSigned(delta)} bpm vs first week`,
                tone: delta > 0 ? 'up-bad' : delta < 0 ? 'good' : 'neutral',
              }
            : undefined
        }
      />,
    )
  }

  if (hrv.length > 0) {
    const latest = last(hrv)
    const base = firstWeekMedian(hrv)
    const delta = base != null ? latest - base : null
    cards.push(
      <MetricCard
        key="hrv"
        label="HRV"
        value={latest.toFixed(1)}
        unit="ms"
        spark={hrv.slice(-30)}
        delta={
          delta != null
            ? {
                text: `${fmtSigned(delta)} ms vs first week`,
                tone: delta < 0 ? 'down-bad' : delta > 0 ? 'good' : 'neutral',
              }
            : undefined
        }
      />,
    )
  }

  if (sleep.length > 0) {
    const last7 = sleep.slice(-7)
    const avgH = last7.reduce((a, b) => a + b, 0) / last7.length / 60
    const diff = avgH - 8
    cards.push(
      <MetricCard
        key="sleep"
        label="Sleep (7-day avg)"
        value={avgH.toFixed(1)}
        unit="h"
        spark={sleep.slice(-30).map((m) => m / 60)}
        delta={{
          text: `${fmtSigned(diff)} h vs 8 h target`,
          tone: diff >= 0 ? 'good' : 'down-bad',
        }}
      />,
    )
  }

  if (steps.length > 0) {
    const latest = last(steps)
    const last7 = steps.slice(-7)
    const avg7 = Math.round(last7.reduce((a, b) => a + b, 0) / last7.length)
    cards.push(
      <MetricCard
        key="steps"
        label="Steps"
        value={latest.toLocaleString('en-US')}
        spark={steps.slice(-30)}
        delta={{ text: `7-day avg ${avg7.toLocaleString('en-US')}`, tone: 'neutral' }}
      />,
    )
  }

  if (vo2.length > 0) {
    cards.push(
      <MetricCard
        key="vo2"
        label="VO2 max"
        value={last(vo2).toFixed(1)}
        unit="mL/kg/min"
        spark={vo2.slice(-30)}
        delta={{ text: 'latest reading', tone: 'neutral' }}
      />,
    )
  }

  if (weight.length > 0) {
    const latest = last(weight)
    const delta = latest - weight[0]
    cards.push(
      <MetricCard
        key="weight"
        label="Weight"
        value={latest.toFixed(2)}
        unit="kg"
        spark={weight.slice(-30)}
        delta={{
          text: `${fmtSigned(delta, 2)} kg vs first reading`,
          tone: delta > 0 ? 'up-bad' : delta < 0 ? 'good' : 'neutral',
        }}
      />,
    )
  }

  const latestDay = report?.latest

  return (
    <div className="dark min-h-dvh overflow-x-clip bg-zinc-950 text-zinc-100 [font-variant-numeric:tabular-nums]">
      <AppHeader dataset={dataset} />

      <main className="mx-auto w-full max-w-6xl px-6 py-6">
        <Tabs defaultValue="overview">
          <TabsList className="flex h-11 w-full max-w-full overflow-x-auto border border-zinc-800 bg-zinc-900/60 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((m) => (
              <TabsTrigger
                key={m.id}
                value={m.id}
                className="shrink-0 gap-2 data-[state=active]:bg-zinc-800 data-[state=active]:text-zinc-50"
              >
                <m.icon className="h-4 w-4" strokeWidth={2} />
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="mt-6 space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title={latestDay ? `Recovery — ${fmtDay(latestDay.date)}` : 'Recovery'}>
                {latestDay ? (
                  <>
                    <RecoveryRing score={latestDay.score} zone={latestDay.zone} size={190} />
                    <p className="mt-2 text-center text-xs tabular-nums text-zinc-500">
                      {latestDay.sleepDebtMin != null && latestDay.sleepDebtMin > 0
                        ? `Sleep debt ${fmtMinutes(latestDay.sleepDebtMin)}`
                        : 'No sleep debt'}
                    </p>
                  </>
                ) : (
                  <EmptyState height={220} />
                )}
              </Panel>
              <div className="grid content-start gap-4 sm:grid-cols-2 lg:col-span-2 xl:grid-cols-3">
                {cards}
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <RecoveryTrendChart days={report?.days ?? []} />
              <FlagsList markers={dataset.markers} notes={report?.notes ?? []} />
            </div>
          </TabsContent>

          <TabsContent value="sleep" className="mt-6">
            <div className="grid items-start gap-4 xl:grid-cols-2">
              <div className="min-w-0">
                <SleepNightBars nights={dataset.nights} />
              </div>
              <div className="min-w-0">
                <SleepCellField nights={dataset.nights} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="heart" className="mt-6">
            <HeartTrendChart daily={dataset.daily} />
          </TabsContent>

          <TabsContent value="activity" className="mt-6">
            <ActivityChart daily={dataset.daily} workouts={dataset.workouts} />
          </TabsContent>

          <TabsContent value="body" className="mt-6">
            <BodyCompChart daily={dataset.daily} />
          </TabsContent>

          <TabsContent value="import" className="mt-6">
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="space-y-4">
                <Panel title="Import your data">
                  <UploadZone
                    onFile={(f) => void importFile(f)}
                    busy={loading}
                    error={error}
                    success={success}
                  />
                  <p className="mt-3 text-xs leading-5 text-zinc-500">
                    Everything is parsed locally in your browser — nothing leaves this device. A
                    successful import replaces the currently loaded dataset.
                  </p>
                </Panel>
                <Panel
                  title={
                    <span className="flex items-center gap-2">
                      <Download className="h-3.5 w-3.5" strokeWidth={2} />
                      Google Health / Fitbit users
                    </span>
                  }
                >
                  <ol className="space-y-3">
                    {GOOGLE_STEPS.map((s, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-medium tabular-nums text-zinc-300">
                          {i + 1}
                        </span>
                        <span className="text-sm leading-5 text-zinc-300">{s}</span>
                      </li>
                    ))}
                  </ol>
                </Panel>
              </div>
              <AppleGuide />
            </div>
          </TabsContent>
        </Tabs>

        {/* Zone accent legend: emerald / amber / rose are the only accent colors */}
        <footer className="mt-10 flex flex-wrap items-center gap-5 border-t border-zinc-900 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-xs text-zinc-600">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> green — recovered
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> amber — strained
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> red — at risk
          </span>
        </footer>
      </main>

      <UpdatePrompt />
    </div>
  )
}
