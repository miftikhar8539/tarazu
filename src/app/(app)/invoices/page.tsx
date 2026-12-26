import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceTable } from "@/components/invoice-table";
import { Note } from "@/components/note";
import { Empty, Filters, Head, listQuery, Pages, Search } from "@/components/parts";
import { today } from "@/lib/format";
import { listInvoices, PER_PAGE } from "@/server/read";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Invoices" };

export default async function Invoices({ searchParams }: PageProps<"/invoices">) {
  await requireUser();
  const { q, show, page, note } = await listQuery(searchParams);
  const list = await listInvoices(q, show, page);
  return (
    <>
      <Head title="Invoices"><Link className="btn red" href="/invoices/new">New invoice</Link></Head>
      <Note note={note} />
      <div className="tools">
        <Search base="/invoices" q={q} show={show} label="Search by customer or number" />
        <Filters base="/invoices" now={show} q={q} options={[["", "All"], ["unpaid", "Unpaid"], ["late", "Late"], ["paid", "Paid"], ["draft", "Drafts"], ["cancelled", "Cancelled"]]} />
      </div>
      {list.length ? <InvoiceTable rows={list} now={today()} /> : (
        <Empty title={q || show ? "No invoice matches" : "No invoices yet"}>
          <p>{q || show ? "Try another filter, or search by the invoice number." : "Write the first one. The stock goes down by itself."}</p>
          <Link className="btn line" href={q || show ? "/invoices" : "/invoices/new"}>{q || show ? "Show all" : "New invoice"}</Link>
        </Empty>
      )}
      <Pages base="/invoices" page={page} total={list[0]?.total ?? 0} per={PER_PAGE} query={{ q, show }} />
    </>
  );
}
