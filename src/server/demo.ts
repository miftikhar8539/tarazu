import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { activity, customers, invoiceLines, invoices, loginAttempts, payments, products, sessions, settings, stockMoves, users } from "@/db/schema";
import { addDays, taxOn, today } from "@/lib/format";
import { hashPassword } from "./people";

export const DEMO = { owner: "owner@tarazu.test", staff: "staff@tarazu.test" } as const;
export const isDemoAccount = (email: string) => email === DEMO.owner || email === DEMO.staff;

// code, name, unit, price, cost, reorder at, stock today
const GOODS = [
  ["PAP-A4", "A4 paper, 80 gsm", "reams", 1450, 1210, 40, 186],
  ["PAP-LEG", "Legal paper, 80 gsm", "reams", 1720, 1440, 20, 14],
  ["REG-200", "Register, 200 pages", "pieces", 480, 340, 60, 312],
  ["REG-400", "Register, 400 pages", "pieces", 820, 610, 40, 95],
  ["PEN-BLU", "Ball pen, blue", "boxes", 650, 470, 30, 22],
  ["PEN-BLK", "Ball pen, black", "boxes", 650, 470, 30, 71],
  ["MRK-BRD", "Board marker", "boxes", 1150, 860, 25, 58],
  ["FIL-BOX", "Box file", "pieces", 390, 275, 80, 240],
  ["FIL-CLR", "Clear folder", "packs", 560, 395, 30, 0],
  ["INK-BLK", "Printer ink, black", "bottles", 1900, 1480, 15, 33],
  ["STP-NO10", "Stapler, no. 10", "pieces", 740, 520, 20, 47],
  ["ENV-A4", "Envelopes, A4", "packs", 980, 720, 25, 64],
] as const;

const BUYERS = [
  ["Al Noor Public School", "Lahore"], ["Hassan Book Centre", "Gujranwala"], ["City Copy House", "Lahore"],
  ["Sialkot Grammar School", "Sialkot"], ["Karim & Sons Stationers", "Faisalabad"], ["Rehman Law Associates", "Lahore"],
  ["Model Town Tuition Centre", "Lahore"],
] as const;

// days ago, buyer, [product, quantity] pairs, share paid in percent, paid after this many days
const SALES: [number, number, [number, number][], number, number][] = [
  [158, 0, [[0, 60], [2, 120], [6, 10]], 100, 9], [149, 2, [[0, 40], [9, 12]], 100, 0], [131, 1, [[2, 200], [3, 80], [4, 25]], 100, 21],
  [118, 4, [[7, 150], [8, 40], [10, 15]], 100, 12], [103, 3, [[0, 80], [2, 160], [5, 20]], 100, 16], [96, 5, [[1, 30], [7, 60]], 100, 3],
  [84, 2, [[0, 50], [9, 10], [11, 12]], 100, 0], [71, 0, [[2, 180], [3, 60], [6, 14]], 100, 13], [63, 1, [[2, 220], [4, 30], [5, 30]], 100, 18],
  [52, 6, [[0, 15], [6, 6]], 100, 1], [44, 4, [[7, 180], [8, 55], [11, 20]], 100, 14], [37, 3, [[0, 90], [2, 140], [3, 50]], 60, 15],
  [29, 5, [[1, 24], [7, 40], [10, 6]], 100, 5], [23, 0, [[0, 70], [2, 150], [6, 12]], 50, 10], [17, 2, [[0, 45], [9, 14]], 100, 0],
  [12, 1, [[3, 90], [4, 28], [5, 24]], 0, 0], [8, 6, [[0, 12], [6, 5], [11, 6]], 100, 2], [5, 4, [[7, 120], [8, 30], [10, 10]], 40, 3],
  [3, 3, [[0, 55], [2, 90]], 0, 0], [1, 2, [[0, 35], [9, 8], [1, 10]], 100, 0],
];

/**
 * Fills an empty database, and puts the demo back to its first state once a day.
 * Everything visitors typed is removed.
 */
export async function fillDemo(db: Db, onlyIfOld = false) {
  const secret = await hashPassword(randomBytes(24).toString("hex")); // Nobody knows it. The demo buttons do not need it.
  const now = today();
  await db.transaction(async (tx) => {
    // Two first visitors at once: the second waits here, then sees that the work is done.
    await tx.execute(sql`select pg_advisory_xact_lock(1001)`);
    if (onlyIfOld && (await tx.select({ day: settings.demoDay }).from(settings))[0]?.day === now) return;
    await tx.execute(sql`truncate table ${activity}, ${payments}, ${stockMoves}, ${invoiceLines}, ${invoices}, ${customers}, ${products}, ${sessions}, ${loginAttempts}, ${users}, ${settings} restart identity cascade`);
    const [owner, staff] = await tx.insert(users).values([
      { name: "Sana Malik", email: DEMO.owner, role: "owner" as const, passwordHash: secret },
      { name: "Bilal Ahmed", email: DEMO.staff, role: "staff" as const, passwordHash: secret },
    ]).returning();
    const goods = await tx.insert(products).values(GOODS.map(([code, name, unit, price, cost, reorderAt]) => ({
      code, name, unit, price: price * 100, cost: cost * 100, reorderAt,
    }))).returning();
    const buyers = await tx.insert(customers).values(BUYERS.map(([name, city], i) => ({
      name, city, phone: `0300 000 00${10 + i}`, email: `accounts${i + 1}@example.com`,
    }))).returning();

    // The first count is what is on the shelf today plus everything that was sold since.
    const shelf: number[] = GOODS.map((g) => g[6]);
    for (const [, , lines] of SALES) for (const [g, n] of lines) shelf[g] += n;
    await tx.insert(stockMoves).values(goods.map((g, i) => ({
      productId: g.id, change: shelf[i], balance: shelf[i], reason: "received" as const, note: "First count",
      createdBy: owner.id, createdAt: at(now, -170, 9),
    })));

    const rate = 1800;
    let number = 1001;
    for (const [ago, buyer, lines, share, after] of SALES) {
      const day = addDays(now, -ago);
      const rows = lines.map(([g, quantity]) => ({
        productId: goods[g].id, name: goods[g].name, unit: goods[g].unit, price: goods[g].price, quantity, amount: goods[g].price * quantity,
      }));
      const subtotal = rows.reduce((sum, row) => sum + row.amount, 0);
      const tax = taxOn(subtotal, rate);
      const total = subtotal + tax;
// Part payments are rounded to a hundred rupees, like people pay.
      const paid = share === 100 ? total : Math.round((total * share) / 1_000_000) * 10_000;
      const [{ id }] = await tx.insert(invoices).values({
        number, customerId: buyers[buyer].id, status: "issued", issuedOn: day, dueOn: addDays(day, 14), taxRate: rate,
        subtotal, tax, total, paid, createdBy: staff.id, createdAt: at(now, -ago, 11),
      }).returning({ id: invoices.id });
      await tx.insert(invoiceLines).values(rows.map((row) => ({ ...row, invoiceId: id })));
      await tx.insert(stockMoves).values(lines.map(([g, n]) => ({
        productId: goods[g].id, change: -n, balance: (shelf[g] -= n), reason: "sold" as const, note: `Invoice ${number}`,
        invoiceId: id, createdBy: staff.id, createdAt: at(now, -ago, 11),
      })));
      await tx.insert(activity).values({ who: staff.name, link: `/invoices/${id}`, what: `issued invoice ${number} to ${buyers[buyer].name}`, createdAt: at(now, -ago, 11) });
      if (paid) {
        await tx.insert(payments).values({
          invoiceId: id, amount: paid, method: after === 0 ? "cash" : "bank", paidOn: addDays(day, after), createdBy: staff.id, createdAt: at(now, after - ago, 15),
        });
        await tx.insert(activity).values({ who: staff.name, link: `/invoices/${id}`, what: `recorded a payment for invoice ${number}`, createdAt: at(now, after - ago, 15) });
      }
      number++;
    }
    for (const [i, g] of goods.entries()) await tx.update(products).set({ stock: shelf[i] }).where(eq(products.id, g.id));
    await tx.insert(settings).values({
      company: "Malik Paper Traders", address: "Urdu Bazaar, Lahore", phone: "0300 000 0000", taxRate: rate, dueDays: 14, nextNumber: number, demoDay: now,
    });
  });
}

const at = (now: string, days: number, hour: number) => new Date(`${addDays(now, days)}T${String(hour - 5).padStart(2, "0")}:20:00Z`);

/** Demo site only: the first visitor of the day gets fresh sample data. */
export async function refreshDemo(db: Db) {
  const [shop] = await db.select({ day: settings.demoDay }).from(settings);
  if (shop?.day !== today()) await fillDemo(db, true);
}
