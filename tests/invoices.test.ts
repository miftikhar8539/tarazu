import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { activity, invoiceLines, invoices, payments, products, settings, stockMoves } from "@/db/schema";
import { today } from "@/lib/format";
import { deleteDraft, recordPayment, removePayment, saveInvoice, voidInvoice } from "@/server/invoices";
import { openShop, owner, staff } from "./shop";

let db: Db;
beforeEach(async () => { db = await openShop(); });

const order = (lines: [number, number][], more = {}) => ({
  customerId: 1, issuedOn: "2026-12-20", dueOn: "2027-01-03", lines: lines.map(([productId, quantity]) => ({ productId, quantity })), ...more,
});
const stock = async () => (await db.select({ n: products.stock }).from(products).orderBy(asc(products.id))).map((p) => p.n);
const get = async (id: number) => (await db.select().from(invoices).where(eq(invoices.id, id)))[0];

describe("issuing", () => {
  it("numbers the invoice, adds tax and takes the goods out of stock", async () => {
    const id = await saveInvoice(db, staff, order([[1, 4], [2, 1]]), true);
    expect(await get(id)).toMatchObject({ number: 1001, status: "issued", subtotal: 645050, tax: 116109, total: 761159, paid: 0 });
    expect(await stock()).toEqual([6, 2]);
    expect(await db.select().from(stockMoves).orderBy(asc(stockMoves.productId))).toMatchObject([{ change: -4, balance: 6, reason: "sold" }, { change: -1, balance: 2 }]);
    expect((await db.select().from(activity))[0].what).toContain("issued invoice 1001 to Al Noor School");
  });

  it("sells nothing when one product is short", async () => {
    await expect(saveInvoice(db, staff, order([[1, 4], [2, 4]]), true)).rejects.toThrow("Only 3 boxes of Pens left");
    expect(await stock()).toEqual([10, 3]);
    expect(await db.select().from(invoices)).toHaveLength(0);
    expect((await db.select().from(settings))[0].nextNumber).toBe(1001);
  });

  it("adds up the same product on two lines before it checks the stock", async () => {
    await expect(saveInvoice(db, staff, order([[2, 2], [2, 2]]), true)).rejects.toThrow("Only 3 boxes");
  });

  it("lets only one of two sales have the last goods", async () => {
    const both = await Promise.allSettled([saveInvoice(db, staff, order([[2, 2]]), true), saveInvoice(db, owner, order([[2, 2]]), true)]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stock()).toEqual([10, 1]);
  });

  it("ignores a price sent by the browser", async () => {
    const input = order([[1, 1]]);
    Object.assign(input.lines[0], { price: 1 });
    expect((await get(await saveInvoice(db, staff, input, true))).subtotal).toBe(145000);
  });

  it("keeps old invoices as they were when a price changes", async () => {
    const id = await saveInvoice(db, staff, order([[1, 1]]), true);
    await db.update(products).set({ price: 999900, name: "New paper" }).where(eq(products.id, 1));
    expect((await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, id)))[0]).toMatchObject({ name: "Paper", price: 145000 });
  });

  it("refuses products that are not sold any more, unknown customers and wrong dates", async () => {
    await db.update(products).set({ active: false }).where(eq(products.id, 2));
    await expect(saveInvoice(db, staff, order([[2, 1]]), true)).rejects.toThrow("no longer sold");
    await expect(saveInvoice(db, staff, order([[1, 1]], { customerId: 99 }), true)).rejects.toThrow("Choose a customer");
    await expect(saveInvoice(db, staff, order([[1, 1]], { dueOn: "2026-12-01" }), true)).rejects.toThrow("before the invoice date");
  });
});

describe("drafts", () => {
  it("leave the stock and the numbering alone, and can be issued later", async () => {
    const id = await saveInvoice(db, staff, order([[1, 2]]), false);
    expect(await get(id)).toMatchObject({ number: null, status: "draft" });
    expect(await stock()).toEqual([10, 3]);
    expect(await saveInvoice(db, staff, order([[1, 5]], { id }), true)).toBe(id);
    expect(await get(id)).toMatchObject({ number: 1001, status: "issued" });
    expect(await db.select().from(invoiceLines)).toHaveLength(1);
    expect(await stock()).toEqual([5, 3]);
  });

  it("cannot change or delete an invoice after it is issued", async () => {
    const id = await saveInvoice(db, staff, order([[1, 2]]), true);
    await expect(saveInvoice(db, staff, order([[1, 1]], { id }), true)).rejects.toThrow("already issued");
    await expect(deleteDraft(db, staff, id)).rejects.toThrow("Only drafts");
    expect(await stock()).toEqual([8, 3]);
  });
});

describe("payments", () => {
  const pay = (invoiceId: number, amount: number, paidOn = "2026-12-21") => recordPayment(db, staff, { invoiceId, amount, method: "cash", paidOn });

  it("lower what is owed and never go above it", async () => {
    const id = await saveInvoice(db, staff, order([[1, 1]]), true); // Rs 1,711 with tax
    await pay(id, 100000);
    await expect(pay(id, 71101)).rejects.toThrow("Only Rs 711 is still owed");
    await pay(id, 71100);
    expect((await get(id)).paid).toBe(171100);
    await expect(pay(id, 1)).rejects.toThrow("already paid");
  });

  it("cannot be dated in the future or booked on a draft", async () => {
    const id = await saveInvoice(db, staff, order([[1, 1]]), true);
    await expect(pay(id, 100, "2099-01-01")).rejects.toThrow("in the future");
    await expect(pay(await saveInvoice(db, staff, order([[1, 1]]), false), 100, today())).rejects.toThrow("issued invoice");
  });

  it("can be removed by the owner only", async () => {
    const id = await saveInvoice(db, staff, order([[1, 1]]), true);
    await pay(id, 5000);
    const [{ id: payment }] = await db.select().from(payments);
    await expect(removePayment(db, staff, payment)).rejects.toThrow("Only the owner");
    await removePayment(db, owner, payment);
    await expect(removePayment(db, owner, payment)).rejects.toThrow("already removed");
    expect((await get(id)).paid).toBe(0);
  });
});

describe("cancelling", () => {
  it("puts the goods back once and keeps the number used", async () => {
    const id = await saveInvoice(db, staff, order([[1, 4], [2, 1]]), true);
    await expect(voidInvoice(db, staff, id)).rejects.toThrow("Only the owner");
    await voidInvoice(db, owner, id);
    await expect(voidInvoice(db, owner, id)).rejects.toThrow("issued invoice");
    expect(await stock()).toEqual([10, 3]);
    expect((await get(await saveInvoice(db, staff, order([[1, 1]]), true))).number).toBe(1002);
  });

  it("asks to remove payments first", async () => {
    const id = await saveInvoice(db, staff, order([[1, 1]]), true);
    await recordPayment(db, staff, { invoiceId: id, amount: 100, method: "bank", paidOn: "2026-12-21" });
    await expect(voidInvoice(db, owner, id)).rejects.toThrow("Remove them first");
  });
});
