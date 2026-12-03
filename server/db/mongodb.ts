import "server-only";
import { MongoClient } from "mongodb";
import { getAuthConfig } from "@/server/auth/config";

type Connection = { client: MongoClient; db: ReturnType<MongoClient["db"]> };
const shared = globalThis as typeof globalThis & { studyDeskDatabase?: Promise<Connection> };

export function getDatabase(): Promise<Connection> {
  if (!shared.studyDeskDatabase) {
    const { uri, databaseName } = getAuthConfig();
    const client = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000, timeoutMS: 10000 });
    shared.studyDeskDatabase = client.connect().then(() => ({ client, db: client.db(databaseName) })).catch(async (error: unknown) => {
      // Diagnose connection failures without logging URIs, credentials or raw messages.
      const detail = error as { name?: string; code?: string | number; cause?: { code?: string | number }; reason?: { servers?: Map<string, { error?: { code?: string | number; cause?: { code?: string | number } } }> } };
      console.error("[studydesk] database_connection_failed", JSON.stringify({
        name: detail?.name, code: detail?.code, causeCode: detail?.cause?.code,
        serverCodes: detail?.reason?.servers ? [...detail.reason.servers.values()].map(server => ({ code: server.error?.code, causeCode: server.error?.cause?.code })) : undefined,
      }));
      shared.studyDeskDatabase = undefined;
      await client.close().catch(() => undefined);
      throw new Error("Database connection unavailable.");
    });
  }
  return shared.studyDeskDatabase;
}
