import "server-only";
import { SubjectError } from "@/server/subjects/service";
export function reply(value: unknown, status = 200) { return Response.json(value, { status, headers: { "Cache-Control": "no-store" } }); }
export function eventError(error: unknown) { return error instanceof SubjectError ? reply({ code: error.code, message: error.message }, error.status) : reply({ message: "Your calendar couldn’t sync. Reconnect and try again." }, 503); }
