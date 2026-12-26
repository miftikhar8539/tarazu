import Link from "next/link";
import { money, niceDate } from "@/lib/format";
import { standing } from "./parts";

type Row = { id: number; number: number | null; status: string; issuedOn: string; dueOn: string; sum: number; paid: number; customer: string };

export function InvoiceTable({ rows, now, hideCustomer }: { rows: Row[]; now: string; hideCustomer?: boolean }) {
  return (
    <table className="list">
      <thead><tr><th>Invoice</th>{!hideCustomer && <th>Customer</th>}<th>Date</th><th>State</th><th className="r">Total</th><th className="r">Owed</th></tr></thead>
      <tbody>
        {rows.map((row) => {
          const state = standing(row, now);
          return (
            <tr key={row.id} className={state.tone === "gone" ? "gone" : undefined}>
              <td className="lead"><Link href={`/invoices/${row.id}`}>{row.number ?? "Draft"}</Link></td>
              {!hideCustomer && <td data-label="Customer">{row.customer}</td>}
              <td data-label="Date">{niceDate(row.issuedOn)}</td>
              <td data-label="State"><span className={`state ${state.tone}`}>{state.text}</span></td>
              <td className="r" data-label="Total">{money(row.sum)}</td>
              <td className="r" data-label="Owed">{row.status === "issued" && row.sum > row.paid ? <b>{money(row.sum - row.paid)}</b> : "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
