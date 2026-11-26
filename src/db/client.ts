import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

/**
 * Production / Vercel: any PostgreSQL (Neon, Supabase, …) via DATABASE_URL.
 * Local development without DATABASE_URL: an embedded PGlite database in ./.data/pglite.
 */
export function createDb(): DB {
  const url = databaseUrl();
  if (url) {
    // TLS is controlled by the connection string (Neon/Supabase URLs include sslmode=require).
    const pool = new Pool({ connectionString: url, max: 5 });
    return drizzlePg(pool, { schema });
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Postgres database (e.g. Neon) to this Vercel project.");
  }
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  // PGlite and node-postgres drizzle instances share the PgDatabase query API.
  return drizzlePglite(client, { schema }) as unknown as DB;
}
