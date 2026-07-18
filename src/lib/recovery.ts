import type { HealthDataset, RecoveryDay, RecoveryReport } from './types';

/**
 * recovery.ts — transparent, deterministic recovery engine.
 *
 * Design goals:
 *  - Every number in the output can be traced back to a simple formula (below).
 *  - No randomness, no external state, no clock access: the same dataset always
 *    produces the same report.
 *  - Graceful degradation: missing HRV / resting-HR / sleep inputs simply remove
 *    that component and renormalize the remaining weights.
 *
 * ----------------------------------------------------------------------------
 * ALGORITHM
 * ----------------------------------------------------------------------------
 * 1. BASLINES
 *    Days are processed in ascending date order. For the day at index `i`, the
 *    baseline pool is the previous `baselineWindow` (default 14) *entries* of
 *    `dataset.daily` (indices [i-window, i), so the scored day itself is always
 *    excluded). Entry-based (not calendar-based) so sparse/gappy data stays
 *    deterministic.
 *
 *      hrvBaseline = rolling median of valid `hrv` values in the pool
 *      rhrBaseline = rolling median of valid `restingHR` values in the pool
 *
 *    A day is considered "fully calibrated" once at least one component has
 *    >= 5 valid baseline days. Before that the RecoveryDay is still emitted
 *    (scored from whatever parts are available) and a global "Calibrating"
 *    note is added to the report.
 *
 * 2. COMPONENT SCORES (each clamped to 0–100, rounded to 0.1)
 *      hrvScore : ratio = hrv / hrvBaseline        -> 50 + 90 * (ratio - 1)
 *                 (ratio 1.0 -> 50, 1.33 -> ~80, 0.67 -> ~20)
 *      rhrScore : ratio = restingHR / rhrBaseline  -> 50 - 90 * (ratio - 1)   (inverted)
 *      sleepScore: 0.5 * min(100, lastNightMinutes / sleepNeedMin * 100)
 *                + 0.5 * min(100, trailing7Avg     / sleepNeedMin * 100)
 *                 (trailing7Avg = mean sleepMinutes over the current entry and
 *                  up to 6 previous entries, valid values only; sleepNeedMin
 *                  defaults to 480)
 *    A component is only computed when its inputs exist: hrv/rhr additionally
 *    require a baseline (>= 1 valid baseline value). sleep requires the day's
 *    sleepMinutes.
 *
 * 3. TOTAL SCORE
 *      score = round( weighted mean of present components ),
 *      weights: hrv 0.5, rhr 0.25, sleep 0.25 — renormalized over the
 *      components that are actually present.
 *      zone: score >= 67 'green' | 34–66 'amber' | < 34 'red'.
 *    Days with none of hrv/restingHR/sleepMinutes are skipped entirely.
 *    Days with inputs but no computable component (only possible on the very
 *    first day(s) before any baseline exists) are emitted with score 0 / 'red'
 *    and covered by the calibration note.
 *
 * 4. SLEEP DEBT
 *      sleepDebtMin = max(0, sleepNeedMin - sleepMinutes)  — that night only,
 *      no carry-over. Omitted when the day has no sleepMinutes.
 *
 * 5. NOTES (global, human-readable, report-level)
 *      - "Calibrating: ..." while early days have < 5 baseline days
 *      - "HRV trend: ±N% vs first half of period" (median of second half vs
 *        median of first half, when >= 10 valid HRV values)
 *      - "RHR rising +X bpm over period" / "RHR falling ..." (same halves
 *        comparison, when >= 10 valid resting-HR values and |delta| >= 0.5)
 *      - "No HRV data in source" when the dataset contains no HRV at all
 * ----------------------------------------------------------------------------
 */

const MIN_BASELINE_DAYS = 5;
const W_HRV = 0.5;
const W_RHR = 0.25;
const W_SLEEP = 0.25;

/** Clamp to 0–100 and round to one decimal for stable, comparable output. */
function clampScore(v: number): number {
  return Math.min(100, Math.max(0, Math.round(v * 10) / 10));
}

/** Round to one decimal. */
function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/** Valid positive physiological measurement (guards NaN/Infinity/0/negative). */
function isPositive(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/** Valid sleep duration (0 is allowed — a sleepless night scores 0). */
function isNonNegative(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

/** Median of a numeric array; undefined for an empty input. */
function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Arithmetic mean; undefined for an empty input. */
function mean(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function zoneFor(score: number): RecoveryDay['zone'] {
  return score >= 67 ? 'green' : score >= 34 ? 'amber' : 'red';
}

/**
 * Compute a per-day recovery report from a parsed health dataset.
 *
 * Reads ONLY `dataset.daily` (hrv, restingHR, sleepMinutes); nights, workouts
 * and markers are ignored by design — the parsers are expected to have folded
 * per-night sleep into DailyMetrics already. See file header for the full
 * algorithm specification.
 *
 * @param dataset parsed health dataset (see types.ts)
 * @param opts.baselineWindow rolling baseline length in entries, default 14;
 *        clamped to >= 1
 * @param opts.sleepNeedMin nightly sleep need in minutes, default 480;
 *        non-positive / non-finite values fall back to 480
 */
export function computeRecovery(
  dataset: HealthDataset,
  opts?: { baselineWindow?: number; sleepNeedMin?: number },
): RecoveryReport {
  const baselineWindow = Math.max(1, Math.floor(opts?.baselineWindow ?? 14));
  const sleepNeedMin =
    typeof opts?.sleepNeedMin === 'number' && Number.isFinite(opts.sleepNeedMin) && opts.sleepNeedMin > 0
      ? opts.sleepNeedMin
      : 480;

  // Ascending date order; input array is not mutated.
  const daily = [...(dataset.daily ?? [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const days: RecoveryDay[] = [];
  let calibratingDays = 0;

  for (let i = 0; i < daily.length; i++) {
    const d = daily[i];
    const hasHrv = isPositive(d.hrv);
    const hasRhr = isPositive(d.restingHR);
    const hasSleep = isNonNegative(d.sleepMinutes);

    // No inputs at all -> nothing to score; the day is omitted from the report.
    if (!hasHrv && !hasRhr && !hasSleep) continue;

    // --- 1. Baselines: rolling median over the PREVIOUS baselineWindow entries.
    const pool = daily.slice(Math.max(0, i - baselineWindow), i);
    const hrvBaseVals = pool.map((p) => p.hrv).filter(isPositive);
    const rhrBaseVals = pool.map((p) => p.restingHR).filter(isPositive);
    const hrvBaseline = median(hrvBaseVals);
    const rhrBaseline = median(rhrBaseVals);

    if (Math.max(hrvBaseVals.length, rhrBaseVals.length) < MIN_BASELINE_DAYS) {
      calibratingDays++;
    }

    // --- 2. Component scores.
    const components: RecoveryDay['components'] = {};
    let weightedSum = 0;
    let weightTotal = 0;

    if (hasHrv && hrvBaseline !== undefined && hrvBaseline > 0) {
      const ratio = d.hrv! / hrvBaseline;
      components.hrv = clampScore(50 + 90 * (ratio - 1));
      weightedSum += W_HRV * components.hrv;
      weightTotal += W_HRV;
    }

    if (hasRhr && rhrBaseline !== undefined && rhrBaseline > 0) {
      const ratio = d.restingHR! / rhrBaseline;
      components.rhr = clampScore(50 - 90 * (ratio - 1));
      weightedSum += W_RHR * components.rhr;
      weightTotal += W_RHR;
    }

    if (hasSleep) {
      const trailing = daily
        .slice(Math.max(0, i - 6), i + 1)
        .map((p) => p.sleepMinutes)
        .filter(isNonNegative);
      const trailing7Avg = mean(trailing) ?? d.sleepMinutes!;
      const lastNightPart = Math.min(100, (d.sleepMinutes! / sleepNeedMin) * 100);
      const trailingPart = Math.min(100, (trailing7Avg / sleepNeedMin) * 100);
      components.sleep = clampScore(0.5 * lastNightPart + 0.5 * trailingPart);
      weightedSum += W_SLEEP * components.sleep;
      weightTotal += W_SLEEP;
    }

    // --- 3. Weighted total, renormalized over present components.
    const score = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 0;

    const day: RecoveryDay = { date: d.date, score, zone: zoneFor(score), components };
    if (hasHrv) day.hrv = d.hrv;
    if (hrvBaseline !== undefined) day.hrvBaseline = round1(hrvBaseline);
    if (hasRhr) day.restingHR = d.restingHR;
    if (rhrBaseline !== undefined) day.rhrBaseline = round1(rhrBaseline);
    // --- 4. Sleep debt: that night only, no carry-over.
    if (hasSleep) day.sleepDebtMin = Math.max(0, Math.round(sleepNeedMin - d.sleepMinutes!));

    days.push(day);
  }

  // --- 5. Global notes.
  const notes: string[] = [];

  if (calibratingDays > 0) {
    notes.push(
      `Calibrating: only ${calibratingDays} baseline day(s) behind the earliest scored day(s) ` +
        `(fewer than ${MIN_BASELINE_DAYS}); early scores are provisional`,
    );
  }

  const hrvVals = daily.map((d) => d.hrv).filter(isPositive);
  if (hrvVals.length === 0) {
    notes.push('No HRV data in source');
  } else if (hrvVals.length >= 10) {
    const half = Math.floor(hrvVals.length / 2);
    const firstHalf = median(hrvVals.slice(0, half))!;
    const secondHalf = median(hrvVals.slice(hrvVals.length - half))!;
    const pct = firstHalf > 0 ? Math.round(((secondHalf - firstHalf) / firstHalf) * 100) : 0;
    notes.push(`HRV trend: ${pct >= 0 ? '+' : ''}${pct}% vs first half of period`);
  }

  const rhrVals = daily.map((d) => d.restingHR).filter(isPositive);
  if (rhrVals.length >= 10) {
    const half = Math.floor(rhrVals.length / 2);
    const firstHalf = median(rhrVals.slice(0, half))!;
    const secondHalf = median(rhrVals.slice(rhrVals.length - half))!;
    const delta = round1(secondHalf - firstHalf);
    if (Math.abs(delta) >= 0.5) {
      notes.push(`RHR ${delta > 0 ? 'rising' : 'falling'} ${delta > 0 ? '+' : ''}${delta} bpm over period`);
    }
  }

  return {
    days,
    latest: days.length > 0 ? days[days.length - 1] : undefined,
    baselineWindow,
    notes,
  };
}

/**
 * Summarize a series of (possibly missing) values as first / last / % change.
 * Undefined, non-numeric and non-finite entries are dropped BEFORE first/last
 * are taken, so leading/trailing gaps do not distort the result.
 *
 * @returns null when no valid values exist; otherwise
 *          { first, last, deltaPct } where deltaPct = (last - first) / first * 100
 *          (deltaPct is 0 when first === 0 to avoid division by zero).
 */
export function summarizeTrend(
  values: (number | undefined)[],
): { first: number; last: number; deltaPct: number } | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  const first = valid[0];
  const last = valid[valid.length - 1];
  const deltaPct = first === 0 ? 0 : ((last - first) / first) * 100;
  return { first, last, deltaPct };
}
