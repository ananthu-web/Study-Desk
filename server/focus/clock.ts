export type Interval = { start: Date; end: Date };
export type FocusRecord = {
  userId: string; subjectId: string; subjectName: string; startKey: string;
  taskId?: string; taskTitle?: string; timingMode?: "task" | "pomodoro"; taskEstimateMinutes?: number | null; taskSubjectId?: string | null; completionChoice?: "pending" | "later" | "complete";
  active: boolean; status: "running" | "paused" | "ready" | "ended"; phase: "study" | "break";
  studyMs: number; breakMs: number; studyDurationMs: number; breakDurationMs: number;
  runningSince: Date | null; endsAt: Date | null; intervals: Interval[];
  startedAt: Date; endedAt: Date | null; version: number;
};
export const STUDY_MS = 45 * 60 * 1000, BREAK_MS = 10 * 60 * 1000;
export function accrue(record: FocusRecord, now: Date): FocusRecord {
  const row = { ...record, intervals: [...record.intervals] };
  if (row.status !== "running" || !row.runningSince || !row.endsAt) return row;
  const end = new Date(Math.min(+now, +row.endsAt));
  const duration = Math.max(0, +end - +row.runningSince);
  if (row.phase === "study") {
    if (duration) row.intervals.push({ start: row.runningSince, end });
    row.studyMs += duration;
  } else row.breakMs += duration;
  row.runningSince = null; row.endsAt = null;
  return row;
}
/** Only one study and one break can pass while unattended. Never auto-start study. */
export function advance(record: FocusRecord, now: Date): FocusRecord {
  let row = { ...record, intervals: [...record.intervals] };
  if (row.status !== "running" || !row.endsAt || +row.endsAt > +now) return row;
  if (row.phase === "study") {
    const boundary = row.endsAt;
    row = accrue(row, boundary);
    row.phase = "break"; row.runningSince = boundary;
    row.endsAt = new Date(+boundary + row.breakDurationMs);
  }
  if (row.endsAt && +row.endsAt <= +now) {
    row = accrue(row, row.endsAt); row.status = "ready";
  }
  return row;
}
export function studyIntervals(record: FocusRecord, now: Date): Interval[] {
  const row = advance(record, now);
  return accrue(row, now).intervals;
}
export function overlapMs(interval: Interval, start: Date, end: Date) {
  return Math.max(0, Math.min(+interval.end, +end) - Math.max(+interval.start, +start));
}
export function validTimezone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 80) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return true; } catch { return false; }
}
/** Locate local-date boundaries, including 23/25-hour DST days and midnight offset changes. */
export function dayBounds(now: Date, timezone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" });
  const key = (time: number) => {
    const parts = format.formatToParts(time);
    const part = (name: string) => Number(parts.find(p => p.type === name)!.value);
    return part("year") * 10000 + part("month") * 100 + part("day");
  };
  const today = key(+now);
  const boundary = (after: boolean) => {
    let low = +now - 36 * 3600000, high = +now + 36 * 3600000;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (after ? key(mid) > today : key(mid) >= today) high = mid; else low = mid + 1;
    }
    return new Date(low);
  };
  const date = String(today);
  return { start: boundary(false), end: boundary(true), date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}` };
}
