import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Beam } from "@/components/beam";
import { Field, Form, Hold, Submit } from "@/components/form";
import { Print } from "@/components/nav";
import { Note } from "@/components/note";
import { Head, listQuery, pageId, standing } from "@/components/parts";
import { count, money, niceDate, percent, plain, today } from "@/lib/format";
import { getInvoice, getSettings } from "@/server/read";
import { requireUser } from "@/server/session";
import { deleteDraftAction, recordPaymentAction, removePaymentAction, voidInvoiceAction } from "../actions";

const HOW = { cash: "Cash", bank: "Bank transfer", cheque: "Cheque" };

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  await requireUser();
  const found = await getInvoice(pageId((await params).id));
  return { title: found?.invoice.number ? `Invoice ${found.invoice.number}` : "Draft invoice" };
}

export default async function Invoice({ params, searchParams }: PageProps<"/invoices/[id]">) {
  const user = await requireUser();
  const [found, shop] = await Promise.all([getInvoice(pageId((await params).id)), getSettings()]);
  if (!found) notFound();
  const { note } = await listQuery(searchParams);
  const { invoice, customer, lines, payments } = found;
  const now = today();
  const owed = invoice.total - invoice.paid;
  const state = standing({ ...invoice, sum: invoice.total }, now);
  const owner = user.role === "owner";
  const title = invoice.number ? `Invoice ${invoice.number}` : "Draft invoice";
  return (
    <>
      <Head title={title} back={{ href: "/invoices", label: "Invoices" }}>
        {invoice.status === "draft" ? <Link className="btn red" href={`/invoices/${invoice.id}/edit`}>Change or issue</Link> : <Print />}
        <span className={`state big ${state.tone}`}>{state.text}</span>
      </Head>
      <Note note={note} />
      <div className="two wide invoice">
        <article className="paper">
          <header>
            <div><strong className="company">{shop.company}</strong><p>{shop.address}<br />{shop.phone}</p></div>
            <div className="r"><h2>{title}</h2>{invoice.status !== "issued" && <strong className="mark-off">{invoice.status === "void" ? "Cancelled" : "Not issued yet"}</strong>}<p>{niceDate(invoice.issuedOn)}<br />Pay before {niceDate(invoice.dueOn)}</p></div>
          </header>
          <p className="to"><span>For</span><Link href={`/customers/${customer.id}`}>{customer.name}</Link>{customer.city && <>, {customer.city}</>}</p>
          <table>
            <thead><tr><th>Product</th><th className="r">Quantity</th><th className="r">Price</th><th className="r">Amount</th></tr></thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}><td>{line.name}</td><td className="r">{count(line.quantity)} {line.unit}</td><td className="r">{money(line.price)}</td><td className="r">{money(line.amount)}</td></tr>
              ))}
            </tbody>
          </table>
          <dl className="sums">
            <div><dt>Subtotal</dt><dd>{money(invoice.subtotal)}</dd></div>
            <div><dt>Sales tax, {percent(invoice.taxRate)}</dt><dd>{money(invoice.tax)}</dd></div>
            <div className="grand"><dt>Total</dt><dd>{money(invoice.total)}</dd></div>
            {invoice.paid > 0 && <div><dt>Paid</dt><dd>{money(invoice.paid)}</dd></div>}
            {invoice.paid > 0 && owed > 0 && <div className="grand"><dt>Still to pay</dt><dd>{money(owed)}</dd></div>}
          </dl>
        </article>

        <aside>
          {invoice.status === "issued" && (
            <>
              <Beam invoiced={invoice.total} paid={invoice.paid} />
              <h2>{owed ? `${money(owed)} still owed` : "Settled"}</h2>
              {owed > 0 && (
                <Form action={recordPaymentAction} key={invoice.paid}>
                  <input type="hidden" name="invoiceId" value={invoice.id} />
                  <Field label="Amount received" name="amount" prefix="Rs" inputMode="decimal" value={plain(owed)} />
                  <div className="pair">
                    <Field label="How" name="method" options={Object.entries(HOW).map(([value, label]) => ({ value, label }))} />
                    <Field label="Date" name="paidOn" type="date" value={now} max={now} />
                  </div>
                  <Submit>Record payment</Submit>
                </Form>
              )}
              {payments.length > 0 && (
                <ul className="paid">
                  {payments.map((p) => (
                    <li key={p.id}><b>{money(p.amount)}</b><span>{HOW[p.method]}, {niceDate(p.paidOn)}</span>{owner && <Hold action={removePaymentAction} fields={{ id: p.id }}>Hold to remove</Hold>}</li>
                  ))}
                </ul>
              )}
              {owner && invoice.paid === 0 && (
                <details className="fold">
                  <summary>Cancel this invoice</summary>
                  <p>The goods go back on the shelf. The number stays used, so your books have no gap.</p>
                  <Hold action={voidInvoiceAction} fields={{ id: invoice.id }}>Hold to cancel</Hold>
                </details>
              )}
            </>
          )}
          {invoice.status === "draft" && (
            <>
              <h2>Not sent yet</h2>
              <p>A draft has no number and leaves the stock alone. Prices are taken fresh when you issue it.</p>
              <Hold action={deleteDraftAction} fields={{ id: invoice.id }}>Hold to delete</Hold>
            </>
          )}
          {invoice.status === "void" && <><h2>Cancelled</h2><p>The goods went back into stock. This invoice does not count in any total.</p></>}
        </aside>
      </div>
    </>
  );
}
