import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Field, Form, Submit } from "@/components/form";
import { Note } from "@/components/note";
import { Head, listQuery, pageId } from "@/components/parts";
import { count, money, niceTime } from "@/lib/format";
import { getProduct } from "@/server/read";
import { requireUser } from "@/server/session";
import { changeStockAction } from "../actions";

export const metadata: Metadata = { title: "Product" };
const REASON = { received: "Arrived", sold: "Sold", returned: "Came back", corrected: "Counted again" };

export default async function Product({ params, searchParams }: PageProps<"/stock/[id]">) {
  const user = await requireUser();
  const found = await getProduct(pageId((await params).id));
  if (!found) notFound();
  const { note } = await listQuery(searchParams);
  const { item, moves } = found;
  const owner = user.role === "owner";
  return (
    <>
      <Head title={item.name} back={{ href: "/stock", label: "Stock" }}>{owner && <Link className="btn line" href={`/stock/${item.id}/edit`}>Change product</Link>}</Head>
      <Note note={note} />
      <dl className="facts">
        <div className={item.stock <= item.reorderAt ? "low" : undefined}><dt>In stock</dt><dd>{count(item.stock)} {item.unit}</dd></div>
        <div><dt>Selling price</dt><dd>{money(item.price)}</dd></div>
        {owner && <div><dt>Cost</dt><dd>{money(item.cost)}</dd></div>}
        {owner && <div><dt>Value on the shelf</dt><dd>{money(item.cost * item.stock)}</dd></div>}
        <div><dt>Code</dt><dd>{item.code}</dd></div>
      </dl>
      <div className="two wide">
        <section>
          <h2>Stock book</h2>
          {moves.length ? (
            <table className="list">
              <thead><tr><th>When</th><th>What happened</th><th>By</th><th className="r">Change</th><th className="r">Left</th></tr></thead>
              <tbody>
                {moves.map(({ move, who }) => (
                  <tr key={move.id}>
                    <td data-label="When">{niceTime(move.createdAt)}</td>
                    <td className="lead">{REASON[move.reason]}{move.note && <>, {move.invoiceId ? <Link href={`/invoices/${move.invoiceId}`}>{move.note}</Link> : move.note}</>}</td>
                    <td data-label="By">{who ?? "Former colleague"}</td>
                    <td className={`r ${move.change < 0 ? "minus" : "plus"}`} data-label="Change">{move.change > 0 ? "+" : "−"}{count(Math.abs(move.change))}</td>
                    <td className="r" data-label="Left">{count(move.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="fine">Nothing has moved yet. Enter what is on the shelf.</p>}
        </section>
        <aside>
          <h2>Goods arrived</h2>
          <Form action={changeStockAction} reset>
            <input type="hidden" name="productId" value={item.id} /><input type="hidden" name="kind" value="received" />
            <Field label={`How many ${item.unit}`} name="quantity" inputMode="numeric" />
            <Field label="From whom" name="note" optional />
            <Submit>Add to stock</Submit>
          </Form>
          {owner && (
            <details className="fold">
              <summary>The count is wrong</summary>
              <Form action={changeStockAction} reset>
                <input type="hidden" name="productId" value={item.id} /><input type="hidden" name="kind" value="corrected" />
                <Field label={`${item.unit[0].toUpperCase()}${item.unit.slice(1)} on the shelf now`} name="quantity" inputMode="numeric" />
                <Field label="Why is it different" name="note" />
                <Submit className="btn line">Correct the count</Submit>
              </Form>
            </details>
          )}
        </aside>
      </div>
    </>
  );
}
