import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Filters, Head, listQuery, Pages, Search } from "@/components/parts";
import { count, money } from "@/lib/format";
import { listProducts, PER_PAGE } from "@/server/read";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Stock" };

export default async function Stock({ searchParams }: PageProps<"/stock">) {
  const user = await requireUser();
  const { q, show, page } = await listQuery(searchParams);
  const list = await listProducts(q, show, page);
  const owner = user.role === "owner";
  return (
    <>
      <Head title="Stock">{owner && <Link className="btn" href="/stock/new">Add product</Link>}</Head>
      <div className="tools">
        <Search base="/stock" q={q} show={show} label="Search by name or code" />
        <Filters base="/stock" now={show} q={q} options={[["", "All"], ["low", "Running low"], ["archived", "Not sold any more"]]} />
      </div>
      {list.length ? (
        <table className="list">
          <thead><tr><th>Product</th><th>Code</th><th className="r">Price</th>{owner && <th className="r">Cost</th>}<th className="r">In stock</th></tr></thead>
          <tbody>
            {list.map(({ item }) => (
              <tr key={item.id}>
                <td className="lead"><Link href={`/stock/${item.id}`}>{item.name}</Link></td>
                <td data-label="Code">{item.code}</td>
                <td className="r" data-label="Price">{money(item.price)}</td>
                {owner && <td className="r" data-label="Cost">{money(item.cost)}</td>}
                <td className={`r level${item.stock <= item.reorderAt ? " low" : ""}`} data-label="In stock">
                  <b>{count(item.stock)}</b> {item.unit}
                  <i style={{ width: `${Math.min(100, (item.stock / Math.max(1, item.reorderAt * 4)) * 100)}%` }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty title={q || show ? "No product matches" : "The shelf is empty"}>
          <p>{q || show ? "Try a shorter word, or look at all products." : "Add your first product, then enter how many you have."}</p>
          <Link className="btn line" href={q || show || !owner ? "/stock" : "/stock/new"}>{q || show || !owner ? "Show all" : "Add product"}</Link>
        </Empty>
      )}
      <Pages base="/stock" page={page} total={list[0]?.total ?? 0} per={PER_PAGE} query={{ q, show }} />
    </>
  );
}
