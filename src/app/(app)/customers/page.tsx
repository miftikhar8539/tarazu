import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, listQuery, Pages, Search } from "@/components/parts";
import { money } from "@/lib/format";
import { listCustomers, PER_PAGE } from "@/server/read";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Customers" };

export default async function Customers({ searchParams }: PageProps<"/customers">) {
  await requireUser();
  const { q, page } = await listQuery(searchParams);
  const list = await listCustomers(q, page);
  return (
    <>
      <Head title="Customers"><Link className="btn" href="/customers/new">Add customer</Link></Head>
      <div className="tools"><Search base="/customers" q={q} show="" label="Search by name, city or phone" /></div>
      {list.length ? (
        <table className="list">
          <thead><tr><th>Customer</th><th>City</th><th>Phone</th><th className="r">Bought</th><th className="r">Owes you</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td className="lead"><Link href={`/customers/${c.id}`}>{c.name}</Link></td>
                <td data-label="City">{c.city}</td><td data-label="Phone">{c.phone}</td>
                <td className="r" data-label="Bought">{money(c.bought)}</td>
                <td className="r" data-label="Owes you">{c.owed ? <b>{money(c.owed)}</b> : "Nothing"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty title={q ? "No customer matches" : "No customers yet"}>
          <p>{q ? "Check the spelling or search by phone number." : "Add the first one. You need a customer to write an invoice."}</p>
          <Link className="btn line" href={q ? "/customers" : "/customers/new"}>{q ? "Show all" : "Add customer"}</Link>
        </Empty>
      )}
      <Pages base="/customers" page={page} total={list[0]?.total ?? 0} per={PER_PAGE} query={{ q }} />
    </>
  );
}
