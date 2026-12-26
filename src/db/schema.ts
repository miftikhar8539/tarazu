import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, pgEnum, pgTable, serial, text, timestamp, uniqueIndex,
} from "drizzle-orm/pg-core";

// Money is stored in paisa, as whole numbers. 1,250.50 rupees is 125050.

export const role = pgEnum("role", ["owner", "staff"]);
export const invoiceStatus = pgEnum("invoice_status", ["draft", "issued", "void"]);
export const moveReason = pgEnum("move_reason", ["received", "sold", "returned", "corrected"]);
export const paymentMethod = pgEnum("payment_method", ["cash", "bank", "cheque"]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: role("role").notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  createdAt,
});

export const sessions = pgTable("sessions", {
  // SHA-256 of the cookie value. A stolen table does not give working cookies.
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("sessions_user").on(t.userId)]);

export const loginAttempts = pgTable("login_attempts", {
  id: serial("id").primaryKey(),
  key: text("key").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("attempts_key").on(t.key, t.at)]);

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  company: text("company").notNull(),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  // Hundredths of a percent: 1800 is 18%.
  taxRate: integer("tax_rate").notNull().default(0),
  dueDays: integer("due_days").notNull().default(14),
  nextNumber: integer("next_number").notNull().default(1001),
  demoDay: date("demo_day"),
}, (t) => [check("settings_one_row", sql`${t.id} = 1`)]);

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  price: integer("price").notNull(),
  cost: integer("cost").notNull(),
  stock: integer("stock").notNull().default(0),
  reorderAt: integer("reorder_at").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt,
}, (t) => [check("stock_not_negative", sql`${t.stock} >= 0`), index("products_name").on(t.name)]);

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  city: text("city").notNull().default(""),
  createdAt,
}, (t) => [index("customers_name").on(t.name)]);

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  // Given when the invoice is issued, so drafts leave no holes in the numbering.
  number: integer("number"),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  status: invoiceStatus("status").notNull().default("draft"),
  issuedOn: date("issued_on").notNull(),
  dueOn: date("due_on").notNull(),
  taxRate: integer("tax_rate").notNull(),
  subtotal: integer("subtotal").notNull(),
  tax: integer("tax").notNull(),
  total: integer("total").notNull(),
  paid: integer("paid").notNull().default(0),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt,
}, (t) => [
  uniqueIndex("invoices_number").on(t.number),
  index("invoices_customer").on(t.customerId),
  index("invoices_issued_on").on(t.issuedOn),
  check("paid_within_total", sql`${t.paid} >= 0 and ${t.paid} <= ${t.total}`),
]);

export const invoiceLines = pgTable("invoice_lines", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id),
  // Name, unit and price are copied: a later price change must not alter old invoices.
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  quantity: integer("quantity").notNull(),
  price: integer("price").notNull(),
  amount: integer("amount").notNull(),
}, (t) => [index("lines_invoice").on(t.invoiceId), check("quantity_positive", sql`${t.quantity} > 0`)]);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: paymentMethod("method").notNull(),
  paidOn: date("paid_on").notNull(),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt,
}, (t) => [index("payments_invoice").on(t.invoiceId), check("payment_positive", sql`${t.amount} > 0`)]);

export const stockMoves = pgTable("stock_moves", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  change: integer("change").notNull(),
  balance: integer("balance").notNull(),
  reason: moveReason("reason").notNull(),
  note: text("note").notNull().default(""),
  invoiceId: integer("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt,
}, (t) => [index("moves_product").on(t.productId)]);

export const activity = pgTable("activity", {
  id: serial("id").primaryKey(),
  who: text("who").notNull(),
  what: text("what").notNull(),
  link: text("link").notNull().default(""),
  createdAt,
}, (t) => [index("activity_time").on(t.createdAt)]);
