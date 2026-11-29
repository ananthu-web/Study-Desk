import { readSession } from "@/server/auth/session";
import { getAuthConfig } from "@/server/auth/config";
import { subjectJson } from "@/server/subjects/http";
import { updateEvent, deleteEvent } from "@/server/calendar/service";
import { reply, eventError } from "@/server/calendar/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!getAuthConfig().trustedOrigins.includes(request.headers.get("origin") || "")) return reply({ message: "Make this change from StudyDesk." }, 403);
    const session = await readSession(request.headers);
    if (!session) return reply({ message: "Your session ended. Please sign in again." }, 401);
    const { id } = await context.params, input = await subjectJson(request);
    if (request.method === "DELETE") { await deleteEvent(session.user.id, id, input); return reply({ deleted: true }); }
    return reply({ event: await updateEvent(session.user.id, id, input) });
  } catch (error) { return eventError(error); }
}
export { handle as PATCH, handle as DELETE };
