import { and, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { activity, customers, products, settings, stockMoves } from "@/db/schema";
import { count } from "@/lib/format";
import { type Actor, ownerOnly, Problem } from "./problem";

export type ProductInput = { id?: number; code: string; name: string; unit: string; price: number; cost: number; reorderAt: number; active: boolean };

export async function saveProduct(db: Db, actor: Actor, { id, ...values }: ProductInput): Promise<number> {
  ownerOnly(actor);
  const [twin] = await db.select({ name: products.name }).from(products)
    .where(and(sql`lower(${products.code}) = lower(${values.code})`, id ? ne(products.id, id) : undefined));
  if (twin) throw new Problem(`${twin.name} already has this code. Use another one.`, "code");

  const [saved] = id
    ? await db.update(products).set(values).where(eq(products.id, id)).returning({ id: products.id })
    : await db.insert(products).values(values).returning({ id: products.id });
  if (!saved) throw new Problem("This product no longer exists.");
  await db.insert(activity).values({ who: actor.name, link: `/stock/${saved.id}`, what: `${id ? "changed" : "added"} ${values.name}` });
  return saved.id;
}

/** Goods that arrived, or a new count of the shelf. Every change leaves a line in the stock book. */
export async function changeStock(
  db: Db, actor: Actor,
  input: { productId: number; kind: "received" | "corrected"; quantity: number; note: string },
) {
  if (input.kind === "corrected") {
    ownerOnly(actor);
    if (!input.note) throw new Problem("Write why the count is different, for example “2 broken”.", "note");
  }
  await db.transaction(async (tx) => {
    const [item] = await tx.select().from(products).where(eq(products.id, input.productId)).for("update");
    if (!item) throw new Problem("This product no longer exists.");
    const balance = input.kind === "received" ? item.stock + input.quantity : input.quantity;
    if (balance === item.stock) throw new Problem(input.kind === "received" ? "Enter how many arrived." : "That is the same as the count we already have.", "quantity");
    if (balance > 1_000_000) throw new Problem("That is more than a shelf can hold. Check the number.", "quantity");
    await tx.update(products).set({ stock: balance }).where(eq(products.id, item.id));
    await tx.insert(stockMoves).values({
      productId: item.id, change: balance - item.stock, balance, reason: input.kind, note: input.note, createdBy: actor.id,
    });
    await tx.insert(activity).values({
      who: actor.name, link: `/stock/${item.id}`,
      what: input.kind === "received" ? `received ${count(input.quantity)} ${item.unit} of ${item.name}` : `corrected ${item.name} to ${count(balance)} ${item.unit}`,
    });
  });
}

export async function saveCustomer(
  db: Db, actor: Actor,
  { id, ...values }: { id?: number; name: string; phone: string; email: string; city: string },
): Promise<number> {
  const [saved] = id
    ? await db.update(customers).set(values).where(eq(customers.id, id)).returning({ id: customers.id })
    : await db.insert(customers).values(values).returning({ id: customers.id });
  if (!saved) throw new Problem("This customer no longer exists.");
  await db.insert(activity).values({ who: actor.name, link: `/customers/${saved.id}`, what: `${id ? "changed" : "added"} customer ${values.name}` });
  return saved.id;
}

export async function saveSettings(
  db: Db, actor: Actor,
  values: { company: string; address: string; phone: string; taxRate: number; dueDays: number },
) {
  ownerOnly(actor);
  await db.update(settings).set(values);
  await db.insert(activity).values({ who: actor.name, link: "/admin/settings", what: "changed the company settings" });
}
