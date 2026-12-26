import { csv, csvFile } from "@/lib/csv";
import { today } from "@/lib/format";
import { exportInvoices } from "@/server/read";
import { requireOwner } from "@/server/session";

export async function GET() {
  await requireOwner();
  const rows = await exportInvoices();
  return csvFile(`invoices-${today()}.csv`, csv(
    ["Number", "Customer", "City", "State", "Date", "Pay before", "Subtotal", "Tax", "Total", "Paid", "Owed"],
    rows.map((r) => [r.number, r.customer, r.city, r.status === "void" ? "cancelled" : r.status, r.issuedOn, r.dueOn,
      r.subtotal / 100, r.tax / 100, r.total / 100, r.paid / 100, r.status === "void" ? 0 : (r.total - r.paid) / 100]),
  ));
}
