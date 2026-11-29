import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
// Compile the pure clock module; no app server, environment secrets or database access.
const compiled = ts.transpileModule(readFileSync(new URL("../server/focus/clock.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const { advance, accrue, studyIntervals, overlapMs, dayBounds, validTimezone, STUDY_MS, BREAK_MS } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const start = new Date("2026-11-25T18:10:00Z");
const initial = () => ({ userId: "a", subjectId: "s", subjectName: "Math", startKey: "test", active: true, status: "running", phase: "study", studyMs: 0, breakMs: 0, studyDurationMs: STUDY_MS, breakDurationMs: BREAK_MS, runningSince: start, endsAt: new Date(+start + STUDY_MS), intervals: [], startedAt: start, endedAt: null, version: 1 });
const credited = (row, now) => studyIntervals(row, now).reduce((sum, interval) => sum + (+interval.end - +interval.start), 0);
let row = initial();
assert.equal(credited(row, new Date(+start + 65000)), 65000);
assert.equal(row.intervals.length, 0, "Reading must not mutate the saved intervals");
row = accrue(row, new Date(+start + 65000)); row.status = "paused";
assert.equal(credited(row, new Date(+start + 900000)), 65000);
row.status = "running"; row.runningSince = new Date(+start + 900000); row.endsAt = new Date(+row.runningSince + STUDY_MS - row.studyMs);
row = advance(row, new Date(+row.endsAt + 1000));
assert.equal(row.phase, "break"); assert.equal(row.studyMs, STUDY_MS);
row = advance(row, new Date(+start + 86400000));
assert.equal(row.status, "ready"); assert.equal(row.studyMs, STUDY_MS); assert.equal(row.breakMs, BREAK_MS);
assert.equal(credited(row, new Date(+start + 9 * 86400000)), STUDY_MS, "Unattended time never starts another study cycle");
assert.deepEqual(advance(row, new Date(+start + 9 * 86400000)), row, "Repeated reconciliation is idempotent");
for (const [instant, zone, hours] of [
  ["2026-03-08T12:00:00Z", "America/New_York", 23],
  ["2026-11-01T12:00:00Z", "America/New_York", 25],
  ["2026-11-25T20:00:00Z", "Asia/Kolkata", 24],
  ["2026-11-25T20:00:00Z", "UTC", 24],
]) {
  const bounds = dayBounds(new Date(instant), zone);
  assert.equal((bounds.end - bounds.start) / 3600000, hours);
  assert.ok(bounds.start <= new Date(instant) && new Date(instant) < bounds.end);
  assert.match(bounds.date, /^\d{4}-\d{2}-\d{2}$/);
}
const before = dayBounds(new Date("2026-11-25T18:20:00Z"), "Asia/Kolkata");
const after = dayBounds(new Date("2026-11-25T18:40:00Z"), "Asia/Kolkata");
const interval = { start: new Date("2026-11-25T18:20:00Z"), end: new Date("2026-11-25T18:40:00Z") };
assert.equal(overlapMs(interval, before.start, before.end), 600000);
assert.equal(overlapMs(interval, after.start, after.end), 600000);
assert.equal(validTimezone("Mars/Nowhere"), false);
assert.equal(validTimezone("Asia/Kolkata"), true);
console.log("Passed: partial study, pause exclusion, break exclusion, unattended cap, immutable/idempotent reads, DST days and midnight splitting.");
