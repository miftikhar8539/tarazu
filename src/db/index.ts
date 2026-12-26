import "server-only";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Works for the live database and for the in-memory one in the tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const store = globalThis as unknown as { tarazuDb?: Db };

export function getDb(): Db {
  if (store.tarazuDb) return store.tarazuDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See the readme.");
  // prepare: false because Neon's connection pooler does not keep prepared statements.
  const client = postgres(url, { max: Number(process.env.DATABASE_MAX ?? 5), prepare: false, idle_timeout: 20 });
  return (store.tarazuDb = drizzle(client, { schema }) as unknown as Db);
}
