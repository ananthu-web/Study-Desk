import { readSession } from "@/server/auth/session";
import { getDatabase } from "@/server/db/mongodb";
import { taskContext } from "@/server/focus/task-context";
import { reply, planError } from "@/server/plans/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await readSession(request.headers);
    if (!session) return reply({ message: "Your session ended. Please sign in again." }, 401);
    const { id } = await context.params, { db } = await getDatabase(), now = new Date();
    return reply({ ...await taskContext(db, session.user.id, id, now), serverNow: +now });
  } catch (error) { return planError(error); }
}
