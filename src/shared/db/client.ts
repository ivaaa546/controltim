import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// En desarrollo se reutiliza la conexión entre recargas para no agotar PostgreSQL.
const global_ = globalThis as unknown as { db?: NodePgDatabase };

export function db(): NodePgDatabase {
  if (!global_.db) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Falta DATABASE_URL en .env.local");

    global_.db = drizzle(new Pool({ connectionString, connectionTimeoutMillis: 5000 }));
  }
  return global_.db;
}
