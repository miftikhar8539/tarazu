import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import type { Actor } from "@/server/problem";

export const owner: Actor = { id: 1, name: "Sana", role: "owner" };
export const staff: Actor = { id: 2, name: "Bilal", role: "staff" };

/** A fresh PostgreSQL in memory with one customer and two products. */
export async function openShop() {
  const db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: "drizzle" });
  await db.insert(schema.users).values([
    { name: "Sana", email: "sana@example.com", passwordHash: "x", role: "owner" },
    { name: "Bilal", email: "bilal@example.com", passwordHash: "x", role: "staff" },
  ]);
  await db.insert(schema.settings).values({ company: "Test shop", taxRate: 1800, nextNumber: 1001 });
  await db.insert(schema.customers).values({ name: "Al Noor School" });
  await db.insert(schema.products).values([
    { code: "PAP", name: "Paper", unit: "reams", price: 145000, cost: 121000, stock: 10 },
    { code: "PEN", name: "Pens", unit: "boxes", price: 65050, cost: 47000, stock: 3 },
  ]);
  return db;
}
