/**
 * Node smoke test for the Google Health (Fitbit) Takeout parser.
 *
 * Run from the project root (Node >= 24; .ts type-stripping is on by default,
 * no flags needed):
 *
 *     node src/lib/parsers/google.test.mjs
 *
 * It loads the real export at ../../../../takeout.zip (relative to this file),
 * runs parseGoogleHealthZip(), prints summary counts + spot values, and fails
 * with a non-zero exit code if any invariant breaks.
 */
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { parseGoogleHealthZip, isGoogleHealthZip } from './google.ts';

const ZIP_URL = new URL('../../../../takeout.zip', import.meta.url);

let failures = 0;
function check(label, cond, detail = '') {
  const ok = !!cond;
  if (!ok) failures++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}

const buf = await readFile(ZIP_URL);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

// Detection check on raw entry names.
const zip = await JSZip.loadAsync(ab);
const entryNames = Object.keys(zip.files);
console.log(`zip entries: ${entryNames.length}`);
check('isGoogleHealthZip detects the export', isGoogleHealthZip(entryNames));
check('isGoogleHealthZip rejects a non-health zip', !isGoogleHealthZip(['Takeout/Maps/x.json']));

const ds = await parseGoogleHealthZip(ab);

/* ---------------- summary ---------------- */
console.log('\n=== HealthDataset summary ===');
console.log(`source:       ${ds.source}`);
console.log(`displayName:  ${ds.displayName}`);
console.log(`timezone:     ${ds.timezone}`);
console.log(`dateRange:    ${ds.dateRange.start} -> ${ds.dateRange.end}`);
console.log(`daily rows:   ${ds.daily.length}  (first ${ds.daily[0]?.date}, last ${ds.daily[ds.daily.length - 1]?.date})`);
console.log(`nights:       ${ds.nights.length}  (first ${ds.nights[0]?.date}, last ${ds.nights[ds.nights.length - 1]?.date})`);
console.log(`workouts:     ${ds.workouts.length}  (first ${ds.workouts[0]?.date}, last ${ds.workouts[ds.workouts.length - 1]?.date})`);
console.log(`markers:      ${ds.markers.length}`);

const rhrSeries = ds.daily.filter((d) => d.restingHR != null);
const hrvSeries = ds.daily.filter((d) => d.hrv != null);
const stepSeries = ds.daily.filter((d) => d.steps != null);
console.log(`RHR series:   ${rhrSeries.length} days  (e.g. ${rhrSeries[0]?.date}=${rhrSeries[0]?.restingHR})`);
console.log(`HRV series:   ${hrvSeries.length} days  (type ${hrvSeries[0]?.hrvType}, e.g. ${hrvSeries[0]?.date}=${hrvSeries[0]?.hrv})`);
console.log(`steps series: ${stepSeries.length} days`);

console.log('\nsample daily row 2026-07-16:');
console.log(' ', JSON.stringify(ds.daily.find((d) => d.date === '2026-07-16'), null, 2));
console.log('sample night 2026-07-16:');
console.log(' ', JSON.stringify(ds.nights.find((n) => n.date === '2026-07-16'), null, 2));
console.log('sample workout:', JSON.stringify(ds.workouts.find((w) => w.type === 'Run') ?? ds.workouts[0]));
console.log('markers (first 6):', ds.markers.slice(0, 6).map((m) => `${m.date} "${m.label}"`).join(' | '));

/* ---------------- invariants ---------------- */
console.log('\n=== checks ===');
check('source is google-health', ds.source === 'google-health');
check('displayName from Profile.csv', ds.displayName === 'Freddy', ds.displayName);
check('timezone from Profile.csv', ds.timezone === 'Europe/Amsterdam', ds.timezone);
check('daily sorted ascending', ds.daily.every((d, i, a) => i === 0 || a[i - 1].date < d.date));
check('history reaches April (phone import)', ds.dateRange.start <= '2026-04-03', ds.dateRange.start);
check('>100 daily rows', ds.daily.length > 100, ds.daily.length);
check('>100 step days (phone Apr–Jun + tracker Jul)', stepSeries.length > 100, stepSeries.length);
check('>=15 nights', ds.nights.length >= 15, ds.nights.length);
check('>=90 workouts', ds.workouts.length >= 90, ds.workouts.length);
check('HRV rmssd present', hrvSeries.length >= 10 && hrvSeries.every((d) => d.hrvType === 'rmssd'), hrvSeries.length);
check('RHR present, no zeros', rhrSeries.length >= 10 && rhrSeries.every((d) => d.restingHR > 0), rhrSeries.length);
check('weight parsed (kg, deduped)', ds.daily.some((d) => d.weightKg != null && d.weightKg > 40 && d.weightKg < 150));
check('vo2max parsed', ds.daily.some((d) => d.vo2max != null && d.vo2max > 30 && d.vo2max < 70));
check('AZM parsed', ds.daily.some((d) => d.azm != null && d.azm > 0));
check('spo2 parsed', ds.daily.some((d) => d.spo2 != null && d.spo2 > 80 && d.spo2 <= 100));
check('respiratory rate parsed', ds.daily.some((d) => d.respiratoryRate != null));
check('sleep score joined to nights', ds.nights.some((n) => n.score != null), `${ds.nights.filter((n) => n.score != null).length}/${ds.nights.length} scored`);
check('nights have 4-stage breakdown', ds.nights.some((n) => n.stages.length === 4));

const d16 = ds.daily.find((d) => d.date === '2026-07-16');
check('2026-07-16 has tracker steps', d16?.steps > 20000, d16?.steps);
check('2026-07-16 has hrv', typeof d16?.hrv === 'number', d16?.hrv);
check('2026-07-16 has sleep from main stages night', d16?.sleepMinutes > 200, d16?.sleepMinutes);
check('2026-07-16 has sleep score', typeof d16?.sleepScore === 'number', d16?.sleepScore);
const apr3 = ds.daily.find((d) => d.date === '2026-04-03');
check('2026-04-03 phone steps kept (Health-Kit import)', apr3?.steps === 1695, apr3?.steps);
const jul2 = ds.daily.find((d) => d.date === '2026-07-02');
check('2026-07-02 steps = Fitbit canonical merge', jul2?.steps === 28033, jul2?.steps);
const jul10 = ds.daily.find((d) => d.date === '2026-07-10');
check('2026-07-10 phone dupes excluded', jul10?.steps === 38779, jul10?.steps);
check('nap markers exist', ds.markers.some((m) => m.label.startsWith('Nap')), `${ds.markers.filter((m) => m.label.startsWith('Nap')).length} naps`);
check('30k-step markers exist', ds.markers.some((m) => m.label.endsWith('steps')), `${ds.markers.filter((m) => m.label.endsWith('steps')).length} big days`);

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
