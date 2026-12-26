/** npm run add-owner -- "Name" email@example.com   The password is read from the OWNER_PASSWORD variable. */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { hashPassword } from "../src/server/people";

async function main() {
  const [name, email] = process.argv.slice(2);
  const password = process.env.OWNER_PASSWORD ?? "";
  if (!name || !email?.includes("@") || password.length < 10 || !process.env.DATABASE_URL) {
    throw new Error('Set DATABASE_URL and OWNER_PASSWORD (10 characters or more), then run: npm run add-owner -- "Name" email@example.com');
  }
  const client = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
  await drizzle(client, { schema }).insert(schema.users).values({ name, email: email.toLowerCase(), role: "owner", passwordHash: await hashPassword(password) });
  await client.end();
  console.log(`${name} can log in now.`);
}
main().catch((error) => { console.error(error.message); process.exit(1); });
