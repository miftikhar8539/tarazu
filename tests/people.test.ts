import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { customers, invoices, payments, products, sessions, settings, stockMoves, users } from "@/db/schema";
import { today } from "@/lib/format";
import { changeStock, saveProduct, saveSettings } from "@/server/catalog";
import { DEMO, fillDemo, isDemoAccount, refreshDemo } from "@/server/demo";
import { endSession, hashPassword, logIn, saveUser, startSession, whoHas } from "@/server/people";
import { openShop, owner, staff } from "./shop";

let db: Db;
beforeEach(async () => { db = await openShop(); });

describe("log in", () => {
  beforeEach(async () => { await db.update(users).set({ passwordHash: await hashPassword("correct-horse-1") }).where(eq(users.id, 2)); });

  it("opens a session, stores only its fingerprint and ends it", async () => {
    expect(await logIn(db, "bilal@example.com", "correct-horse-1", "1.1.1.1")).toBe(2);
    const { token } = await startSession(db, 2);
    expect((await db.select().from(sessions))[0].id).not.toContain(token);
    expect(await whoHas(db, token)).toMatchObject({ id: 2, role: "staff" });
    expect(await whoHas(db, `${token}x`)).toBeNull();
    await endSession(db, token);
    expect(await whoHas(db, token)).toBeNull();
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await expect(logIn(db, "bilal@example.com", "wrong", "1.1.1.1")).rejects.toThrow("The email or the password is wrong.");
    await expect(logIn(db, "nobody@example.com", "wrong", "1.1.1.1")).rejects.toThrow("The email or the password is wrong.");
  });

  it("makes people wait after five wrong tries, even with the right password", async () => {
    for (let i = 0; i < 5; i++) await expect(logIn(db, "bilal@example.com", "wrong", `1.1.1.${i}`)).rejects.toThrow("wrong");
    await expect(logIn(db, "bilal@example.com", "correct-horse-1", "9.9.9.9")).rejects.toThrow("Too many tries");
  });

  it("does not let old sessions or closed accounts in", async () => {
    const { token } = await startSession(db, 2);
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await whoHas(db, token)).toBeNull();
    const second = await startSession(db, 2);
    await saveUser(db, owner, { id: 2, name: "Bilal", email: "bilal@example.com", role: "staff", active: false, password: "" });
    expect(await whoHas(db, second.token)).toBeNull();
    await expect(logIn(db, "bilal@example.com", "correct-horse-1", "1.1.1.1")).rejects.toThrow("wrong");
  });
});

describe("what staff may not do", () => {
  it("is refused on the server", async () => {
    const no = "Only the owner can do this.";
    await expect(saveProduct(db, staff, { code: "X", name: "X", unit: "x", price: 1, cost: 1, reorderAt: 0, active: true })).rejects.toThrow(no);
    await expect(changeStock(db, staff, { productId: 1, kind: "corrected", quantity: 0, note: "gone" })).rejects.toThrow(no);
    await expect(saveSettings(db, staff, { company: "Mine", address: "", phone: "", taxRate: 0, dueDays: 0 })).rejects.toThrow(no);
    await expect(saveUser(db, staff, { id: 2, name: "Bilal", email: "bilal@example.com", role: "owner", active: true, password: "" })).rejects.toThrow(no);
    expect((await db.select().from(users).where(eq(users.id, 2)))[0].role).toBe("staff");
  });
});

describe("owners", () => {
  it("cannot lock themselves out or use an email twice", async () => {
    const me = { id: 1, name: "Sana", email: "sana@example.com", active: true, password: "" };
    await expect(saveUser(db, owner, { ...me, role: "staff" })).rejects.toThrow("your own access");
    await expect(saveUser(db, owner, { ...me, role: "owner", active: false })).rejects.toThrow("your own access");
    await expect(saveUser(db, owner, { ...me, role: "owner", email: "bilal@example.com" })).rejects.toThrow("already uses");
  });
});

describe("stock", () => {
  it("goes up when goods arrive and is corrected with a reason", async () => {
    await changeStock(db, staff, { productId: 1, kind: "received", quantity: 5, note: "Supplier" });
    await expect(changeStock(db, owner, { productId: 1, kind: "corrected", quantity: 12, note: "" })).rejects.toThrow("why the count is different");
    await changeStock(db, owner, { productId: 1, kind: "corrected", quantity: 12, note: "3 broken" });
    expect((await db.select().from(stockMoves)).map((m) => [m.change, m.balance])).toEqual([[5, 15], [-3, 12]]);
    await expect(db.update(products).set({ stock: -1 })).rejects.toThrow();
  });

  it("keeps product codes unique, whatever the case", async () => {
    await expect(saveProduct(db, owner, { code: "pap", name: "Other", unit: "x", price: 1, cost: 1, reorderAt: 0, active: true })).rejects.toThrow("already has this code");
  });
});

describe("demo data", () => {
  it("adds up: every stock book ends at the stock, every invoice matches its payments", async () => {
    await fillDemo(db);
    for (const item of await db.select().from(products)) {
      const moves = await db.select().from(stockMoves).where(eq(stockMoves.productId, item.id));
      expect(moves.reduce((sum, m) => sum + m.change, 0), item.name).toBe(item.stock);
      expect(Math.min(...moves.map((m) => m.balance)), item.name).toBeGreaterThanOrEqual(0);
    }
    const paid = await db.select().from(payments);
    for (const invoice of await db.select().from(invoices)) {
      expect(paid.filter((p) => p.invoiceId === invoice.id).reduce((sum, p) => sum + p.amount, 0)).toBe(invoice.paid);
    }
    expect(paid.every((p) => p.paidOn <= today())).toBe(true);
  });

  it("comes back once a day and removes what visitors typed", async () => {
    await fillDemo(db);
    await db.insert(customers).values({ name: "Typed by a visitor" });
    await refreshDemo(db);
    expect(await db.select().from(customers)).toHaveLength(8);
    await db.update(settings).set({ demoDay: "2020-01-01" });
    await refreshDemo(db);
    expect(await db.select().from(customers)).toHaveLength(7);
  });

  it("keeps the two demo accounts as they are", async () => {
    await fillDemo(db);
    await expect(saveUser(db, owner, { id: 2, name: "X", email: "x@example.com", role: "staff", active: true, password: "" }, isDemoAccount)).rejects.toThrow("stay as they are");
    expect((await db.select().from(users).where(eq(users.id, 2)))[0].email).toBe(DEMO.staff);
  });
});
