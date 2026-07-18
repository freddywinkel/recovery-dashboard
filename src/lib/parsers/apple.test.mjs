/**
 * apple.test.mjs — Node test for src/lib/parsers/apple.ts.
 *
 * Run from the recovery-dashboard root (Node 24; type stripping is built in):
 *   node src/lib/parsers/apple.test.mjs
 * or equivalently:
 *   node --experimental-strip-types src/lib/parsers/apple.test.mjs
 *
 * Parses fixtures/apple-export-sample.xml in string mode, ArrayBuffer mode and
 * Blob mode, prints the resulting daily/nights/workouts JSON, and asserts the
 * aggregation contract (3 days, sleep totals, summed steps, HRV selection…).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isAppleHealthExport, parseAppleHealthExport } from './apple.ts';

const here = dirname(fileURLToPath(import.meta.url));
const xml = readFileSync(join(here, 'fixtures', 'apple-export-sample.xml'), 'utf8');

let failures = 0;
function assert(cond, msg) {
  if (cond) console.log(`  ok   ${msg}`);
  else {
    failures++;
    console.error(`  FAIL ${msg}`);
  }
}
const approx = (a, b, eps = 0.05) => typeof a === 'number' && Math.abs(a - b) <= eps;

// ---------------------------------------------------------------------------
console.log('\n[1] isAppleHealthExport detection');
assert(isAppleHealthExport('export.xml', ''), 'matches bare export.xml path');
assert(
  isAppleHealthExport('apple_health_export/export.xml', ''),
  'matches apple_health_export/export.xml path',
);
assert(
  isAppleHealthExport('random-name.xml', xml.slice(0, 500)),
  'matches <?xml + HealthData head sniff',
);
assert(!isAppleHealthExport('fitbit.csv', 'date,steps'), 'rejects a CSV');
assert(
  !isAppleHealthExport('data.xml', '<?xml version="1.0"?><OtherRoot/>'),
  'rejects non-HealthData xml',
);

// ---------------------------------------------------------------------------
console.log('\n[2] parse (string mode)');
const ds = await parseAppleHealthExport(xml);

assert(ds.source === 'apple-health', `source is apple-health (got ${ds.source})`);
assert(ds.displayName === 'Apple Health', `displayName is "Apple Health"`);
assert(Array.isArray(ds.markers) && ds.markers.length === 0, 'markers left empty');
assert(ds.dateRange.start === '2024-03-01' && ds.dateRange.end === '2024-03-03',
  `dateRange 2024-03-01..2024-03-03 (got ${ds.dateRange.start}..${ds.dateRange.end})`);
assert(ds.timezone === 'UTC-08:00', `timezone derived from offset (got ${ds.timezone})`);

console.log('\nDaily metrics:');
console.log(JSON.stringify(ds.daily, null, 2));
assert(ds.daily.length === 3, `3 days (got ${ds.daily.length})`);
const [d1, d2, d3] = ds.daily;
assert(d1.date === '2024-03-01' && d2.date === '2024-03-02' && d3.date === '2024-03-03',
  'days sorted ascending');

// steps summed
assert(d1.steps === 6734, `day1 steps summed 3000+2500+1234=6734 (got ${d1.steps})`);
assert(d2.steps === 10000, `day2 steps 10000 (got ${d2.steps})`);
assert(d3.steps === 500, `day3 steps 500 (got ${d3.steps})`);

// HRV: sleep-window first reading > first morning reading > daily average
assert(approx(d1.hrv, 48.5) && d1.hrvType === 'sdnn',
  `day1 hrv = in-sleep-window 48.5 (got ${d1.hrv}, ${d1.hrvType})`);
assert(approx(d2.hrv, 55.1),
  `day2 hrv prefers sleep-window 55.1 over later-morning 58.2 (got ${d2.hrv})`);
assert(approx(d3.hrv, 63),
  `day3 hrv falls back to daily average 63 (got ${d3.hrv})`);

// other daily metrics
assert(d1.restingHR === 55 && d3.restingHR === 55, 'restingHR means (54+56)/2=55, (53+57)/2=55');
assert(d1.activeCalories === 450 && d2.activeCalories === 600 && d3.activeCalories === 120,
  'activeCalories sums');
assert(approx(d1.vo2max, 42.5) && approx(d2.vo2max, 43.1) && d3.vo2max === undefined,
  'vo2max latest per day (day2 43.1 beats 42.8; day3 absent)');
assert(approx(d1.weightKg, 69.99, 0.01), `day1 weight 154.3 lb -> ~69.99 kg (got ${d1.weightKg})`);
assert(approx(d2.weightKg, 70.2), 'day2 weight already kg');
assert(approx(d1.bodyFatPct, 18.2) && approx(d2.bodyFatPct, 18.1), 'bodyFat fraction -> percent');
assert(approx(d1.spo2, 97.5) && approx(d2.spo2, 96), 'spo2 fraction -> percent mean');
assert(approx(d1.respiratoryRate, 14) && approx(d2.respiratoryRate, 14), 'respiratoryRate mean');

// ---------------------------------------------------------------------------
console.log('\nSleep nights:');
console.log(JSON.stringify(ds.nights, null, 2));
assert(ds.nights.length === 3, `3 nights (got ${ds.nights.length})`);
const [n1, n2, n3] = ds.nights;
assert(n1.date === '2024-03-01' && n2.date === '2024-03-02' && n3.date === '2024-03-03',
  'nights anchored on morning dates');

assert(n2.minutesAsleep === 405, `night2 asleep 90+90+80+60+85=405 (got ${n2.minutesAsleep})`);
assert(n2.timeInBed === 460, `night2 timeInBed 460 (got ${n2.timeInBed})`);
assert(n2.efficiency === 88, `night2 efficiency 88 (got ${n2.efficiency})`);
const st = Object.fromEntries(n2.stages.map((s) => [s.level, s.minutes]));
assert(st.deep === 90 && st.light === 255 && st.rem === 60 && st.wake === 20,
  `night2 stages deep90/light255/rem60/wake20 (got ${JSON.stringify(st)})`);
assert(n2.start === '2024-03-02T07:10:00.000Z' && n2.end === '2024-03-02T14:50:00.000Z',
  'night2 start/end ISO instants');

assert(n1.minutesAsleep === 390 && n1.timeInBed === 430,
  `night1 asleep 390 / inBed 430, asleepUnspecified -> light (got ${n1.minutesAsleep}/${n1.timeInBed})`);
assert(n1.stages.length === 1 && n1.stages[0].level === 'light' && n1.stages[0].minutes === 390,
  'night1 single light stage');
assert(n3.minutesAsleep === 440 && n3.timeInBed === 470,
  `night3 asleep 440 / inBed 470 (got ${n3.minutesAsleep}/${n3.timeInBed})`);

// duplicate third-party sleep sources filtered out: if "Sleep Cycle" had been
// merged in, night2 asleep would be 405+240=645 and night1 390+300=690
assert(ds.nights.every((n) => n.minutesAsleep < 500), 'Sleep Cycle duplicates excluded');

// ---------------------------------------------------------------------------
console.log('\nWorkouts:');
console.log(JSON.stringify(ds.workouts, null, 2));
assert(ds.workouts.length === 1, `1 workout (got ${ds.workouts.length})`);
const w = ds.workouts[0];
assert(w.type === 'Running', `workout type prettified to "Running" (got ${w.type})`);
assert(w.date === '2024-03-02' && w.minutes === 32.5, `workout date/minutes (got ${w.date}/${w.minutes})`);
assert(w.calories === 320 && approx(w.distanceKm, 5.2), 'workout calories/distanceKm');

// ---------------------------------------------------------------------------
console.log('\n[3] streaming modes (ArrayBuffer / Blob) match string mode');
const bytes = new TextEncoder().encode(xml);
const dsBuf = await parseAppleHealthExport(bytes.buffer);
const dsBlob = await parseAppleHealthExport(new Blob([xml], { type: 'text/xml' }));
assert(JSON.stringify(dsBuf) === JSON.stringify(ds), 'ArrayBuffer mode identical');
assert(JSON.stringify(dsBlob) === JSON.stringify(ds), 'Blob stream mode identical');

// chunk-boundary stress: re-feed the document in tiny 37-byte slices through a
// Blob whose stream we control, so Record/Workout tags are split mid-name.
const tiny = new Blob([xml]);
const origStream = tiny.stream.bind(tiny);
tiny.stream = () => {
  const reader = origStream().getReader();
  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) return controller.close();
      for (let i = 0; i < value.length; i += 37) controller.enqueue(value.subarray(i, i + 37));
    },
  });
};
const dsTiny = await parseAppleHealthExport(tiny);
assert(JSON.stringify(dsTiny) === JSON.stringify(ds), 'tiny-chunk stream identical');

// ---------------------------------------------------------------------------
console.log(failures === 0 ? '\nALL ASSERTIONS PASSED' : `\n${failures} ASSERTION(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
