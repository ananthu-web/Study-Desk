import { readSession } from "@/server/auth/session";
import { getAuthConfig } from "@/server/auth/config";
import { subjectJson } from "@/server/subjects/http";
import { reply, eventError } from "@/server/calendar/http";
import { createEvent, listEvents } from "@/server/calendar/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) { return handle(request); }
export async function POST(request: Request) { return handle(request); }
async function handle(request: Request) {
  try {
    if (request.method !== "GET" && !getAuthConfig().trustedOrigins.includes(request.headers.get("origin") || "")) return reply({ message: "Make this change from StudyDesk." }, 403);
    const session = await readSession(request.headers);
    if (!session) return reply({ message: "Your session ended. Please sign in again." }, 401);
    if (request.method === "POST") return reply({ event: await createEvent(session.user.id, await subjectJson(request)) }, 201);
    return reply(await listEvents(session.user.id, new URL(request.url).searchParams));
  } catch (error) { return eventError(error); }
}
