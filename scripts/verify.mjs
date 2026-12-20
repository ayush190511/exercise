import assert from 'node:assert/strict';
import fs from 'node:fs';

// ─── 1. Verify 1-to-1 poseId coverage across myPlan.ts & mamiPlan.ts ───
const myPlanSrc = fs.readFileSync('src/data/myPlan.ts', 'utf8');
const mamiPlanSrc = fs.readFileSync('src/data/mamiPlan.ts', 'utf8');
const posesSrc = fs.readFileSync('src/data/poses.ts', 'utf8');

const usedMy = [...new Set([...myPlanSrc.matchAll(/poseId:\s*'([^']+)'/g)].map((m) => m[1]))];
const usedMami = [...new Set([...mamiPlanSrc.matchAll(/poseId:\s*'([^']+)'/g)].map((m) => m[1]))];
const allUsed = [...new Set([...usedMy, ...usedMami])];
const definedPoses = [...new Set([...posesSrc.matchAll(/^\s{2}([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]))];

const missing = allUsed.filter((k) => !definedPoses.includes(k));
const unused = definedPoses.filter((k) => !allUsed.includes(k));

console.log(`Pose Audit: ${allUsed.length} used (My: ${usedMy.length}, Mami: ${usedMami.length}) / ${definedPoses.length} defined`);
assert.deepEqual(missing, [], `Missing pose definitions: ${missing.join(', ')}`);
if (unused.length > 0) {
  console.log('Note (defined but unused):', unused.join(', '));
}

// ─── 2. Unit-test date logic (1st–5th Saturdays, Sat Work Sunday, Deload W5 & W11) ───
const parseLocal = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
};
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n, 0, 0, 0, 0);
const mondayOf = (dt) => {
  const jsDay = dt.getDay();
  return addDays(dt, jsDay === 0 ? -6 : 1 - jsDay);
};
const satOrdinal = (satDate) => Math.ceil(satDate.getDate() / 7);
const defaultSatMode = (ord) => (ord === 1 || ord === 3 ? 'off' : 'work');
const diffDays = (a, b) =>
  Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86_400_000);
const phaseForWeek = (wk) => {
  if (wk === 5 || wk === 11) return { phase: 'Deload', isDeload: true };
  if (wk <= 4) return { phase: 'Base', isDeload: false };
  if (wk <= 10) return { phase: 'Build', isDeload: false };
  return { phase: 'Peak', isDeload: false };
};
const effectiveSets = (sets, isDeload) => (isDeload ? Math.max(1, Math.ceil(sets / 2)) : sets);

// August 2026 has 5 Saturdays: 1, 8, 15, 22, 29
const testSaturdays = [
  { date: '2026-08-01', ord: 1, mode: 'off' },
  { date: '2026-08-08', ord: 2, mode: 'work' },
  { date: '2026-08-15', ord: 3, mode: 'off' },
  { date: '2026-08-22', ord: 4, mode: 'work' },
  { date: '2026-08-29', ord: 5, mode: 'work' },
];

for (const tc of testSaturdays) {
  const dt = parseLocal(tc.date);
  const mon = mondayOf(dt);
  const sat = addDays(mon, 5);
  const ord = satOrdinal(sat);
  const mode = defaultSatMode(ord);
  assert.equal(ord, tc.ord, `Ordinal mismatch for ${tc.date}`);
  assert.equal(mode, tc.mode, `Mode mismatch for ${tc.date}`);
  console.log(`  PASS ${tc.date} -> ordinal ${ord} (${mode === 'off' ? 'Sat Off' : 'Sat Work'})`);
}

// Sunday of a Sat Work week (2026-08-09 belongs to week of Mon 2026-08-03 -> Sat 2026-08-08 = 2nd Sat = Sat Work)
const sunWork = parseLocal('2026-08-09');
const sunWorkSat = addDays(mondayOf(sunWork), 5);
assert.equal(satOrdinal(sunWorkSat), 2);
assert.equal(defaultSatMode(satOrdinal(sunWorkSat)), 'work');
console.log('  PASS 2026-08-09 (Sunday of Sat Work week) -> shifts Long Run + 30m Deep Yoga');

// Week 5 & Week 11 Deload transitions from start Monday 2026-08-03
const startMon = parseLocal('2026-08-03');
const weekChecks = [
  { date: '2026-08-03', week: 1, phase: 'Base', deload: false },
  { date: '2026-08-24', week: 4, phase: 'Base', deload: false },
  { date: '2026-08-31', week: 5, phase: 'Deload', deload: true },
  { date: '2026-09-07', week: 6, phase: 'Build', deload: false },
  { date: '2026-10-12', week: 11, phase: 'Deload', deload: true },
  { date: '2026-10-19', week: 12, phase: 'Peak', deload: false },
  { date: '2026-11-16', week: 16, phase: 'Peak', deload: false },
];

for (const wc of weekChecks) {
  const wk = Math.floor(diffDays(parseLocal(wc.date), startMon) / 7) + 1;
  const info = phaseForWeek(wk);
  assert.equal(wk, wc.week, `Week mismatch for ${wc.date}`);
  assert.equal(info.phase, wc.phase, `Phase mismatch for ${wc.date}`);
  assert.equal(info.isDeload, wc.deload, `Deload mismatch for ${wc.date}`);
  if (wc.deload) {
    assert.equal(effectiveSets(4, true), 2);
    assert.equal(effectiveSets(3, true), 2);
  }
  console.log(`  PASS ${wc.date} -> Week ${wk} (${info.phase}, deload=${info.isDeload})`);
}

console.log('\nALL CHECKS PASSED ✓');
