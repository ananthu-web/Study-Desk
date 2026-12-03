import "server-only";
import { ObjectId, MongoServerError, type Db, type ClientSession } from "mongodb";
import { getDatabase } from "@/server/db/mongodb";
import { SubjectError, listSubjects } from "@/server/subjects/service";
import { advance, accrue, dayBounds, overlapMs, studyIntervals, validTimezone, STUDY_MS, BREAK_MS, type FocusRecord } from "./clock";
import { ownedTask, taskContext, taskStudyTotals, pendingTaskChoice, taskObjectId } from "./task-context";
import type { ActiveFocus, FocusState } from "@/components/focus/types";
type Record = FocusRecord & { _id: ObjectId };
type Settings = { _id: string; goalMinutes: number; timezone: string; studyMinutes?: number; breakMinutes?: number };
const globals = globalThis as typeof globalThis & { studyDeskFocusIndexes?: Promise<void> };
function fail(status: number, code: string, message: string): never { throw new SubjectError(status, code, message); }
async function database() {
  const { db } = await getDatabase();
  globals.studyDeskFocusIndexes ??= Promise.all([
    db.collection("study_sessions").createIndex({ userId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: "one_active_focus_per_user" }),
    db.collection("study_sessions").createIndex({ userId: 1, startKey: 1 }, { unique: true, name: "idempotent_focus_start" }),
    db.collection("study_sessions").createIndex({ userId: 1, startedAt: -1 }),
    db.collection("study_sessions").createIndex({ userId: 1, taskId: 1 }),
    db.collection("study_sessions").createIndex({ userId: 1, completionChoice: 1, startedAt: -1 }),
    db.collection("study_sessions").createIndex({ userId: 1, "intervals.end": 1 }),
  ]).then(() => undefined).catch(error => { globals.studyDeskFocusIndexes = undefined; throw error; });
  await globals.studyDeskFocusIndexes; return db;
}
function fields(input: unknown, allowed: string[]) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) fail(400, "INVALID_FOCUS", "Please check the timer details.");
  return input as { [key: string]: unknown };
}
function id(value: unknown) { if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) fail(404, "FOCUS_NOT_FOUND", "This session is no longer available."); return new ObjectId(value as string); }
function dto(row: Record, now: Date): ActiveFocus {
  const budget = row.phase === "study" ? row.studyDurationMs : row.breakDurationMs;
  const elapsed = row.phase === "study" ? row.studyMs : row.breakMs;
  return { taskId: row.taskId, taskTitle: row.taskTitle, timingMode: row.timingMode, taskEstimateMinutes: row.taskEstimateMinutes, taskSubjectId: row.taskSubjectId, id: String(row._id), subjectId: row.subjectId, subjectName: row.subjectName, phase: row.phase, status: row.status, version: row.version,
    remainingMs: row.status === "running" && row.endsAt ? Math.min(budget, Math.max(0, +row.endsAt - +now)) : row.status === "ready" || row.status === "ended" ? 0 : Math.max(0, budget - elapsed),
    studyDurationMs: row.studyDurationMs, breakDurationMs: row.breakDurationMs, endsAt: row.endsAt ? +row.endsAt : null, studyMs: accrue(row, now).studyMs, startedAt: +row.startedAt, totalMs: budget };
}
async function activeSession(db: Db, userId: string, now: Date) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await db.collection<Record>("study_sessions").findOne({ userId, active: true });
    if (!row) return null;
    const next = advance(row, now) as Record;
    if (next.status === row.status && next.phase === row.phase) return row;
    next.version++;
    if ((await db.collection<Record>("study_sessions").replaceOne({ _id: row._id, userId, version: row.version, active: true }, next)).matchedCount) return next;
  }
  fail(409, "FOCUS_CHANGED", "The timer changed in another window. Refresh it and try again.");
}
export async function focusState(userId: string, timezoneHint: unknown): Promise<FocusState> {
  const db = await database(); const now = new Date();
  const [active, settings, subjects] = await Promise.all([activeSession(db, userId, now), db.collection<Settings>("study_settings").findOne({ _id: userId }), listSubjects(userId)]);
  const timezone = settings?.timezone || (validTimezone(timezoneHint) ? timezoneHint : "UTC");
  const bounds = dayBounds(now, timezone);
  const [records, recent] = await Promise.all([
    db.collection<Record>("study_sessions").find({ userId, $or: [{ active: true }, { intervals: { $elemMatch: { start: { $lt: bounds.end }, end: { $gt: bounds.start } } } }] }).toArray(),
    db.collection<Record>("study_sessions").find({ userId }).sort({ startedAt: -1 }).limit(8).toArray(),
  ]);
  const totals = new Map<string, { name: string; ms: number }>();
  for (const record of records) {
    const ms = studyIntervals(record, now).reduce((sum, interval) => sum + overlapMs(interval, bounds.start, bounds.end), 0);
    if (ms) { const previous = totals.get(record.subjectId); totals.set(record.subjectId, { name: record.subjectName, ms: (previous?.ms || 0) + ms }); }
  }
  const [taskTotals, pendingTask] = await Promise.all([taskStudyTotals(db, userId, active?.taskId ? [active.taskId] : [], now), pendingTaskChoice(db, userId)]);
  return { pendingTask, serverNow: +now, active: active ? { ...dto(active, now), taskStudiedMs: active.taskId ? taskTotals.get(active.taskId) || 0 : undefined, subjectName: subjects.find(subject => subject.id === active.subjectId)?.name || active.subjectName } : null, subjects,
    settings: { goalMinutes: settings?.goalMinutes ?? 120, timezone, studyMinutes: settings?.studyMinutes ?? STUDY_MS / 60000, breakMinutes: settings?.breakMinutes ?? BREAK_MS / 60000 },
    today: { date: bounds.date, startsAt: +bounds.start, endsAt: +bounds.end, totalSeconds: Math.floor([...totals.values()].reduce((sum, item) => sum + item.ms, 0) / 1000),
      subjects: [...new Set([...subjects.map(subject => subject.id), ...totals.keys()])].map(subjectId => ({ subjectId, name: subjects.find(s => s.id === subjectId)?.name ?? totals.get(subjectId)!.name, seconds: Math.floor((totals.get(subjectId)?.ms || 0) / 1000), goalMinutes: subjects.find(s => s.id === subjectId)?.goal ?? null })) },
    recent: recent.map(row => ({ id: String(row._id), name: row.subjectName, taskId: row.taskId, taskTitle: row.taskTitle, seconds: Math.floor(studyIntervals(row, now).reduce((sum, interval) => sum + +interval.end - +interval.start, 0) / 1000), startedAt: +row.startedAt, status: advance(row, now).status })) };
}
export async function focusAction(userId: string, input: unknown) {
  const value = fields(input, ["action", "subjectId", "requestId", "sessionId", "version", "taskId", "taskVersion", "timingMode"]);
  const db = await database(), now = new Date();
  if (value.action === "start") {
    if (Object.keys(value).some(k => !["action", "subjectId", "requestId", "taskId", "taskVersion", "timingMode"].includes(k)) || typeof value.requestId !== "string" || !/^[a-f\d-]{36}$/i.test(value.requestId)) fail(400, "INVALID_START", "Please start this session again.");
    const startKey = value.requestId as string;
    const taskId = value.taskId === undefined ? null : String(taskObjectId(value.taskId));
    if (taskId ? !Number.isInteger(value.taskVersion) || Number(value.taskVersion) < 1 || !["task", "pomodoro"].includes(String(value.timingMode)) : value.taskVersion !== undefined || value.timingMode !== undefined) fail(400, "INVALID_START", "Please reopen this task and choose its timer.");
    // A new session snapshots the saved lengths; changing settings never alters a timer already running.
    const prefs = await db.collection<Settings>("study_settings").findOne({ _id: userId }), studyMs = (prefs?.studyMinutes ?? STUDY_MS / 60000) * 60000, breakMs = (prefs?.breakMinutes ?? BREAK_MS / 60000) * 60000;
    if (await db.collection<Record>("study_sessions").findOne({ userId, startKey })) return;
    const { client } = await getDatabase(); const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        if (await db.collection<Record>("study_sessions").findOne({ userId, startKey }, { session })) return;
        const task = taskId ? await ownedTask(db, userId, taskId, session) : null;
        if (task) {
          if (task.completed) fail(409, "TASK_COMPLETE", "This task is already complete. Reopen it in Planner to study it again.");
          if (task.version !== value.taskVersion) fail(409, "PLAN_CHANGED", "This task changed elsewhere. Refresh before starting it.");
          await db.collection("plans").updateOne({ _id: taskObjectId(task.id), userId, version: task.version }, { $inc: { focusRevision: 1 } }, { session });
        }
        const subjectId = task?.subjectId || String(id(value.subjectId));
        if (task?.subjectId && value.subjectId !== undefined && value.subjectId !== task.subjectId) fail(400, "INVALID_START", "Use this task’s saved subject.");
        // Serialize against subject deletion as well as concurrent session starts.
        const subject = await db.collection("subjects").findOneAndUpdate({ _id: id(subjectId), userId, deleting: { $ne: true } }, { $inc: { focusRevision: 1 } }, { session, returnDocument: "after" });
        if (!subject) fail(404, "SUBJECT_NOT_FOUND", "Choose a subject that is still available.");
        if (await pendingTaskChoice(db, userId, session)) fail(409, "TASK_CHOICE_PENDING", "Choose Mark complete or Continue later for your saved task session first.");
        const existing = await db.collection<Record>("study_sessions").findOne({ userId, active: true }, { session });
        if (existing) {
          const settled = advance(existing, now) as Record;
          if (settled.taskId && settled.completionChoice === "pending" && (settled.phase === "break" || settled.status === "ended")) fail(409, "TASK_CHOICE_PENDING", "Choose Mark complete or Continue later for your saved task session first.");
          if (settled.status !== "ready") fail(409, "FOCUS_ACTIVE", "You already have a timer. End it before starting another subject.");
          await db.collection<Record>("study_sessions").replaceOne({ _id: existing._id, userId, version: existing.version }, { ...settled, active: false, status: "ended", endedAt: now, version: existing.version + 1 }, { session });
        }
        const info = taskId ? await taskContext(db, userId, taskId, now, session) : null;
        if (info && value.timingMode === "task" && !info.taskBlockMs) fail(409, "TASK_TIME_UNAVAILABLE", "There’s no estimated time remaining. Choose Pomodoro to continue studying.");
        const duration = info && value.timingMode === "task" ? info.taskBlockMs! : studyMs;
        const taskFields = task ? { taskId: task.id, taskTitle: task.title, taskSubjectId: task.subjectId, taskEstimateMinutes: task.minutes, timingMode: value.timingMode as "task" | "pomodoro", completionChoice: "pending" as const } : {};
        await db.collection<Record>("study_sessions").insertOne({ ...taskFields, _id: new ObjectId(), userId, subjectId, subjectName: subject.name, startKey, active: true, status: "running", phase: "study", studyMs: 0, breakMs: 0, studyDurationMs: duration, breakDurationMs: breakMs, runningSince: now, endsAt: new Date(+now + duration), intervals: [], startedAt: now, endedAt: null, version: 1 }, { session });
      });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        if (await db.collection<Record>("study_sessions").findOne({ userId, startKey })) return;
        fail(409, "FOCUS_ACTIVE", "Another timer was just started. Refresh to continue it.");
      }
      throw error;
    } finally { await session.endSession(); }
    return;
  }
  if (!["pause", "resume", "skip-break", "end", "continue-later"].includes(String(value.action)) || Object.keys(value).some(k => !["action", "sessionId", "version"].includes(k)) || !Number.isInteger(value.version) || Number(value.version) < 1) fail(400, "INVALID_ACTION", "Please refresh this timer and try again.");
  const row = await db.collection<Record>("study_sessions").findOne({ _id: id(value.sessionId), userId, ...(value.action === "continue-later" ? { completionChoice: "pending" } : { active: true }) });
  if (!row) fail(404, "FOCUS_NOT_FOUND", "This timer has already ended. Refresh your desk.");
  if (row!.version !== value.version) fail(409, "FOCUS_CHANGED", "The timer changed in another window. Refresh to use its latest state.");
  let next = advance(row!, now) as Record;
  if (value.action === "continue-later") {
    if (!next.taskId || next.phase === "study" && !["ready", "ended"].includes(next.status)) fail(409, "INVALID_STATE", "Save or end the study block before choosing Continue later.");
    next.completionChoice = "later";
  } else if (value.action === "pause") {
    if (next.status !== "running") fail(409, "INVALID_STATE", "This timer is no longer running.");
    next = accrue(next, now) as Record; next.status = "paused";
  } else if (value.action === "resume") {
    if (next.status !== "paused") fail(409, "INVALID_STATE", "This timer is no longer paused.");
    if (next.intervals.length >= 500) fail(400, "SESSION_LIMIT", "End this session and start a fresh one.");
    next.status = "running"; next.runningSince = now;
    next.endsAt = new Date(+now + (next.phase === "study" ? next.studyDurationMs - next.studyMs : next.breakDurationMs - next.breakMs));
  } else if (value.action === "skip-break") {
    if (next.phase !== "break" || next.status === "ready") fail(409, "INVALID_STATE", "There is no active break to skip.");
    next = accrue(next, now) as Record; next.status = "ready";
  } else {
    next = accrue(next, now) as Record; next.status = "ended"; next.active = false; next.endedAt = now;
  }
  next.version = row!.version + 1;
  if (!(await db.collection<Record>("study_sessions").replaceOne({ _id: row!._id, userId, version: row!.version, ...(value.action === "continue-later" ? { completionChoice: "pending" } : { active: true }) }, next)).matchedCount) fail(409, "FOCUS_CHANGED", "Another window changed this timer. Refresh before continuing.");
}
export async function saveFocusSettings(userId: string, input: unknown) {
  const value = fields(input, ["goalMinutes", "timezone", "studyMinutes", "breakMinutes"]), changes: Partial<Settings> = {};
  const whole = (key: string, min: number, max: number, message: string) => { if (!(key in value)) return undefined; const n = value[key]; if (!Number.isInteger(n) || Number(n) < min || Number(n) > max) fail(400, "INVALID_SETTINGS", message); return Number(n); };
  const goal = whole("goalMinutes", 15, 720, "Choose a daily goal of 15–720 whole minutes."), study = whole("studyMinutes", 5, 180, "Choose a study block of 5–180 whole minutes."), rest = whole("breakMinutes", 1, 60, "Choose a break of 1–60 whole minutes.");
  if (goal !== undefined) changes.goalMinutes = goal; if (study !== undefined) changes.studyMinutes = study; if (rest !== undefined) changes.breakMinutes = rest;
  if ("timezone" in value) { if (!validTimezone(value.timezone)) fail(400, "INVALID_SETTINGS", "Choose a valid timezone."); changes.timezone = value.timezone as string; }
  if (!Object.keys(changes).length) fail(400, "INVALID_SETTINGS", "Choose a setting to save.");
  const db = await database();
  await db.collection<Settings>("study_settings").updateOne({ _id: userId }, { $set: changes }, { upsert: true });
}
/** Called inside the subject-deletion transaction. Keep the time history with its name snapshot. */
export async function endSubjectFocus(db: Db, session: ClientSession, userId: string, subjectId: string) {
  const row = await db.collection<Record>("study_sessions").findOne({ userId, subjectId, active: true }, { session });
  if (!row) return;
  const now = new Date(), next = accrue(advance(row, now), now) as Record;
  next.active = false; next.status = "ended"; next.endedAt = now; next.version = row.version + 1;
  await db.collection<Record>("study_sessions").replaceOne({ _id: row._id, userId, version: row.version }, next, { session });
}
