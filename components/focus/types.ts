import type { Subject } from "@/components/subjects/subject-data";
export type TaskContext = { id: string; title: string; subjectId: string | null; minutes: number | null; completed: boolean; version: number };
export type TaskFinishChoice = { sessionId: string; sessionVersion: number; taskId: string; taskVersion: number; title: string };
export type TaskFocusInfo = { task: TaskContext; studiedMs: number; remainingEstimateMs: number | null; taskBlockMs: number | null; serverNow: number };
export type TaskStart = { taskId: string; taskVersion: number; timingMode: "task" | "pomodoro"; subjectId?: string };
export type ActiveFocus = {
  taskId?: string; taskTitle?: string; timingMode?: "task" | "pomodoro"; taskEstimateMinutes?: number | null; taskSubjectId?: string | null; taskStudiedMs?: number;
  id: string; subjectId: string; subjectName: string; phase: "study" | "break";
  status: "running" | "paused" | "ready" | "ended"; version: number;
  studyDurationMs?: number; breakDurationMs?: number; remainingMs: number; endsAt: number | null; studyMs: number; startedAt: number; totalMs: number;
};
export type FocusState = {
  pendingTask?: TaskFinishChoice | null;
  serverNow: number; active: ActiveFocus | null; subjects: Subject[];
  settings: { goalMinutes: number; timezone: string; studyMinutes: number; breakMinutes: number };
  today: { date: string; startsAt: number; endsAt: number; totalSeconds: number; subjects: { subjectId: string; name: string; seconds: number; goalMinutes: number | null }[] };
  recent: { id: string; name: string; taskId?: string; taskTitle?: string; seconds: number; startedAt: number; status: string }[];
};
export type FocusAction = "start" | "pause" | "resume" | "skip-break" | "end" | "continue-later";
