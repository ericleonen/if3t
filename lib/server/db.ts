import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

const g = globalThis as unknown as { __if3tDb?: DB };

/** True when a database is configured; without one the app runs local-only. */
export const cloudEnabled = () => !!process.env.DATABASE_URL;

export function getDb(): DB {
  if (g.__if3tDb) return g.__if3tDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // Neon connection strings carry sslmode=require; pg reads it from the URL.
  const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  g.__if3tDb = drizzle(pool, { schema });
  return g.__if3tDb;
}
