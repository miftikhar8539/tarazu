/** Runs before every build: new tables first, then sample data for an empty demo. */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { Db } from "../src/db";
import * as schema from "../src/db/schema";
import { fillDemo } from "../src/server/demo";

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) return console.log("No database is connected yet, so nothing was changed.");
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "drizzle" });
    const [shop] = await db.select().from(schema.settings);
    if (!shop && process.env.DEMO === "true") { await fillDemo(db); console.log("Sample data added."); }
    else if (!shop) { await db.insert(schema.settings).values({ company: "My company" }); }
    console.log("The database is ready.");
  } finally {
    await client.end();
  }
}
main().catch((error) => { console.error(error); process.exit(1); });
