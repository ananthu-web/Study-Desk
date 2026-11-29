export type EventKind = "exam" | "deadline" | "event";
export type CalEvent = { id: string; title: string; notes: string; subjectId: string | null; date: string; time: string | null; kind: EventKind; version: number };
export type EventInput = Pick<CalEvent, "title" | "notes" | "subjectId" | "date" | "time" | "kind">;
export type EventPage = { events: CalEvent[]; more: boolean };
export const eventKinds: { id: EventKind; label: string }[] = [{ id: "exam", label: "Exam" }, { id: "deadline", label: "Deadline" }, { id: "event", label: "Other" }];
