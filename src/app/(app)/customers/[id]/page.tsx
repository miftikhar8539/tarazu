import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceTable } from "@/components/invoice-table";
import { Note } from "@/components/note";
import { Head, listQuery, pageId } from "@/components/parts";
import { money, today } from "@/lib/format";
import { getCustomer } from "@/server/read";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Customer" };

export default async function Customer({ params, searchParams }: PageProps<"/customers/[id]">) {
  await requireUser();
  const found = await getCustomer(pageId((await params).id));
  if (!found) notFound();
  const { note } = await listQuery(searchParams);
  const { customer, list } = found;
  const issued = list.filter((i) => i.status === "issued");
  const add = (pick: (i: (typeof list)[number]) => number) => issued.reduce((sum, i) => sum + pick(i), 0);
  return (
    <>
      <Head title={customer.name} back={{ href: "/customers", label: "Customers" }}>
        <Link className="btn red" href={`/invoices/new?customer=${customer.id}`}>New invoice</Link>
        <Link className="btn line" href={`/customers/${customer.id}/edit`}>Change details</Link>
      </Head>
      <Note note={note} />
      <dl className="facts">
        <div><dt>Owes you</dt><dd>{money(add((i) => i.sum - i.paid))}</dd></div>
        <div><dt>Bought so far</dt><dd>{money(add((i) => i.sum))}</dd></div>
        {customer.phone && <div><dt>Phone</dt><dd><a href={`tel:${customer.phone.replace(/[^+\d]/g, "")}`}>{customer.phone}</a></dd></div>}
        {customer.email && <div><dt>Email</dt><dd><a href={`mailto:${customer.email}`}>{customer.email}</a></dd></div>}
        {customer.city && <div><dt>City</dt><dd>{customer.city}</dd></div>}
      </dl>
      <h2>Invoices</h2>
      {list.length ? <InvoiceTable rows={list} now={today()} hideCustomer /> : <p className="fine">Nothing sold to this customer yet.</p>}
      {(list[0]?.total ?? 0) > 50 && <p className="hint">These are the last 50. <Link href={`/invoices?q=${encodeURIComponent(customer.name)}`}>See all</Link></p>}
    </>
  );
}
