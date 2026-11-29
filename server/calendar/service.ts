import "server-only";
import { ObjectId, MongoServerError, type Db, type ClientSession } from "mongodb";
import { getDatabase } from "@/server/db/mongodb";
import { SubjectError } from "@/server/subjects/service";
import { validDay, addDays, dateInZone } from "@/components/planner/dates";
import { validTimezone } from "@/server/focus/clock";
import type { CalEvent, EventInput, EventKind } from "@/components/calendar/types";
type Row = Omit<CalEvent, "id"> & { _id: ObjectId; userId: string; requestId: string; createdAt: Date; updatedAt: Date };
const shared = globalThis as typeof globalThis & { studyDeskEventIndexes?: Promise<void> };
const kinds: EventKind[] = ["exam", "deadline", "event"];
function fail(status: number, code: string, message: string): never { throw new SubjectError(status, code, message); }
async function database() {
  const { db } = await getDatabase();
  shared.studyDeskEventIndexes ??= Promise.all([
    db.collection("events").createIndex({ userId: 1, requestId: 1 }, { unique: true }),
    db.collection("events").createIndex({ userId: 1, date: 1, time: 1 }),
    db.collection("events").createIndex({ userId: 1, subjectId: 1 }),
  ]).then(() => undefined).catch(error => { shared.studyDeskEventIndexes = undefined; throw error; });
  await shared.studyDeskEventIndexes; return db;
}
function fields(input: unknown, allowed: string[]) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !allowed.includes(k))) fail(400, "INVALID_EVENT", "Please check the event details.");
  return input as Record<string, unknown>;
}
function id(value: unknown) { if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) fail(404, "EVENT_NOT_FOUND", "This event is no longer available."); return new ObjectId(value); }
function text(value: unknown, max: number, required = false) {
  if (typeof value !== "string" || value.length > max || required && !value.trim()) fail(400, "INVALID_EVENT", required ? "Give your event a title of up to 160 characters." : "Keep notes within 2,000 characters.");
  return value.trim();
}
function details(value: Record<string, unknown>): EventInput {
  const title = text(value.title, 160, true), notes = text(value.notes, 2000);
  const subjectId = value.subjectId === null ? null : String(id(value.subjectId));
  if (!validDay(value.date)) fail(400, "INVALID_DATE", "Choose a valid date between 1900 and 2199.");
  if (value.time !== null && (typeof value.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time))) fail(400, "INVALID_TIME", "Use a valid time, or leave it empty for an all-day event.");
  if (!kinds.includes(value.kind as EventKind)) fail(400, "INVALID_EVENT", "Choose Exam, Deadline or Other.");
  return { title, notes, subjectId, date: value.date as string, time: value.time as string | null, kind: value.kind as EventKind };
}
function dto(row: Row): CalEvent { return { id: String(row._id), title: row.title, notes: row.notes, subjectId: row.subjectId, date: row.date, time: row.time, kind: row.kind, version: row.version }; }
async function lockSubject(db: Db, session: ClientSession, userId: string, subjectId: string | null) {
  if (!subjectId) return;
  const subject = await db.collection("subjects").findOneAndUpdate({ _id: id(subjectId), userId, deleting: { $ne: true } }, { $inc: { calendarRevision: 1 } }, { session });
  if (!subject) fail(404, "SUBJECT_NOT_FOUND", "Choose a subject that is still available, or no subject.");
}
export async function listEvents(userId: string, search: URLSearchParams) {
  const db = await database();
  if (search.get("scope") === "upcoming") {
    const hint = search.get("timezone"), settings = await db.collection<{ _id: string; timezone?: string }>("study_settings").findOne({ _id: userId });
    const today = dateInZone(new Date(), settings?.timezone || (validTimezone(hint) ? hint : "UTC"));
    const rows = await db.collection<Row>("events").find({ userId, date: { $gte: today } }).sort({ date: 1, time: 1, _id: 1 }).limit(6).toArray();
    return { events: rows.slice(0, 5).map(dto), more: rows.length > 5 };
  }
  const from = search.get("from"), to = search.get("to");
  if (!validDay(from) || !validDay(to) || from > to || to > addDays(from, 41)) fail(400, "INVALID_RANGE", "Choose a date range of up to six weeks.");
  const rows = await db.collection<Row>("events").find({ userId, date: { $gte: from, $lte: to } }).sort({ date: 1, time: 1, _id: 1 }).limit(201).toArray();
  const more = rows.length > 200; if (more) rows.pop();
  return { events: rows.map(dto), more };
}
export async function createEvent(userId: string, input: unknown) {
  const value = fields(input, ["title", "notes", "subjectId", "date", "time", "kind", "requestId"]), body = details(value);
  if (typeof value.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value.requestId)) fail(400, "INVALID_REQUEST", "Please try saving this event again.");
  const db = await database(), requestId = value.requestId;
  const prior = await db.collection<Row>("events").findOne({ userId, requestId }); if (prior) return dto(prior);
  const { client } = await getDatabase(), session = client.startSession();
  const now = new Date(), row: Row = { ...body, _id: new ObjectId(), userId, requestId, version: 1, createdAt: now, updatedAt: now };
  try {
    await session.withTransaction(async () => { await lockSubject(db, session, userId, body.subjectId); await db.collection<Row>("events").insertOne(row, { session }); });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) { const saved = await db.collection<Row>("events").findOne({ userId, requestId }); if (saved) return dto(saved); }
    throw error;
  } finally { await session.endSession(); }
  return dto(row);
}
export async function updateEvent(userId: string, eventId: string, input: unknown) {
  const value = fields(input, ["title", "notes", "subjectId", "date", "time", "kind", "version"]);
  if (!Number.isInteger(value.version) || Number(value.version) < 1) fail(400, "INVALID_VERSION", "Refresh this event and try again.");
  const changes = Object.fromEntries(Object.entries(value).filter(([key]) => key !== "version"));
  if (!Object.keys(changes).length) fail(400, "INVALID_EVENT", "Choose a change to save.");
  const db = await database(), { client } = await getDatabase(), session = client.startSession(); let result: CalEvent | undefined;
  try {
    await session.withTransaction(async () => {
      const row = await db.collection<Row>("events").findOne({ _id: id(eventId), userId }, { session });
      if (!row) fail(404, "EVENT_NOT_FOUND", "This event is no longer available.");
      if (row.version !== value.version) fail(409, "EVENT_CHANGED", "This event changed elsewhere. Close the editor, refresh and try again.");
      const body = details({ ...row, ...changes });
      if ("subjectId" in changes) await lockSubject(db, session, userId, body.subjectId);
      const next = { ...row, ...body, version: row.version + 1, updatedAt: new Date() };
      if (!(await db.collection<Row>("events").replaceOne({ _id: row._id, userId, version: row.version }, next, { session })).matchedCount) fail(409, "EVENT_CHANGED", "This event changed elsewhere. Refresh and try again.");
      result = dto(next);
    });
  } finally { await session.endSession(); }
  return result!;
}
export async function deleteEvent(userId: string, eventId: string, input: unknown) {
  const value = fields(input, ["version"]);
  if (!Number.isInteger(value.version) || Number(value.version) < 1) fail(400, "INVALID_VERSION", "Refresh this event and try again.");
  const db = await database(); const result = await db.collection<Row>("events").deleteOne({ _id: id(eventId), userId, version: value.version as number });
  if (!result.deletedCount) { if (await db.collection<Row>("events").findOne({ _id: id(eventId), userId })) fail(409, "EVENT_CHANGED", "This event changed elsewhere. Refresh and try again."); fail(404, "EVENT_NOT_FOUND", "This event is no longer available."); }
}
export async function detachSubjectEvents(db: Db, session: ClientSession, userId: string, subjectId: string) {
  await db.collection("events").updateMany({ userId, subjectId }, { $set: { subjectId: null, updatedAt: new Date() }, $inc: { version: 1 } }, { session });
}
