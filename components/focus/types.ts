import type { Subject } from "@/components/subjects/subject-data";
export type ActiveFocus = {
  id: string; subjectId: string; subjectName: string; phase: "study" | "break";
  status: "running" | "paused" | "ready" | "ended"; version: number;
  remainingMs: number; endsAt: number | null; studyMs: number; startedAt: number; totalMs: number;
};
export type FocusState = {
  serverNow: number; active: ActiveFocus | null; subjects: Subject[];
  settings: { goalMinutes: number; timezone: string; studyMinutes: number; breakMinutes: number };
  today: { date: string; startsAt: number; endsAt: number; totalSeconds: number; subjects: { subjectId: string; name: string; seconds: number; goalMinutes: number | null }[] };
  recent: { id: string; name: string; seconds: number; startedAt: number; status: string }[];
};
export type FocusAction = "start" | "pause" | "resume" | "skip-break" | "end";
