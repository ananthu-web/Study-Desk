import "server-only";
import { ObjectId, type Db, type ClientSession } from "mongodb";
import { SubjectError } from "@/server/subjects/service";
import { advance, accrue, type FocusRecord } from "./clock";
import type { TaskContext, TaskFinishChoice } from "@/components/focus/types";

type TaskRow = { _id: ObjectId; userId: string; title: string; subjectId: string | null; minutes: number | null; completed: boolean; version: number };
type SessionRow = FocusRecord & { _id: ObjectId };
export type TaskSettlement = { endStudy?: boolean; sessionId?: string; sessionVersion?: number };
function fail(code: string, message: string): never { throw new SubjectError(409, code, message); }
export function taskObjectId(value: unknown) {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) throw new SubjectError(404, "PLAN_NOT_FOUND", "This task is no longer available.");
  return new ObjectId(value);
}
export async function ownedTask(db: Db, userId: string, taskId: string, session?: ClientSession): Promise<TaskContext> {
  const row = await db.collection<TaskRow>("plans").findOne({ _id: taskObjectId(taskId), userId }, { session });
  if (!row) throw new SubjectError(404, "PLAN_NOT_FOUND", "This task is no longer available.");
  return { id: String(row._id), title: row.title, subjectId: row.subjectId, minutes: row.minutes, completed: row.completed, version: row.version };
}
/** One bounded aggregate for a loaded page; the same credited intervals feed every total. */
export async function taskStudyTotals(db: Db, userId: string, taskIds: string[], now = new Date(), session?: ClientSession) {
  if (!taskIds.length) return new Map<string, number>();
  const rows = await db.collection("study_sessions").aggregate<{ _id: string; ms: number }>([
    { $match: { userId, taskId: { $in: taskIds } } },
    { $group: { _id: "$taskId", ms: { $sum: { $add: [
      { $ifNull: ["$studyMs", 0] },
      { $cond: [{ $and: [{ $eq: ["$status", "running"] }, { $eq: ["$phase", "study"] }, { $ne: ["$runningSince", null] }, { $ne: ["$endsAt", null] }] },
        { $max: [0, { $subtract: [{ $min: [now, "$endsAt"] }, "$runningSince"] }] }, 0] },
    ] } } } },
  ], { session }).toArray();
  return new Map(rows.map(row => [row._id, row.ms]));
}
export async function taskContext(db: Db, userId: string, taskId: string, now = new Date(), session?: ClientSession) {
  const task = await ownedTask(db, userId, taskId, session), totals = await taskStudyTotals(db, userId, [taskId], now, session);
  const studiedMs = totals.get(taskId) || 0, remainingEstimateMs = task.minutes === null ? null : Math.max(0, task.minutes * 60000 - studiedMs);
  return { task, studiedMs, remainingEstimateMs, taskBlockMs: remainingEstimateMs ? Math.min(180 * 60000, remainingEstimateMs) : null };
}
export async function pendingTaskChoice(db: Db, userId: string, session?: ClientSession): Promise<TaskFinishChoice | null> {
  const row = await db.collection<SessionRow>("study_sessions").findOne({ userId, taskId: { $type: "string" }, completionChoice: "pending", $or: [{ phase: "break" }, { status: { $in: ["ready", "ended"] } }] }, { sort: { startedAt: -1 }, session });
  if (!row?.taskId) return null;
  const task = await db.collection<TaskRow>("plans").findOne({ _id: taskObjectId(row.taskId), userId, completed: false }, { session });
  return task ? { sessionId: String(row._id), sessionVersion: row.version, taskId: row.taskId, taskVersion: task.version, title: task.title } : null;
}
/** Called inside the Planner transaction, so time settlement and completion succeed together. */
export async function settleTaskCompletion(db: Db, session: ClientSession, userId: string, taskId: string, options: TaskSettlement = {}) {
  const row = await db.collection<SessionRow>("study_sessions").findOne({ userId, taskId, active: true }, { session });
  if (row) {
    const now = new Date(), next = advance(row, now) as SessionRow;
    if (next.phase === "study" && (next.status === "running" || next.status === "paused")) {
      if (!options.endStudy) fail("TASK_TIMER_ACTIVE", "This task has a study timer. Save its study time and complete the task from Focus, or confirm ending that session.");
      if (options.sessionId !== String(row._id) || options.sessionVersion !== row.version) fail("FOCUS_CHANGED", "The timer changed elsewhere. Refresh before completing this task.");
      Object.assign(next, accrue(next, now), { active: false, status: "ended", endedAt: now });
    } else if (options.sessionId && (options.sessionId !== String(row._id) || options.sessionVersion !== row.version)) fail("FOCUS_CHANGED", "The timer changed elsewhere. Refresh before completing this task.");
    next.completionChoice = "complete"; next.version = row.version + 1;
    await db.collection<SessionRow>("study_sessions").replaceOne({ _id: row._id, userId, version: row.version }, next, { session });
  } else if (options.endStudy) fail("FOCUS_CHANGED", "This study timer has changed or ended. Refresh before completing this task.");
  await db.collection("study_sessions").updateMany({ userId, taskId, completionChoice: "pending" }, { $set: { completionChoice: "complete" }, $inc: { version: 1 } }, { session });
}
/** Task deletion keeps credited history and stops only its own active timer. */
export async function endTaskFocus(db: Db, session: ClientSession, userId: string, taskId: string) {
  const row = await db.collection<SessionRow>("study_sessions").findOne({ userId, taskId, active: true }, { session });
  if (row) {
    const now = new Date(), next = accrue(advance(row, now), now) as SessionRow;
    Object.assign(next, { active: false, status: "ended", endedAt: now, completionChoice: "later", version: row.version + 1 });
    await db.collection<SessionRow>("study_sessions").replaceOne({ _id: row._id, userId, version: row.version }, next, { session });
  }
  await db.collection("study_sessions").updateMany({ userId, taskId, completionChoice: "pending" }, { $set: { completionChoice: "later" }, $inc: { version: 1 } }, { session });
}
