import "server-only";
import { ObjectId, MongoServerError, type Db, type ClientSession } from "mongodb";
import { getDatabase } from "@/server/db/mongodb";
import { SubjectError } from "@/server/subjects/service";
import { validDay, addDays } from "@/components/planner/dates";
import { taskStudyTotals, settleTaskCompletion, endTaskFocus } from "@/server/focus/task-context";
import { validTimezone } from "@/server/focus/clock";
import { dateInZone } from "@/components/planner/dates";
import type { PlanTask, TaskInput } from "@/components/planner/types";
type Row = Omit<PlanTask, "id" | "completedAt"> & { _id: ObjectId; userId: string; requestId: string; completedAt: Date | null; createdAt: Date; updatedAt: Date };
const shared = globalThis as typeof globalThis & { studyDeskPlanIndexes?: Promise<void> };
function fail(status: number, code: string, message: string): never { throw new SubjectError(status, code, message); }
async function database() {
  const { db } = await getDatabase();
  shared.studyDeskPlanIndexes ??= Promise.all([
    db.collection("plans").createIndex({ userId: 1, requestId: 1 }, { unique: true }),
    db.collection("plans").createIndex({ userId: 1, dueDate: 1, completed: 1 }),
    db.collection("plans").createIndex({ userId: 1, subjectId: 1 }),
    db.collection("plans").createIndex({ userId: 1, _id: 1 }),
  ]).then(() => undefined).catch(error => { shared.studyDeskPlanIndexes = undefined; throw error; });
  await shared.studyDeskPlanIndexes; return db;
}
function fields(input: unknown, allowed: string[]) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !allowed.includes(k))) fail(400, "INVALID_PLAN", "Please check the task details.");
  return input as Record<string, unknown>;
}
function id(value: unknown) { if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) fail(404, "PLAN_NOT_FOUND", "This task is no longer available."); return new ObjectId(value); }
function text(value: unknown, max: number, required = false) {
  if (typeof value !== "string" || value.length > max || required && !value.trim()) fail(400, "INVALID_PLAN", required ? "Give your task a title of up to 160 characters." : "Keep notes within 2,000 characters.");
  return value.trim();
}
function details(value: Record<string, unknown>): TaskInput {
  const title = text(value.title, 160, true), notes = text(value.notes, 2000);
  const subjectId = value.subjectId === null ? null : String(id(value.subjectId));
  if (value.dueDate !== null && !validDay(value.dueDate)) fail(400, "INVALID_DATE", "Choose a valid task date between 1900 and 2199, or leave it empty.");
  if (value.minutes !== null && (!Number.isInteger(value.minutes) || Number(value.minutes) < 1 || Number(value.minutes) > 720)) fail(400, "INVALID_DURATION", "Use 1–720 whole minutes, or leave the estimate empty.");
  return { title, notes, subjectId, dueDate: value.dueDate as string | null, minutes: value.minutes as number | null };
}
function dto(row: Row): PlanTask { return { id: String(row._id), title: row.title, notes: row.notes, subjectId: row.subjectId, dueDate: row.dueDate, minutes: row.minutes, completed: row.completed, completedAt: row.completedAt?.toISOString() || null, version: row.version }; }
async function lockSubject(db: Db, session: ClientSession, userId: string, subjectId: string | null) {
  if (!subjectId) return;
  const subject = await db.collection("subjects").findOneAndUpdate({ _id: id(subjectId), userId, deleting: { $ne: true } }, { $inc: { plannerRevision: 1 } }, { session });
  if (!subject) fail(404, "SUBJECT_NOT_FOUND", "Choose a subject that is still available, or no subject.");
}
export async function listPlans(userId: string, search: URLSearchParams) {
  const from = search.get("from"), to = search.get("to"), cursor = search.get("cursor"), hint = search.get("timezone");
  if (!validDay(from) || !validDay(to) || from > to || to > addDays(from, 41)) fail(400, "INVALID_RANGE", "Choose a date range of up to six weeks.");
  const db = await database();
  const settings = await db.collection<{ _id: string; timezone?: string }>("study_settings").findOne({ _id: userId });
  const timezone = settings?.timezone || (validTimezone(hint) ? hint : "UTC");
  const today = dateInZone(new Date(), timezone);
  const groups = [{ dueDate: { $gte: from, $lte: to } }, ...(search.get("scope") === "range" ? [] : [{ dueDate: { $ne: null, $lt: today }, completed: false }, { dueDate: null }])];
  const rows = await db.collection<Row>("plans").find({ userId, ...(cursor ? { _id: { $gt: id(cursor) } } : {}), $or: groups }).sort({ _id: 1 }).limit(101).toArray();
  const more = rows.length > 100; if (more) rows.pop();
  const totals = await taskStudyTotals(db, userId, rows.map(row => String(row._id)));
  return { tasks: rows.map(row => ({ ...dto(row), studiedMs: totals.get(String(row._id)) || 0 })), cursor: more ? String(rows.at(-1)!._id) : null };
}
export async function createPlan(userId: string, input: unknown) {
  const value = fields(input, ["title", "notes", "subjectId", "dueDate", "minutes", "requestId"]), body = details(value);
  if (typeof value.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value.requestId)) fail(400, "INVALID_REQUEST", "Please try saving this task again.");
  const db = await database(), requestId = value.requestId;
  const prior = await db.collection<Row>("plans").findOne({ userId, requestId }); if (prior) return dto(prior);
  const { client } = await getDatabase(), session = client.startSession();
  const now = new Date(), row: Row = { ...body, _id: new ObjectId(), userId, requestId, completed: false, completedAt: null, version: 1, createdAt: now, updatedAt: now };
  try {
    await session.withTransaction(async () => { await lockSubject(db, session, userId, body.subjectId); await db.collection<Row>("plans").insertOne(row, { session }); });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) { const saved = await db.collection<Row>("plans").findOne({ userId, requestId }); if (saved) return dto(saved); }
    throw error;
  } finally { await session.endSession(); }
  return dto(row);
}
export async function updatePlan(userId: string, taskId: string, input: unknown) {
  const value = fields(input, ["title", "notes", "subjectId", "dueDate", "minutes", "completed", "version", "endStudy", "sessionId", "sessionVersion"]);
  if (!Number.isInteger(value.version) || Number(value.version) < 1) fail(400, "INVALID_VERSION", "Refresh this task and try again.");
  if (("endStudy" in value || "sessionId" in value || "sessionVersion" in value) && (value.completed !== true || value.endStudy !== true || typeof value.sessionId !== "string" || !Number.isInteger(value.sessionVersion) || Number(value.sessionVersion) < 1)) fail(400, "INVALID_PLAN", "Confirm the current study session before completing this task.");
  const changes = Object.fromEntries(Object.entries(value).filter(([key]) => !["version", "endStudy", "sessionId", "sessionVersion"].includes(key)));
  if (!Object.keys(changes).length) fail(400, "INVALID_PLAN", "Choose a change to save.");
  const db = await database(), { client } = await getDatabase(), session = client.startSession(); let result: PlanTask | undefined;
  try {
    await session.withTransaction(async () => {
      const row = await db.collection<Row>("plans").findOne({ _id: id(taskId), userId }, { session });
      if (!row) fail(404, "PLAN_NOT_FOUND", "This task is no longer available.");
      if (row.version !== value.version) fail(409, "PLAN_CHANGED", "This task changed elsewhere. Close the editor, refresh and try again.");
      if ("completed" in changes && typeof changes.completed !== "boolean") fail(400, "INVALID_PLAN", "Choose a valid completion state.");
      const body = details({ ...row, ...changes });
      if ("subjectId" in changes) await lockSubject(db, session, userId, body.subjectId);
      const completed = (changes.completed ?? row.completed) as boolean;
      if (changes.completed === true) await settleTaskCompletion(db, session, userId, taskId, { endStudy: value.endStudy as boolean | undefined, sessionId: value.sessionId as string | undefined, sessionVersion: value.sessionVersion as number | undefined });
      const next = { ...row, ...body, completed, completedAt: completed ? row.completedAt || new Date() : null, version: row.version + 1, updatedAt: new Date() };
      if (!(await db.collection<Row>("plans").replaceOne({ _id: row._id, userId, version: row.version }, next, { session })).matchedCount) fail(409, "PLAN_CHANGED", "This task changed elsewhere. Refresh and try again.");
      result = dto(next);
    });
  } finally { await session.endSession(); }
  return result!;
}
export async function deletePlan(userId: string, taskId: string, input: unknown) {
  const value = fields(input, ["version"]);
  if (!Number.isInteger(value.version) || Number(value.version) < 1) fail(400, "INVALID_VERSION", "Refresh this task and try again.");
  const db = await database(), { client } = await getDatabase(), session = client.startSession();
  try {
    await session.withTransaction(async () => {
      const row = await db.collection<Row>("plans").findOne({ _id: id(taskId), userId }, { session });
      if (!row) fail(404, "PLAN_NOT_FOUND", "This task is no longer available.");
      if (row.version !== value.version) fail(409, "PLAN_CHANGED", "This task changed elsewhere. Refresh and try again.");
      await db.collection<Row>("plans").deleteOne({ _id: row._id, userId, version: row.version }, { session });
      await endTaskFocus(db, session, userId, taskId);
    });
  } finally { await session.endSession(); }
}
export async function detachSubjectPlans(db: Db, session: ClientSession, userId: string, subjectId: string) {
  await db.collection("plans").updateMany({ userId, subjectId }, { $set: { subjectId: null, updatedAt: new Date() }, $inc: { version: 1 } }, { session });
}
