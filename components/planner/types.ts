export type PlanTask = { studiedMs?: number; id: string; title: string; notes: string; subjectId: string | null; dueDate: string | null; minutes: number | null; completed: boolean; completedAt: string | null; version: number };
export type TaskInput = Pick<PlanTask, "title" | "notes" | "subjectId" | "dueDate" | "minutes">;
export type PlanPage = { tasks: PlanTask[]; cursor: string | null };
