const rupees = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 125050 becomes "Rs 1,250.50", 125000 becomes "Rs 1,250". */
export function money(paisa: number): string {
  const text = (paisa % 100 === 0 ? rupees : exact).format(Math.abs(paisa) / 100);
  return `${paisa < 0 ? "-" : ""}Rs ${text}`;
}

export const count = (n: number) => rupees.format(n);

/** "1,250.5" becomes 125050. Returns null when it is not a sum of money. */
export function toPaisa(text: string): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ""] = clean.split(".");
  const paisa = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  return paisa <= 2_000_000_000 ? paisa : null; // The largest sum the database column can hold.
}

export const plain = (paisa: number) => (paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2));

export const percent = (rate: number) => `${rate / 100}%`;

/** Tax in paisa, rounded half up, without floating point. */
export const taxOn = (subtotal: number, rate: number) => Math.floor((subtotal * rate + 5000) / 10000);

const ZONE = "Asia/Karachi";

/** The date in the shop, not on the server. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(now);

export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const niceDate = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export const niceTime = (at: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: ZONE }).format(at);

export const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export const daysLate = (due: string, day = today()) => Math.round((Date.parse(day) - Date.parse(due)) / 86400000);
