/**
 * apple.ts — streaming parser for Apple Health `export.xml`.
 *
 * Apple Health exports can be 50 MB – 2 GB, so this module NEVER loads the
 * whole document into memory or a DOM. It scans a chunked text stream
 * (File.stream()/Blob.stream() reader, ~8 MB decoded chunks; ArrayBuffer is
 * decoded in 8 MB slices; a plain string is scanned directly for tests and
 * small files) and extracts only `<Record ... />` and `<Workout ...>`
 * elements via regex/SAX-style attribute parsing. Everything else
 * (ActivitySummary, ClinicalRecord, ECG, GPX routes, correlations, metadata)
 * is skipped.
 *
 * Apple date format: "YYYY-MM-DD HH:mm:ss Z" (e.g. "2024-03-02 07:30:00 -0800").
 * The "local date" used for daily aggregation is the calendar date as written
 * in the attribute (device-local wall clock), NOT a UTC re-projection.
 */

import type {
  DailyMetrics,
  HealthDataset,
  SleepNight,
  SleepStage,
  Workout,
} from '../types';

const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB decoded-text chunks

const T = {
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  restingHR: 'HKQuantityTypeIdentifierRestingHeartRate',
  steps: 'HKQuantityTypeIdentifierStepCount',
  activeEnergy: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  vo2max: 'HKQuantityTypeIdentifierVO2Max',
  bodyMass: 'HKQuantityTypeIdentifierBodyMass',
  bodyFat: 'HKQuantityTypeIdentifierBodyFatPercentage',
  spo2: 'HKQuantityTypeIdentifierOxygenSaturation',
  respRate: 'HKQuantityTypeIdentifierRespiratoryRate',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
} as const;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Sniff whether a file looks like an Apple Health export. */
export function isAppleHealthExport(name: string, headText: string): boolean {
  const n = (name || '').toLowerCase().replace(/\\/g, '/');
  if (/(^|\/)apple_health_export\/export\.xml$/.test(n)) return true;
  if (/(^|\/)export\.xml$/.test(n)) return true;
  const head = (headText || '').slice(0, 8192);
  return head.includes('<?xml') && head.includes('HealthData');
}

/** Parse an Apple Health export into the shared HealthDataset contract. */
export async function parseAppleHealthExport(
  input: File | Blob | ArrayBuffer | string,
): Promise<HealthDataset> {
  const agg = createAggregator();
  let buffer = '';
  for await (const chunk of chunkText(input)) {
    buffer += chunk;
    buffer = scanElements(buffer, false, (kind, openTag) => dispatch(kind, openTag, agg));
  }
  // flush: whatever remains in the buffer is the tail of the document
  scanElements(buffer, true, (kind, openTag) => dispatch(kind, openTag, agg));
  return finalize(agg);
}

// ---------------------------------------------------------------------------
// Chunked input → decoded text stream
// ---------------------------------------------------------------------------

async function* chunkText(
  input: File | Blob | ArrayBuffer | string,
): AsyncGenerator<string> {
  if (typeof input === 'string') {
    yield input;
    return;
  }
  const decoder = new TextDecoder();
  if (input instanceof ArrayBuffer) {
    const bytes = new Uint8Array(input);
    for (let off = 0; off < bytes.length; off += CHUNK_SIZE) {
      yield decoder.decode(bytes.subarray(off, Math.min(off + CHUNK_SIZE, bytes.length)), {
        stream: true,
      });
    }
    const rest = decoder.decode();
    if (rest) yield rest;
    return;
  }
  const blob = input as Blob;
  if (typeof blob.stream === 'function') {
    const reader = blob.stream().getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.length) yield decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock?.();
    }
    const rest = decoder.decode();
    if (rest) yield rest;
    return;
  }
  // legacy fallback (very old browsers)
  yield await blob.text();
}

// ---------------------------------------------------------------------------
// SAX-style element scanner over a growing text buffer.
// Returns the unconsumed tail (an incomplete element spanning a chunk edge).
// ---------------------------------------------------------------------------

type ElementKind = 'Record' | 'Workout';
type ElementHandler = (kind: ElementKind, openTag: string) => void;

function scanElements(buffer: string, flush: boolean, onElement: ElementHandler): string {
  let pos = 0;
  const re = /<(Record|Workout)[\s/>]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(buffer)) !== null) {
    const start = m.index;
    const kind = m[1] as ElementKind;
    const gt = buffer.indexOf('>', start);
    if (gt === -1) {
      // opening tag itself is split across chunks
      return flush ? '' : buffer.slice(start);
    }
    if (buffer[gt - 1] === '/') {
      // self-closing: <Record ... />
      onElement(kind, buffer.slice(start, gt + 1));
      pos = gt + 1;
    } else {
      // has children (e.g. MetadataEntry): skip to the closing tag
      const close = `</${kind}>`;
      const end = buffer.indexOf(close, gt + 1);
      if (end === -1) {
        return flush ? '' : buffer.slice(start);
      }
      onElement(kind, buffer.slice(start, gt + 1)); // attributes live on the open tag
      pos = end + close.length;
    }
    re.lastIndex = pos;
  }
  if (flush) return '';
  // A chunk may end in the middle of a tag *name* ("<Rec" + "ord ...").
  // Keep any trailing partial "<word" so it can be re-matched next chunk.
  const rest = buffer.slice(pos);
  const lastLt = rest.lastIndexOf('<');
  if (lastLt === -1) return '';
  const tail = rest.slice(lastLt);
  if (/^<\/?[A-Za-z]*$/.test(tail)) return tail;
  return '';
}

// ---------------------------------------------------------------------------
// Attribute / date helpers
// ---------------------------------------------------------------------------

function parseAttrs(openTag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:.-]+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(openTag)) !== null) attrs[m[1]] = unescapeXml(m[2]);
  return attrs;
}

function unescapeXml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

interface AppleDate {
  ts: number; // absolute epoch ms (honours the UTC offset when present)
  localDate: string; // "YYYY-MM-DD" device-local calendar date
  minutesOfDay: number; // device-local minutes since midnight
  offset: string; // "-08:00" or ''
}

function parseAppleDate(s: string | undefined): AppleDate | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\s*([+-])(\d{2}):?(\d{2}))?/.exec(s);
  if (!m) return null;
  const [, y, mo, d, h, mi, sec, sign, oh, om] = m;
  const localDate = `${y}-${mo}-${d}`;
  const minutesOfDay = Number(h) * 60 + Number(mi);
  let ts: number;
  let offset = '';
  if (sign) {
    offset = `${sign}${oh}:${om}`;
    ts = Date.parse(`${localDate}T${h}:${mi}:${sec}.000${offset}`);
  } else {
    ts = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(sec));
  }
  if (!Number.isFinite(ts)) return null;
  return { ts, localDate, minutesOfDay, offset };
}

function addDays(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const r1 = (x: number): number => Math.round(x * 10) / 10;
const r2 = (x: number): number => Math.round(x * 100) / 100;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const LB_TO_KG = 0.45359237;
const MI_TO_KM = 1.609344;

// ---------------------------------------------------------------------------
// Aggregation state
// ---------------------------------------------------------------------------

interface TimedValue {
  ts: number;
  minutesOfDay: number;
  value: number;
}

interface DayAgg {
  hrv: TimedValue[];
  restingHR: number[];
  steps: number;
  activeCalories: number;
  vo2max: { ts: number; value: number } | null; // latest per day
  weight: { ts: number; kg: number } | null; // latest per day
  bodyFat: { ts: number; pct: number } | null; // latest per day
  spo2: number[];
  respRate: number[];
}

type SleepKind = 'deep' | 'light' | 'rem' | 'wake' | 'inBed';

interface SleepRec {
  source: string;
  nightDate: string; // morning anchor date
  startTs: number;
  endTs: number;
  kind: SleepKind;
}

interface Agg {
  days: Map<string, DayAgg>;
  sleep: SleepRec[];
  workouts: Workout[];
  offsets: Map<string, number>;
}

function createAggregator(): Agg {
  return { days: new Map(), sleep: [], workouts: [], offsets: new Map() };
}

function dayAgg(agg: Agg, date: string): DayAgg {
  let d = agg.days.get(date);
  if (!d) {
    d = {
      hrv: [],
      restingHR: [],
      steps: 0,
      activeCalories: 0,
      vo2max: null,
      weight: null,
      bodyFat: null,
      spo2: [],
      respRate: [],
    };
    agg.days.set(date, d);
  }
  return d;
}

// ---------------------------------------------------------------------------
// Element handlers
// ---------------------------------------------------------------------------

function dispatch(kind: ElementKind, openTag: string, agg: Agg): void {
  const attrs = parseAttrs(openTag);
  if (kind === 'Workout') handleWorkout(attrs, agg);
  else handleRecord(attrs, agg);
}

function handleRecord(attrs: Record<string, string>, agg: Agg): void {
  const type = attrs.type;
  if (!type) return;

  if (type === T.sleep) return handleSleep(attrs, agg);

  const start = parseAppleDate(attrs.startDate);
  if (!start) return;
  if (start.offset) agg.offsets.set(start.offset, (agg.offsets.get(start.offset) ?? 0) + 1);
  const value = parseFloat(attrs.value ?? '');
  if (!Number.isFinite(value)) return;
  const day = dayAgg(agg, start.localDate);

  switch (type) {
    case T.hrv:
      day.hrv.push({ ts: start.ts, minutesOfDay: start.minutesOfDay, value });
      break;
    case T.restingHR:
      day.restingHR.push(value);
      break;
    case T.steps:
      day.steps += value;
      break;
    case T.activeEnergy:
      day.activeCalories += value; // Apple exports kcal
      break;
    case T.vo2max:
      if (!day.vo2max || start.ts >= day.vo2max.ts) day.vo2max = { ts: start.ts, value };
      break;
    case T.bodyMass: {
      const kg = (attrs.unit || '').toLowerCase() === 'lb' ? value * LB_TO_KG : value;
      if (!day.weight || start.ts >= day.weight.ts) day.weight = { ts: start.ts, kg };
      break;
    }
    case T.bodyFat: {
      const pct = value <= 1 ? value * 100 : value; // fraction → percent
      if (!day.bodyFat || start.ts >= day.bodyFat.ts) day.bodyFat = { ts: start.ts, pct };
      break;
    }
    case T.spo2:
      day.spo2.push(value <= 1 ? value * 100 : value);
      break;
    case T.respRate:
      day.respRate.push(value);
      break;
    default:
      break; // every other type is intentionally skipped
  }
}

const SLEEP_KIND: Record<string, SleepKind> = {
  AsleepCore: 'light',
  AsleepDeep: 'deep',
  AsleepREM: 'rem',
  AsleepUnspecified: 'light',
  Awake: 'wake',
  InBed: 'inBed',
};

function handleSleep(attrs: Record<string, string>, agg: Agg): void {
  const suffix = /HKCategoryValueSleepAnalysis(\w+)$/.exec(attrs.value ?? '')?.[1];
  const kind = suffix ? SLEEP_KIND[suffix] : undefined;
  if (!kind) return;
  const start = parseAppleDate(attrs.startDate);
  const end = parseAppleDate(attrs.endDate);
  if (!start || !end || end.ts <= start.ts) return;
  // Anchor on the morning date: 18:00 → night belongs to next day, <12:00 → same day.
  const hour = start.minutesOfDay / 60;
  let nightDate: string;
  if (hour >= 18) nightDate = addDays(start.localDate, 1);
  else if (hour < 12) nightDate = start.localDate;
  else return; // midday nap — not part of a night
  agg.sleep.push({
    source: attrs.sourceName || 'unknown',
    nightDate,
    startTs: start.ts,
    endTs: end.ts,
    kind,
  });
}

function handleWorkout(attrs: Record<string, string>, agg: Agg): void {
  const start = parseAppleDate(attrs.startDate);
  if (!start) return;
  if (start.offset) agg.offsets.set(start.offset, (agg.offsets.get(start.offset) ?? 0) + 1);
  const durationMin = parseFloat(attrs.duration ?? '');
  if (!Number.isFinite(durationMin)) return;

  const workout: Workout = {
    date: start.localDate,
    type: prettifyWorkoutType(attrs.workoutActivityType || 'Unknown'),
    minutes: r1(durationMin), // Apple duration unit is minutes
  };
  const kcal = parseFloat(attrs.totalEnergyBurned ?? '');
  if (Number.isFinite(kcal)) workout.calories = Math.round(kcal);
  const dist = parseFloat(attrs.totalDistance ?? '');
  if (Number.isFinite(dist) && dist > 0) {
    const unit = (attrs.totalDistanceUnit || 'km').toLowerCase();
    workout.distanceKm = r2(unit === 'mi' ? dist * MI_TO_KM : dist);
  }
  agg.workouts.push(workout);
}

function prettifyWorkoutType(raw: string): string {
  const stripped = raw.replace(/^HKWorkoutActivityType/, '');
  return stripped.replace(/([a-z])([A-Z])/g, '$1 $2') || raw;
}

// ---------------------------------------------------------------------------
// Finalization: build nights → daily metrics → dataset
// ---------------------------------------------------------------------------

function finalize(agg: Agg): HealthDataset {
  const nights = buildNights(agg.sleep);
  const nightsByDate = new Map(nights.map((n) => [n.date, n]));
  const daily = buildDaily(agg, nightsByDate);
  const workouts = [...agg.workouts].sort((a, b) => (a.date < b.date ? -1 : 1));

  const allDates = [
    ...daily.map((d) => d.date),
    ...nights.map((n) => n.date),
    ...workouts.map((w) => w.date),
  ].sort();

  let timezone: string | undefined;
  let best = 0;
  for (const [off, count] of agg.offsets) {
    if (count > best) {
      best = count;
      timezone = `UTC${off}`; // export carries a fixed offset, not an IANA zone
    }
  }

  return {
    source: 'apple-health',
    displayName: 'Apple Health',
    timezone,
    dateRange: {
      start: allDates[0] ?? '',
      end: allDates[allDates.length - 1] ?? '',
    },
    daily,
    nights,
    workouts,
    markers: [], // markers are added by another module
  };
}

function buildNights(recs: Agg['sleep']): SleepNight[] {
  const byNight = new Map<string, typeof recs>();
  for (const r of recs) {
    const arr = byNight.get(r.nightDate) ?? [];
    arr.push(r);
    byNight.set(r.nightDate, arr);
  }
  const nights: SleepNight[] = [];
  for (const [date, nightRecs] of byNight) {
    // Multiple apps (Apple Watch, Sleep Cycle, ...) often duplicate the same
    // night. Keep only the source that tracked the most minutes.
    const bySource = new Map<string, typeof nightRecs>();
    for (const r of nightRecs) {
      const arr = bySource.get(r.source) ?? [];
      arr.push(r);
      bySource.set(r.source, arr);
    }
    let best: typeof nightRecs = nightRecs;
    let bestMin = -1;
    for (const arr of bySource.values()) {
      const mins = arr.reduce((a, r) => a + (r.endTs - r.startTs) / 60000, 0);
      if (mins > bestMin) {
        bestMin = mins;
        best = arr;
      }
    }
    const startTs = Math.min(...best.map((r) => r.startTs));
    const endTs = Math.max(...best.map((r) => r.endTs));
    const stageMin = new Map<SleepKind, number>();
    let inBedMin = 0;
    for (const r of best) {
      const mins = (r.endTs - r.startTs) / 60000;
      if (r.kind === 'inBed') {
        inBedMin += mins;
      } else {
        stageMin.set(r.kind, (stageMin.get(r.kind) ?? 0) + mins);
      }
    }
    const asleep =
      (stageMin.get('deep') ?? 0) + (stageMin.get('light') ?? 0) + (stageMin.get('rem') ?? 0);
    const timeInBed = Math.round(inBedMin > 0 ? inBedMin : (endTs - startTs) / 60000);
    const stages: SleepStage[] = [];
    for (const level of ['deep', 'light', 'rem', 'wake'] as const) {
      const mins = stageMin.get(level);
      if (mins) stages.push({ level, minutes: Math.round(mins) });
    }
    nights.push({
      date,
      start: new Date(startTs).toISOString(),
      end: new Date(endTs).toISOString(),
      minutesAsleep: Math.round(asleep),
      timeInBed,
      efficiency: timeInBed > 0 ? Math.round((asleep / timeInBed) * 100) : undefined,
      stages,
    });
  }
  nights.sort((a, b) => (a.date < b.date ? -1 : 1));
  return nights;
}

function pickHrv(day: DayAgg, night: SleepNight | undefined): number | undefined {
  if (!day.hrv.length) return undefined;
  const sorted = [...day.hrv].sort((a, b) => a.ts - b.ts);
  const MORNING_END = 10 * 60; // 00:00–10:00 window
  // 1) first morning reading inside the sleep window (watch-on-wrist asleep)
  if (night) {
    const s = Date.parse(night.start);
    const e = Date.parse(night.end);
    const inWindow = sorted.filter(
      (r) => r.minutesOfDay < MORNING_END && r.ts >= s && r.ts <= e,
    );
    if (inWindow.length) return inWindow[0].value;
  }
  // 2) first morning reading of the day
  const morning = sorted.filter((r) => r.minutesOfDay < MORNING_END);
  if (morning.length) return morning[0].value;
  // 3) fallback: daily average
  return mean(sorted.map((r) => r.value));
}

function buildDaily(agg: Agg, nightsByDate: Map<string, SleepNight>): DailyMetrics[] {
  const out: DailyMetrics[] = [];
  const dates = [...agg.days.keys()].sort();
  for (const date of dates) {
    const d = agg.days.get(date)!;
    const m: DailyMetrics = { date };
    if (d.steps > 0) m.steps = Math.round(d.steps);
    if (d.activeCalories > 0) m.activeCalories = Math.round(d.activeCalories);
    if (d.restingHR.length) m.restingHR = r1(mean(d.restingHR));
    if (d.spo2.length) m.spo2 = r1(mean(d.spo2));
    if (d.respRate.length) m.respiratoryRate = r1(mean(d.respRate));
    if (d.vo2max) m.vo2max = r1(d.vo2max.value);
    if (d.weight) m.weightKg = r2(d.weight.kg);
    if (d.bodyFat) m.bodyFatPct = r1(d.bodyFat.pct);
    const hrv = pickHrv(d, nightsByDate.get(date));
    if (hrv !== undefined) {
      m.hrv = r1(hrv);
      m.hrvType = 'sdnn';
    }
    out.push(m);
  }
  return out;
}
