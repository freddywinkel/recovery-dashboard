/**
 * recovery.test.mjs — deterministic tests for src/lib/recovery.ts
 *
 * Run from the project root (recovery-dashboard/):
 *
 *     node --experimental-strip-types src/lib/recovery.test.mjs
 *
 * On Node >= 23.6 (incl. Node 24, verified on v24.15.0) type stripping is on
 * by default, so plain `node src/lib/recovery.test.mjs` works too; the flag
 * above is the canonical command because it also works on Node 22.6+.
 */
import assert from 'node:assert/strict';
import { computeRecovery, summarizeTrend } from './recovery.ts';

// ---------------------------------------------------------------------------
// Synthetic dataset: 20 days.
//   days 1–10 : hrv 40ms stable, rhr 65 stable, sleep 420 min
//   days 11–20: hrv declining 38 -> 22, rhr rising 66 -> 76, sleep 300 min
// ---------------------------------------------------------------------------
function buildDataset() {
  const daily = [];
  for (let i = 0; i < 20; i++) {
    const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10); // 2025-01-01 + i
    let hrv, restingHR, sleepMinutes;
    if (i < 10) {
      hrv = 40;
      restingHR = 65;
      sleepMinutes = 420;
    } else {
      const k = i - 10; // 0..9
      hrv = Math.round((38 - (k * 16) / 9) * 100) / 100; // 38 -> 22
      restingHR = Math.round((66 + (k * 10) / 9) * 100) / 100; // 66 -> 76
      sleepMinutes = 300;
    }
    daily.push({ date, hrv, restingHR, sleepMinutes });
  }
  return {
    source: 'demo',
    displayName: 'Synthetic',
    dateRange: { start: '2025-01-01', end: '2025-01-20' },
    daily,
    nights: [],
    workouts: [],
    markers: [],
  };
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok   - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

const report = computeRecovery(buildDataset());

// --- Shape -----------------------------------------------------------------
test('emits one RecoveryDay per input day', () => {
  assert.equal(report.days.length, 20);
  assert.equal(report.days[0].date, '2025-01-01');
  assert.equal(report.days[19].date, '2025-01-20');
  assert.equal(report.latest.date, '2025-01-20');
  assert.equal(report.baselineWindow, 14);
});

// --- Last day: heavy strain -> low score ------------------------------------
test('last day zone is red or amber with score < 45', () => {
  const last = report.days[19];
  assert.ok(last.zone === 'red' || last.zone === 'amber', `zone=${last.zone}`);
  assert.ok(last.score < 45, `score=${last.score}`);
});

// --- Calibration notes on early days ----------------------------------------
test('first 5+ days produce a calibration note (insufficient baseline)', () => {
  // Days 1..5 have 0,1,2,3,4 baseline days -> all below the 5-day threshold.
  assert.ok(
    report.notes.some((n) => /calibrat/i.test(n)),
    `notes=${JSON.stringify(report.notes)}`,
  );
  // The very first day has no baseline at all: hrv/rhr components absent.
  const d1 = report.days[0];
  assert.equal(d1.hrvBaseline, undefined);
  assert.equal(d1.rhrBaseline, undefined);
  assert.equal(d1.components.hrv, undefined);
  assert.equal(d1.components.rhr, undefined);
  assert.equal(typeof d1.components.sleep, 'number'); // sleep needs no baseline
});

// --- Zones flip correctly as strain builds ----------------------------------
test('zones flip: early green/amber, degraded late, monotonic-ish decline', () => {
  assert.equal(report.days[0].zone, 'green'); // sleep-only score: 0.5*87.5+0.5*87.5 -> 88
  assert.ok(report.days[0].score > report.days[19].score);
  assert.ok(report.days[9].score > report.days[19].score, 'stable period beats strained period');
  // Second-half scores should all be worse than the stable-period plateau.
  const plateau = report.days[5].score;
  for (const d of report.days.slice(11)) {
    assert.ok(d.score < plateau, `${d.date}: ${d.score} !< ${plateau}`);
  }
});

// --- Component math spot checks ---------------------------------------------
test('component formulas match spec (day 11 vs 10-day baseline)', () => {
  const d11 = report.days[10]; // first strained day; baseline pool = days 1..10
  assert.equal(d11.hrvBaseline, 40);
  assert.equal(d11.rhrBaseline, 65);
  // hrv 38/40 = 0.95 -> 50 - 4.5 = 45.5
  assert.equal(d11.components.hrv, 45.5);
  // rhr 66/65 = 1.01538 -> 50 - 1.38 = 48.6
  assert.equal(d11.components.rhr, 48.6);
  // sleep debt: 480 - 300 = 180
  assert.equal(d11.sleepDebtMin, 180);
  // stable days have zero debt
  assert.equal(report.days[4].sleepDebtMin, 60); // 480 - 420
});

// --- Global notes ------------------------------------------------------------
test('notes include HRV trend and RHR rising observations', () => {
  assert.ok(report.notes.some((n) => /HRV trend: -\d+%/.test(n)), JSON.stringify(report.notes));
  assert.ok(report.notes.some((n) => /RHR rising \+\d+(\.\d+)? bpm/.test(n)), JSON.stringify(report.notes));
});

// --- Custom options ----------------------------------------------------------
test('baselineWindow and sleepNeedMin options are honored', () => {
  const r7 = computeRecovery(buildDataset(), { baselineWindow: 7, sleepNeedMin: 420 });
  assert.equal(r7.baselineWindow, 7);
  // With sleepNeed = 420 the stable days meet the need exactly -> debt 0.
  assert.equal(r7.days[4].sleepDebtMin, 0);
  // Window 7: day 8 baseline pool = days 1..7 (all hrv 40).
  assert.equal(r7.days[7].hrvBaseline, 40);
});

// --- summarizeTrend ----------------------------------------------------------
test('summarizeTrend: first/last/deltaPct, gaps ignored, null on empty', () => {
  assert.deepEqual(summarizeTrend([40, 40, 30]), { first: 40, last: 30, deltaPct: -25 });
  assert.deepEqual(summarizeTrend([undefined, 40, undefined, 44]), {
    first: 40,
    last: 44,
    deltaPct: 10,
  });
  assert.equal(summarizeTrend([]), null);
  assert.equal(summarizeTrend([undefined, undefined]), null);
  assert.deepEqual(summarizeTrend([7]), { first: 7, last: 7, deltaPct: 0 });
  assert.deepEqual(summarizeTrend([0, 5]), { first: 0, last: 5, deltaPct: 0 }); // no /0
});

// --- Edge: sparse HRV (every 3rd day) ----------------------------------------
test('sparse HRV: hrv component only where value + baseline exist', () => {
  const daily = [];
  for (let i = 0; i < 14; i++) {
    daily.push({
      date: new Date(Date.UTC(2025, 2, 1 + i)).toISOString().slice(0, 10),
      restingHR: 60,
      sleepMinutes: 480,
      ...(i % 3 === 0 ? { hrv: 50 } : {}),
    });
  }
  const r = computeRecovery({
    source: 'demo', displayName: 'Sparse',
    dateRange: { start: '2025-03-01', end: '2025-03-14' },
    daily, nights: [], workouts: [], markers: [],
  });
  assert.equal(r.days.length, 14);
  assert.equal(r.days[1].components.hrv, undefined); // no hrv value that day
  assert.equal(r.days[3].components.hrv, 50); // hrv 50 vs baseline 50 -> ratio 1
  assert.ok(!r.notes.some((n) => /No HRV data/.test(n)));
});

// --- Edge: single-night dataset ----------------------------------------------
test('single-night dataset: one sleep-only day + calibration note', () => {
  const r = computeRecovery({
    source: 'demo', displayName: 'OneNight',
    dateRange: { start: '2025-04-01', end: '2025-04-01' },
    daily: [{ date: '2025-04-01', sleepMinutes: 420 }],
    nights: [], workouts: [], markers: [],
  });
  assert.equal(r.days.length, 1);
  assert.deepEqual(r.days[0].components, { sleep: 87.5 });
  assert.equal(r.days[0].score, 88); // renormalized to sleep-only weight
  assert.equal(r.days[0].zone, 'green');
  assert.ok(r.notes.some((n) => /calibrat/i.test(n)));
  assert.ok(r.notes.some((n) => /No HRV data in source/.test(n)));
});

// --- Edge: missing days / empty inputs ---------------------------------------
test('days with no metrics are skipped; empty dataset yields empty report', () => {
  const r = computeRecovery({
    source: 'demo', displayName: 'Gappy',
    dateRange: { start: '2025-05-01', end: '2025-05-03' },
    daily: [
      { date: '2025-05-01', hrv: 40, restingHR: 65, sleepMinutes: 480 },
      { date: '2025-05-02' }, // no data at all
      { date: '2025-05-03', restingHR: 64 },
    ],
    nights: [], workouts: [], markers: [],
  });
  assert.deepEqual(r.days.map((d) => d.date), ['2025-05-01', '2025-05-03']);

  const empty = computeRecovery({
    source: 'demo', displayName: 'Empty',
    dateRange: { start: '2025-05-01', end: '2025-05-01' },
    daily: [], nights: [], workouts: [], markers: [],
  });
  assert.deepEqual(empty.days, []);
  assert.equal(empty.latest, undefined);
});

// --- Edge: invalid values are treated as missing ------------------------------
test('NaN / negative / zero measurements are ignored, not scored', () => {
  const r = computeRecovery({
    source: 'demo', displayName: 'Dirty',
    dateRange: { start: '2025-06-01', end: '2025-06-06' },
    daily: [
      { date: '2025-06-01', hrv: NaN, restingHR: -5, sleepMinutes: 480 },
      { date: '2025-06-02', hrv: 40, restingHR: 65, sleepMinutes: 480 },
      { date: '2025-06-03', hrv: 0, restingHR: 65, sleepMinutes: 480 },
      { date: '2025-06-04', hrv: 42, restingHR: Infinity, sleepMinutes: 480 },
      { date: '2025-06-05', hrv: 41, restingHR: 66, sleepMinutes: 480 },
      { date: '2025-06-06', hrv: 40, restingHR: 65, sleepMinutes: 480 },
    ],
    nights: [], workouts: [], markers: [],
  });
  const last = r.days[r.days.length - 1];
  // NaN day-1 hrv must not poison the baseline; day 6 baseline hrv = median(40,42,41) = 41.
  assert.equal(last.hrvBaseline, 41);
  assert.ok(Number.isFinite(last.components.hrv));
  assert.ok(Number.isFinite(last.score));
});

console.log(`\n${passed} tests passed`);
