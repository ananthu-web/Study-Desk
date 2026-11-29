import { readSession } from "@/server/auth/session";
import { getAuthConfig } from "@/server/auth/config";
import { SubjectError } from "@/server/subjects/service";
import { subjectJson } from "@/server/subjects/http";
import { focusAction, focusState, saveFocusSettings } from "@/server/focus/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function response(data: unknown, status = 200) { return Response.json(data, { status, headers: { "Cache-Control": "no-store" } }); }
async function handle(request: Request) {
  try {
    if (request.method !== "GET" && !getAuthConfig().trustedOrigins.includes(request.headers.get("origin") || "")) return response({ message: "Make this change from StudyDesk." }, 403);
    const session = await readSession(request.headers);
    if (!session) return response({ message: "Your session ended. Please sign in again." }, 401);
    if (request.method === "POST") await focusAction(session.user.id, await subjectJson(request));
    if (request.method === "PATCH") await saveFocusSettings(session.user.id, await subjectJson(request));
    return response(await focusState(session.user.id, new URL(request.url).searchParams.get("timezone")));
  } catch (error) {
    if (error instanceof SubjectError) return response({ code: error.code, message: error.message }, error.status);
    return response({ message: "Your timer couldn’t sync. Reconnect and try again." }, 503);
  }
}
export { handle as GET, handle as POST, handle as PATCH };
