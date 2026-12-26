import "server-only";
import { and, asc, desc, eq, gte, ilike, isNotNull, lt, lte, or, type SQL, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { activity, customers, invoiceLines, invoices, payments, products, settings, stockMoves, users } from "@/db/schema";
import { addDays, today } from "@/lib/format";

export const PER_PAGE = 20;
const like = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
const n = (value: SQL) => sql<number>`coalesce(${value}, 0)`.mapWith(Number);
const total = sql<number>`count(*) over ()`.mapWith(Number);
const owed = sql`${invoices.total} - ${invoices.paid}`;

export const getSettings = async () => (await getDb().select().from(settings))[0];

export async function dashboard() {
  const db = getDb();
  const now = today();
  const month = now.slice(0, 7);
  const first = `${month}-01`;
  const start = new Date(Date.UTC(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 6, 1)).toISOString().slice(0, 10);
  const issued = eq(invoices.status, "issued");

  const [[sold], [received], [open], late, low, months] = await Promise.all([
    db.select({ sum: n(sql`sum(${invoices.total})`), n: n(sql`count(*)`) }).from(invoices).where(and(issued, gte(invoices.issuedOn, first))),
    db.select({ sum: n(sql`sum(${payments.amount})`) }).from(payments).where(gte(payments.paidOn, first)),
    db.select({ sum: n(sql`sum(${owed})`), late: n(sql`sum(${owed}) filter (where ${invoices.dueOn} < ${now})`) }).from(invoices).where(issued),
    db.select({ id: invoices.id, number: invoices.number, dueOn: invoices.dueOn, owed: n(owed), customer: customers.name })
      .from(invoices).innerJoin(customers, eq(customers.id, invoices.customerId))
      .where(and(issued, lt(invoices.dueOn, now), sql`${owed} > 0`)).orderBy(asc(invoices.dueOn)).limit(6),
    db.select().from(products).where(and(eq(products.active, true), lte(products.stock, products.reorderAt))).orderBy(asc(products.stock)).limit(6),
    db.select({ month: sql<string>`to_char(${invoices.issuedOn}, 'YYYY-MM')`.as("month"), sum: n(sql`sum(${invoices.total})`) })
      .from(invoices).where(and(issued, gte(invoices.issuedOn, start))).groupBy(sql`1`),
  ]);
  const byMonth = new Map(months.map((m) => [m.month, m.sum]));
  const series = Array.from({ length: 6 }, (_, i) => {
    const key = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7);
    return { month: key, sum: byMonth.get(key) ?? 0 };
  });
  return { month, sold: sold.sum, invoices: sold.n, received: received.sum, owed: open.sum, late: open.late, lateList: late, low, series };
}

export function listProducts(q: string, show: string, page: number) {
  return getDb().select({ item: products, total }).from(products).where(and(
    q ? or(ilike(products.name, like(q)), ilike(products.code, like(q))) : undefined,
    show === "archived" ? eq(products.active, false) : eq(products.active, true),
    show === "low" ? lte(products.stock, products.reorderAt) : undefined,
  )).orderBy(asc(products.name)).limit(PER_PAGE).offset((page - 1) * PER_PAGE);
}

export async function getProduct(id: number) {
  const db = getDb();
  const [item] = await db.select().from(products).where(eq(products.id, id));
  if (!item) return null;
  const moves = await db.select({ move: stockMoves, who: users.name }).from(stockMoves)
    .leftJoin(users, eq(users.id, stockMoves.createdBy)).where(eq(stockMoves.productId, id)).orderBy(desc(stockMoves.id)).limit(30);
  return { item, moves };
}

export function listCustomers(q: string, page: number) {
  return getDb().select({
    id: customers.id, name: customers.name, city: customers.city, phone: customers.phone, total,
    owed: n(sql`sum(${owed}) filter (where ${invoices.status} = 'issued')`),
    bought: n(sql`sum(${invoices.total}) filter (where ${invoices.status} = 'issued')`),
  }).from(customers).leftJoin(invoices, eq(invoices.customerId, customers.id))
    .where(q ? or(ilike(customers.name, like(q)), ilike(customers.city, like(q)), ilike(customers.phone, like(q))) : undefined)
    .groupBy(customers.id).orderBy(asc(customers.name)).limit(PER_PAGE).offset((page - 1) * PER_PAGE);
}

export async function getCustomer(id: number) {
  const db = getDb();
  const [customer] = await db.select().from(customers).where(eq(customers.id, id));
  if (!customer) return null;
  const list = await invoiceRows(eq(invoices.customerId, id), 50, 0);
  return { customer, list };
}

export const invoiceRows = (where: SQL | undefined, limit: number, offset: number) =>
  getDb().select({
    id: invoices.id, number: invoices.number, status: invoices.status, issuedOn: invoices.issuedOn, dueOn: invoices.dueOn,
    sum: invoices.total, paid: invoices.paid, customer: customers.name, total,
  }).from(invoices).innerJoin(customers, eq(customers.id, invoices.customerId))
    .where(where).orderBy(desc(sql`coalesce(${invoices.number}, 2147483647)`), desc(invoices.id)).limit(limit).offset(offset);

export function listInvoices(q: string, show: string, page: number) {
  const issued = eq(invoices.status, "issued");
  const filter: Record<string, SQL | undefined> = {
    unpaid: and(issued, sql`${owed} > 0`),
    late: and(issued, sql`${owed} > 0`, lt(invoices.dueOn, today())),
    paid: and(issued, sql`${owed} = 0`),
    draft: eq(invoices.status, "draft"),
    cancelled: eq(invoices.status, "void"),
  };
  return invoiceRows(and(
    filter[show],
    q ? or(ilike(customers.name, like(q)), /^\d{1,9}$/.test(q) ? eq(invoices.number, Number(q)) : undefined) : undefined,
  ), PER_PAGE, (page - 1) * PER_PAGE);
}

export async function getInvoice(id: number) {
  const db = getDb();
  const [row] = await db.select({ invoice: invoices, customer: customers }).from(invoices)
    .innerJoin(customers, eq(customers.id, invoices.customerId)).where(eq(invoices.id, id));
  if (!row) return null;
  const [lines, paid] = await Promise.all([
    db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, id)).orderBy(asc(invoiceLines.id)),
    db.select().from(payments).where(eq(payments.invoiceId, id)).orderBy(asc(payments.paidOn), asc(payments.id)),
  ]);
  return { ...row, lines, payments: paid };
}

/** What the invoice form needs. The purchase cost is not sent to the browser. */
export async function formChoices() {
  const db = getDb();
  const [goods, buyers, shop] = await Promise.all([
    db.select({ id: products.id, code: products.code, name: products.name, unit: products.unit, price: products.price, stock: products.stock })
      .from(products).where(eq(products.active, true)).orderBy(asc(products.name)),
    db.select({ id: customers.id, name: customers.name, city: customers.city }).from(customers).orderBy(asc(customers.name)),
    getSettings(),
  ]);
  const now = today();
  return { goods, buyers, taxRate: shop.taxRate, today: now, due: addDays(now, shop.dueDays) };
}

export const listPeople = () => getDb().select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active }).from(users).orderBy(asc(users.name));
export const listActivity = (page: number) => getDb().select({ entry: activity, total }).from(activity).orderBy(desc(activity.createdAt), desc(activity.id)).limit(40).offset((page - 1) * 40);

export const exportInvoices = () => getDb().select({
  number: invoices.number, customer: customers.name, city: customers.city, status: invoices.status, issuedOn: invoices.issuedOn, dueOn: invoices.dueOn,
  subtotal: invoices.subtotal, tax: invoices.tax, total: invoices.total, paid: invoices.paid,
}).from(invoices).innerJoin(customers, eq(customers.id, invoices.customerId)).where(isNotNull(invoices.number)).orderBy(asc(invoices.number));
export const exportProducts = () => getDb().select().from(products).orderBy(asc(products.code));
