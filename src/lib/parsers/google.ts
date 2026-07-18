/**
 * Google Health (Fitbit) Takeout ZIP parser.
 *
 * Turns a "Google Health" Takeout export (Takeout/Google Health/...) into the
 * shared HealthDataset shape, entirely client-side via jszip (browser + node).
 *
 * Covered inputs (all optional; parser degrades gracefully when a file is absent):
 *   Global Export Data/sleep-*.json                        -> nights[] + daily.sleepMinutes + nap markers
 *   Global Export Data/resting_heart_rate-*.json           -> daily.restingHR (zero values skipped)
 *   Global Export Data/exercise-*.json                     -> workouts[]
 *   Global Export Data/steps-*.json                        -> daily.steps (preferred over CSV, canonical Fitbit merge)
 *   Global Export Data/calories-*.json                     -> daily.activeCalories fallback (total burn)
 *   Heart Rate Variability/Daily Heart Rate Variability Summary - *.csv -> daily.hrv (rmssd)
 *   Heart Rate Variability/Daily Respiratory Rate Summary - *.csv       -> daily.respiratoryRate
 *   Sleep Score/sleep_score.csv                            -> night.score/restingHR + daily.sleepScore
 *   Oxygen Saturation (SpO2)/Daily SpO2 - *.csv            -> daily.spo2
 *   Active Zone Minutes (AZM)/Active Zone Minutes - *.csv  -> daily.azm
 *   Physical Activity_GoogleData/steps_YYYY-MM-01.csv      -> daily.steps (tracker-preferred dedupe)
 *   Physical Activity_GoogleData/active_energy_burned_*.csv-> daily.activeCalories (preferred, true active kcal)
 *   Physical Activity_GoogleData/weight.csv                -> daily.weightKg (grams->kg, 120s dupes removed)
 *   Physical Activity_GoogleData/body_fat_*.csv            -> daily.bodyFatPct
 *   Physical Activity_GoogleData/vo2_max.csv               -> daily.vo2max
 *   Your Profile/Profile.csv                               -> displayName (first name), timezone
 *
 * Intraday series intentionally NOT parsed (too granular for the dashboard):
 * heart_rate-*, distance-*, lightly/moderately/very_active_minutes-*,
 * estimated_oxygen_variation-*, Minute SpO2, HRV details/histograms.
 */
import JSZip from 'jszip';
import type {
  DailyMetrics,
  HealthDataset,
  Marker,
  SleepNight,
  SleepStage,
  Workout,
} from '../types.ts';

/* ------------------------------------------------------------------ */
/* Detection                                                           */
/* ------------------------------------------------------------------ */

/** True when the zip entry list looks like a Google Health takeout. */
export function isGoogleHealthZip(entries: string[]): boolean {
  return entries.some((e) => e.startsWith('Takeout/Google Health/'));
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const r0 = (v: number) => Math.round(v);

/** "MM/DD/YY HH:mm:ss" (Fitbit export) -> "YYYY-MM-DD". Also accepts 4-digit years. */
function fitbitDate(s: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s.trim());
  if (!m) return null;
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  const mm = String(m[1]).padStart(2, '0');
  const dd = String(m[2]).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

/** ISO-ish timestamp -> "YYYY-MM-DD" (first 10 chars). */
const isoDate = (s: string) => (s && s.length >= 10 ? s.slice(0, 10) : null);

/** Minimal CSV -> array of header-keyed records. Handles CRLF; assumes no quoted commas. */
function csvObjects(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',');
    const row: Record<string, string> = {};
    for (let c = 0; c < header.length; c++) row[header[c]] = (cells[c] ?? '').trim();
    out.push(row);
  }
  return out;
}

function num(v: string | undefined | null): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtNap(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `Nap ${h}h ${m}m` : `Nap ${m} min`;
}

/* ------------------------------------------------------------------ */
/* Raw Fitbit shapes (only fields we read)                             */
/* ------------------------------------------------------------------ */

interface FitbitSleepLog {
  logId: number;
  dateOfSleep: string;
  startTime: string;
  endTime: string;
  duration: number;
  minutesAsleep: number;
  timeInBed: number;
  efficiency?: number;
  type: string; // "stages" | "classic"
  mainSleep?: boolean;
  levels?: { summary?: Record<string, { minutes?: number }> };
}

interface FitbitExercise {
  logId: number;
  activityName: string;
  startTime: string; // "MM/DD/YY HH:mm:ss"
  duration: number; // ms
  calories?: number;
  averageHeartRate?: number;
  distance?: number;
  distanceUnit?: string;
}

/* ------------------------------------------------------------------ */
/* Main parser                                                         */
/* ------------------------------------------------------------------ */

export async function parseGoogleHealthZip(file: File | Blob | ArrayBuffer): Promise<HealthDataset> {
  const zip = await JSZip.loadAsync(file);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);

  // Resolve the ".../Google Health/" root prefix (tolerant of re-zipped exports).
  let root = 'Takeout/Google Health/';
  if (!names.some((n) => n.startsWith(root))) {
    const hit = names.find((n) => n.includes('Google Health/'));
    if (!hit) throw new Error('Not a Google Health takeout zip: no "Google Health/" folder found');
    root = hit.slice(0, hit.indexOf('Google Health/') + 'Google Health/'.length);
  }

  const readText = async (rel: string): Promise<string | null> => {
    const f = zip.file(root + rel);
    return f ? f.async('string') : null;
  };

  /** Files directly under `relDir` whose basename matches `re`. */
  const listFiles = (relDir: string, re: RegExp): string[] => {
    const dir = root + relDir;
    return names.filter((n) => {
      if (!n.startsWith(dir)) return false;
      const base = n.slice(dir.length);
      return base.length > 0 && !base.includes('/') && re.test(base);
    });
  };

  const readJsonFiles = async <T>(files: string[]): Promise<T[]> => {
    const out: T[] = [];
    for (const f of files) {
      const text = await zip.file(f)?.async('string');
      if (!text) continue;
      try {
        const parsed = JSON.parse(text) as T | T[];
        if (Array.isArray(parsed)) out.push(...parsed);
        else out.push(parsed);
      } catch {
        // tolerate a malformed shard rather than failing the whole import
      }
    }
    return out;
  };

  const GED = 'Global Export Data/';
  const PA = 'Physical Activity_GoogleData/';
  const HRV = 'Heart Rate Variability/';
  const SPO2 = 'Oxygen Saturation (SpO2)/';
  const SCORE = 'Sleep Score/';
  const AZM = 'Active Zone Minutes (AZM)/';

  /** Merged daily rows keyed by YYYY-MM-DD. */
  const daily = new Map<string, DailyMetrics>();
  const row = (date: string | null): DailyMetrics | null => {
    if (!date) return null;
    let d = daily.get(date);
    if (!d) {
      d = { date };
      daily.set(date, d);
    }
    return d;
  };

  const markers: Marker[] = [];

  /* ---------------- Profile: displayName + timezone ---------------- */
  let displayName = 'Google Health User';
  let timezone: string | undefined;
  const profileText = await readText('Your Profile/Profile.csv');
  if (profileText) {
    const p = csvObjects(profileText)[0];
    if (p) {
      displayName = p.first_name || p.display_name || p.full_name || displayName;
      timezone = p.timezone && p.timezone !== 'null' ? p.timezone : undefined;
    }
  }

  /* ---------------- Sleep -> nights + naps ---------------- */
  const sleepLogs = await readJsonFiles<FitbitSleepLog>(listFiles(GED, /^sleep-.*\.json$/i));
  const logsByDate = new Map<string, FitbitSleepLog[]>();
  for (const l of sleepLogs) {
    if (!l || !l.dateOfSleep) continue;
    const arr = logsByDate.get(l.dateOfSleep) ?? [];
    arr.push(l);
    logsByDate.set(l.dateOfSleep, arr);
  }

  const nights: SleepNight[] = [];
  const nightByLogId = new Map<number, SleepNight>();
  const nightByDate = new Map<string, SleepNight>();
  const stageOrder: SleepStage['level'][] = ['deep', 'light', 'rem', 'wake'];

  for (const [date, logs] of [...logsByDate.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    // Main night: longest "stages" log; fall back to the longest log of any type.
    const staged = logs.filter((l) => l.type === 'stages');
    const pickLongest = (a: FitbitSleepLog, b: FitbitSleepLog) =>
      (b.minutesAsleep || 0) - (a.minutesAsleep || 0);
    const main = (staged.length ? [...staged].sort(pickLongest) : [...logs].sort(pickLongest))[0];
    if (!main) continue;

    const summary = main.levels?.summary ?? {};
    const stages: SleepStage[] = stageOrder
      .filter((lvl) => summary[lvl]?.minutes != null)
      .map((lvl) => ({ level: lvl, minutes: r0(summary[lvl]!.minutes!) }));

    const night: SleepNight = {
      date,
      start: main.startTime,
      end: main.endTime,
      minutesAsleep: main.minutesAsleep ?? 0,
      timeInBed: main.timeInBed ?? 0,
      ...(main.efficiency != null ? { efficiency: main.efficiency } : {}),
      stages,
    };
    nights.push(night);
    nightByLogId.set(main.logId, night);
    nightByDate.set(date, night);

    const d = row(date);
    if (d) d.sleepMinutes = main.minutesAsleep ?? 0;

    // Remaining logs long enough to matter become nap markers.
    for (const l of logs) {
      if (l === main) continue;
      if ((l.minutesAsleep || 0) > 30) {
        markers.push({ date, label: fmtNap(r0(l.minutesAsleep)), kind: 'info' });
      }
    }
  }

  /* ---------------- Sleep score CSV -> night.score / daily.sleepScore ---------------- */
  const scoreText = await readText(SCORE + 'sleep_score.csv');
  if (scoreText) {
    for (const r of csvObjects(scoreText)) {
      const score = num(r.overall_score);
      if (score == null) continue;
      const logId = num(r.sleep_log_entry_id);
      const wakeDate = isoDate(r.timestamp ?? '');
      const night =
        (logId != null ? nightByLogId.get(logId) : undefined) ??
        (wakeDate ? nightByDate.get(wakeDate) : undefined);
      if (!night) continue;
      night.score = r0(score);
      const rhr = num(r.resting_heart_rate);
      if (rhr != null && rhr > 0) night.restingHR = r0(rhr);
      const d = row(night.date);
      if (d) d.sleepScore = r0(score);
    }
  }

  /* ---------------- Resting heart rate (skip zeros) ---------------- */
  const rhrEntries = await readJsonFiles<{ dateTime: string; value: { value: number } }>(
    listFiles(GED, /^resting_heart_rate-.*\.json$/i),
  );
  for (const e of rhrEntries) {
    const date = fitbitDate(e.dateTime);
    const v = e.value?.value;
    if (!date || v == null || v <= 0) continue;
    const d = row(date);
    if (d) d.restingHR = r1(v);
  }

  /* ---------------- Steps: Global Export JSON (canonical) ---------------- */
  const stepsJson = await readJsonFiles<{ dateTime: string; value: string }>(
    listFiles(GED, /^steps-.*\.json$/i),
  );
  const stepsFromJson = new Map<string, number>();
  for (const e of stepsJson) {
    const date = fitbitDate(e.dateTime);
    const v = Number(e.value);
    if (!date || !Number.isFinite(v)) continue;
    stepsFromJson.set(date, (stepsFromJson.get(date) ?? 0) + v);
  }

  /* ---------------- Steps: Physical Activity CSV (tracker preferred) ---------------- */
  // A day can contain phone (Health Kit) + tracker (e.g. "Charge 6") + "Fitbit App"
  // rows; phone rows duplicate tracker data, so when non-phone rows exist for a
  // date we keep only those, otherwise we keep the genuine phone-only totals.
  const stepsCsvFiles = listFiles(PA, /^steps_\d{4}-\d{2}-\d{2}\.csv$/i);
  const stepsFromCsv = new Map<string, number>();
  for (const f of stepsCsvFiles) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    const phone = new Map<string, number>();
    const tracker = new Map<string, number>();
    for (const r of csvObjects(text)) {
      const date = isoDate(r.timestamp ?? '');
      const v = num(r.steps);
      if (!date || v == null) continue;
      const isPhone = /phone/i.test(r['data source'] ?? '');
      const map = isPhone ? phone : tracker;
      map.set(date, (map.get(date) ?? 0) + v);
    }
    for (const date of new Set([...phone.keys(), ...tracker.keys()])) {
      const t = tracker.get(date);
      stepsFromCsv.set(date, t != null && t > 0 ? t : phone.get(date) ?? 0);
    }
  }

  const stepDates = new Set([...stepsFromJson.keys(), ...stepsFromCsv.keys()]);
  for (const date of stepDates) {
    const v = stepsFromJson.get(date) ?? stepsFromCsv.get(date);
    if (v == null || v <= 0) continue;
    const d = row(date);
    if (d) {
      d.steps = r0(v);
      if (v > 30000) markers.push({ date, label: `${r0(v).toLocaleString('en-US')} steps`, kind: 'info' });
    }
  }

  /* ---------------- Calories: active energy CSV (preferred), GED total (fallback) ---------------- */
  const activeEnergyFiles = listFiles(PA, /^active_energy_burned_\d{4}-\d{2}-\d{2}\.csv$/i);
  const activeCal = new Map<string, number>();
  for (const f of activeEnergyFiles) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    for (const r of csvObjects(text)) {
      const date = isoDate(r.timestamp ?? '');
      const v = num(r.Kilocalories);
      if (!date || v == null) continue;
      activeCal.set(date, (activeCal.get(date) ?? 0) + v);
    }
  }
  const calJson = await readJsonFiles<{ dateTime: string; value: string }>(
    listFiles(GED, /^calories-.*\.json$/i),
  );
  const totalCal = new Map<string, number>();
  for (const e of calJson) {
    const date = fitbitDate(e.dateTime);
    const v = Number(e.value);
    if (!date || !Number.isFinite(v)) continue;
    totalCal.set(date, (totalCal.get(date) ?? 0) + v);
  }
  for (const date of new Set([...activeCal.keys(), ...totalCal.keys()])) {
    const v = activeCal.get(date) ?? totalCal.get(date); // active kcal preferred over total burn
    if (v == null || v <= 0) continue;
    const d = row(date);
    if (d) d.activeCalories = r0(v);
  }

  /* ---------------- HRV (rmssd) + respiratory rate ---------------- */
  for (const f of listFiles(HRV, /^Daily Heart Rate Variability Summary - .*\.csv$/i)) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    for (const r of csvObjects(text)) {
      const date = isoDate(r.timestamp ?? '');
      const v = num(r.rmssd);
      if (!date || v == null) continue;
      const d = row(date);
      if (d) {
        d.hrv = r1(v);
        d.hrvType = 'rmssd';
      }
    }
  }
  for (const f of listFiles(HRV, /^Daily Respiratory Rate Summary - .*\.csv$/i)) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    for (const r of csvObjects(text)) {
      const date = isoDate(r.timestamp ?? '');
      const v = num(r.daily_respiratory_rate);
      if (!date || v == null) continue;
      const d = row(date);
      if (d) d.respiratoryRate = r1(v);
    }
  }

  /* ---------------- SpO2 ---------------- */
  for (const f of listFiles(SPO2, /^Daily SpO2 - .*\.csv$/i)) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    for (const r of csvObjects(text)) {
      const date = isoDate(r.timestamp ?? '');
      const v = num(r.average_value);
      if (!date || v == null) continue;
      const d = row(date);
      if (d) d.spo2 = r1(v);
    }
  }

  /* ---------------- Active Zone Minutes ---------------- */
  for (const f of listFiles(AZM, /^Active Zone Minutes - .*\.csv$/i)) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    const perDay = new Map<string, number>();
    for (const r of csvObjects(text)) {
      const date = isoDate(r.date_time ?? '');
      const v = num(r.total_minutes);
      if (!date || v == null) continue;
      perDay.set(date, (perDay.get(date) ?? 0) + v);
    }
    for (const [date, v] of perDay) {
      if (v <= 0) continue;
      const d = row(date);
      if (d) d.azm = r0(v);
    }
  }

  /* ---------------- Weight (grams -> kg, dedupe identical readings within 120s) ---------------- */
  const weightText = await readText(PA + 'weight.csv');
  if (weightText) {
    interface WRow {
      t: number;
      grams: number;
    }
    const readings: WRow[] = [];
    for (const r of csvObjects(weightText)) {
      const t = Date.parse(r.timestamp ?? '');
      const g = num(r['weight grams']);
      if (!Number.isFinite(t) || g == null || g <= 0) continue;
      readings.push({ t, grams: g });
    }
    readings.sort((a, b) => a.t - b.t);
    const kept: WRow[] = [];
    for (const r of readings) {
      const prev = kept[kept.length - 1];
      if (prev && prev.grams === r.grams && r.t - prev.t <= 120_000) continue; // scale triplicate
      kept.push(r);
    }
    const perDay = new Map<string, WRow>();
    for (const r of kept) perDay.set(new Date(r.t).toISOString().slice(0, 10), r); // latest wins
    for (const [date, w] of perDay) {
      const d = row(date);
      if (d) d.weightKg = r2(w.grams / 1000);
    }
  }

  /* ---------------- Body fat (latest per day) ---------------- */
  for (const f of listFiles(PA, /^body_fat_\d{4}-\d{2}-\d{2}\.csv$/i)) {
    const text = await zip.file(f)?.async('string');
    if (!text) continue;
    const perDay = new Map<string, { t: number; v: number }>();
    for (const r of csvObjects(text)) {
      const t = Date.parse(r.timestamp ?? '');
      const v = num(r['body fat percentage']);
      const date = isoDate(r.timestamp ?? '');
      if (!Number.isFinite(t) || v == null || !date) continue;
      const prev = perDay.get(date);
      if (!prev || t > prev.t) perDay.set(date, { t, v });
    }
    for (const [date, x] of perDay) {
      const d = row(date);
      if (d) d.bodyFatPct = r1(x.v);
    }
  }

  /* ---------------- VO2 max (latest per day) ---------------- */
  const vo2Text = await readText(PA + 'vo2_max.csv');
  if (vo2Text) {
    const perDay = new Map<string, { t: number; v: number }>();
    for (const r of csvObjects(vo2Text)) {
      const t = Date.parse(r.timestamp ?? '');
      const v = num(r['vo2 max value']);
      const date = isoDate(r.timestamp ?? '');
      if (!Number.isFinite(t) || v == null || !date) continue;
      const prev = perDay.get(date);
      if (!prev || t > prev.t) perDay.set(date, { t, v });
    }
    for (const [date, x] of perDay) {
      const d = row(date);
      if (d) d.vo2max = r1(x.v);
    }
  }

  /* ---------------- Workouts ---------------- */
  const exercises = await readJsonFiles<FitbitExercise>(listFiles(GED, /^exercise-.*\.json$/i));
  const seenLogs = new Set<number>();
  const workouts: Workout[] = [];
  for (const e of exercises) {
    if (!e || e.logId == null || seenLogs.has(e.logId)) continue;
    seenLogs.add(e.logId);
    const date = fitbitDate(e.startTime);
    if (!date || !e.activityName) continue;
    let distanceKm: number | undefined;
    if (e.distance != null && e.distance > 0) {
      const km = /mile/i.test(e.distanceUnit ?? '') ? e.distance * 1.60934 : e.distance;
      distanceKm = r2(km);
    }
    workouts.push({
      date,
      type: e.activityName,
      minutes: r0((e.duration ?? 0) / 60000),
      ...(e.calories != null ? { calories: r0(e.calories) } : {}),
      ...(e.averageHeartRate != null ? { avgHR: r0(e.averageHeartRate) } : {}),
      ...(distanceKm != null ? { distanceKm } : {}),
    });
  }
  workouts.sort((a, b) => a.date.localeCompare(b.date));

  /* ---------------- Assemble ---------------- */
  const dailyArr = [...daily.values()].sort((a, b) => a.date.localeCompare(b.date));
  const allDates = [
    ...dailyArr.map((d) => d.date),
    ...nights.map((n) => n.date),
    ...workouts.map((w) => w.date),
  ].sort();
  if (allDates.length === 0) throw new Error('Google Health zip contained no usable data');

  return {
    source: 'google-health',
    displayName,
    ...(timezone ? { timezone } : {}),
    dateRange: { start: allDates[0], end: allDates[allDates.length - 1] },
    daily: dailyArr,
    nights,
    workouts,
    markers: markers.sort((a, b) => a.date.localeCompare(b.date)),
  };
}
