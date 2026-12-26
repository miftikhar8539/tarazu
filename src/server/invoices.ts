import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { activity, customers, invoiceLines, invoices, payments, products, settings, stockMoves } from "@/db/schema";
import { count, money, taxOn, today } from "@/lib/format";
import { type Actor, ownerOnly, Problem } from "./problem";

export type InvoiceInput = {
  id?: number;
  customerId: number;
  issuedOn: string;
  dueOn: string;
  lines: { productId: number; quantity: number }[];
};

/** Totals for the form and for the server, so both always agree. */
export function totals(lines: { price: number; quantity: number }[], taxRate: number) {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const tax = taxOn(subtotal, taxRate);
  return { subtotal, tax, total: subtotal + tax };
}

/**
 * Saves a draft, or issues the invoice. Issuing gives it a number and takes the goods
 * out of stock. Everything happens in one transaction: all of it or nothing.
 */
export async function saveInvoice(db: Db, actor: Actor, input: InvoiceInput, issue: boolean): Promise<number> {
  if (!input.lines.length) throw new Problem("Add at least one product.", "lines");
  if (input.dueOn < input.issuedOn) throw new Problem("The due date is before the invoice date. Choose a later one.", "dueOn");

  // The same product on two lines counts as one.
  const wanted = new Map<number, number>();
  for (const line of input.lines) wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + line.quantity);

  return db.transaction(async (tx) => {
    const [customer] = await tx.select().from(customers).where(eq(customers.id, input.customerId));
    if (!customer) throw new Problem("Choose a customer from the list.", "customerId");

    if (input.id) {
      const [old] = await tx.select().from(invoices).where(eq(invoices.id, input.id)).for("update");
      if (!old || old.status !== "draft") throw new Problem("This invoice was already issued, so it cannot be changed.");
    }

    // The rows are locked in the same order every time. Two people selling the last
    // item wait for each other, and cannot block each other forever.
    const goods = await tx.select().from(products)
      .where(and(inArray(products.id, [...wanted.keys()]), eq(products.active, true)))
      .orderBy(asc(products.id)).for("update");
    if (goods.length !== wanted.size) throw new Problem("One of the products is no longer sold. Remove it and try again.", "lines");

    if (issue) {
      for (const item of goods) {
        if (wanted.get(item.id)! > item.stock) {
          throw new Problem(
            item.stock ? `Only ${count(item.stock)} ${item.unit} of ${item.name} left. Lower the quantity.` : `${item.name} is out of stock. Remove it.`,
            "lines",
          );
        }
      }
    }

    const [shop] = await tx.select().from(settings).for("update");
    // Prices come from the products table. A price sent by the browser is never used.
    const lines = goods.map((item) => ({
      productId: item.id, name: item.name, unit: item.unit, price: item.price,
      quantity: wanted.get(item.id)!, amount: item.price * wanted.get(item.id)!,
    }));
    const sums = totals(lines, shop.taxRate);
    if (sums.total > 2_000_000_000) throw new Problem("This invoice is too large. Split it in two.", "lines");

    const values = {
      customerId: customer.id, issuedOn: input.issuedOn, dueOn: input.dueOn, taxRate: shop.taxRate, ...sums,
      status: issue ? ("issued" as const) : ("draft" as const),
      number: issue ? shop.nextNumber : null,
    };
    let id = input.id;
    if (id) {
      await tx.update(invoices).set(values).where(eq(invoices.id, id));
      await tx.delete(invoiceLines).where(eq(invoiceLines.invoiceId, id));
    } else {
      [{ id }] = await tx.insert(invoices).values({ ...values, createdBy: actor.id }).returning({ id: invoices.id });
    }
    await tx.insert(invoiceLines).values(lines.map((line) => ({ ...line, invoiceId: id! })));

    if (issue) {
      await tx.update(settings).set({ nextNumber: shop.nextNumber + 1 });
      for (const item of goods) {
        const change = -wanted.get(item.id)!;
        await tx.update(products).set({ stock: item.stock + change }).where(eq(products.id, item.id));
        await tx.insert(stockMoves).values({
          productId: item.id, change, balance: item.stock + change, reason: "sold",
          note: `Invoice ${shop.nextNumber}`, invoiceId: id, createdBy: actor.id,
        });
      }
    }
    await tx.insert(activity).values({
      who: actor.name, link: `/invoices/${id}`,
      what: issue ? `issued invoice ${shop.nextNumber} to ${customer.name}, ${money(sums.total)}` : `saved a draft for ${customer.name}`,
    });
    return id!;
  });
}

async function lockIssued(tx: Pick<Db, "select">, id: number) {
  const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, id)).for("update");
  if (!invoice || invoice.status !== "issued") throw new Problem("This only works for an issued invoice.");
  return invoice;
}

export async function recordPayment(
  db: Db, actor: Actor,
  input: { invoiceId: number; amount: number; method: "cash" | "bank" | "cheque"; paidOn: string },
) {
  if (input.paidOn > today()) throw new Problem("The payment date is in the future. Choose today or an earlier day.", "paidOn");
  await db.transaction(async (tx) => {
    const invoice = await lockIssued(tx, input.invoiceId);
    const owed = invoice.total - invoice.paid;
    if (owed === 0) throw new Problem("This invoice is already paid.");
    if (input.amount > owed) throw new Problem(`Only ${money(owed)} is still owed. Enter that or less.`, "amount");
    await tx.insert(payments).values({ ...input, createdBy: actor.id });
    await tx.update(invoices).set({ paid: invoice.paid + input.amount }).where(eq(invoices.id, invoice.id));
    await tx.insert(activity).values({
      who: actor.name, link: `/invoices/${invoice.id}`, what: `recorded ${money(input.amount)} for invoice ${invoice.number}`,
    });
  });
}

export async function removePayment(db: Db, actor: Actor, paymentId: number) {
  ownerOnly(actor);
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId));
    if (!payment) throw new Problem("This payment was already removed.");
    const invoice = await lockIssued(tx, payment.invoiceId);
    // Counted by the delete itself, so pressing twice cannot subtract twice.
    const gone = await tx.delete(payments).where(eq(payments.id, paymentId)).returning({ amount: payments.amount });
    if (!gone.length) throw new Problem("This payment was already removed.");
    await tx.update(invoices).set({ paid: invoice.paid - gone[0].amount }).where(eq(invoices.id, invoice.id));
    await tx.insert(activity).values({
      who: actor.name, link: `/invoices/${invoice.id}`, what: `removed a payment of ${money(gone[0].amount)} from invoice ${invoice.number}`,
    });
  });
}

/** Cancels an issued invoice and puts the goods back. The number stays used. */
export async function voidInvoice(db: Db, actor: Actor, id: number) {
  ownerOnly(actor);
  await db.transaction(async (tx) => {
    const invoice = await lockIssued(tx, id);
    if (invoice.paid > 0) throw new Problem("This invoice has payments. Remove them first, then cancel it.");
    const lines = await tx.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, id)).orderBy(asc(invoiceLines.productId));
    for (const line of lines) {
      const [item] = await tx.update(products).set({ stock: sql`${products.stock} + ${line.quantity}` })
        .where(eq(products.id, line.productId)).returning({ stock: products.stock });
      await tx.insert(stockMoves).values({
        productId: line.productId, change: line.quantity, balance: item.stock, reason: "returned",
        note: `Invoice ${invoice.number} cancelled`, invoiceId: id, createdBy: actor.id,
      });
    }
    await tx.update(invoices).set({ status: "void" }).where(eq(invoices.id, id));
    await tx.insert(activity).values({ who: actor.name, link: `/invoices/${id}`, what: `cancelled invoice ${invoice.number}` });
  });
}

export async function deleteDraft(db: Db, actor: Actor, id: number) {
  const gone = await db.delete(invoices).where(and(eq(invoices.id, id), eq(invoices.status, "draft"))).returning({ id: invoices.id });
  if (!gone.length) throw new Problem("Only drafts can be deleted.");
  await db.insert(activity).values({ who: actor.name, what: "deleted a draft invoice" });
}
