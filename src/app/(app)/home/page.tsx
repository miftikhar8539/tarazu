import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Beam } from "@/components/beam";
import { Note } from "@/components/note";
import { Head, listQuery } from "@/components/parts";
import { count, daysLate, money, monthName, today } from "@/lib/format";
import { dashboard } from "@/server/read";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

export default async function Home({ searchParams }: PageProps<"/home">) {
  await requireUser();
  const { note } = await listQuery(searchParams);
  const d = await dashboard();
  const now = today();
  const top = Math.max(1, ...d.series.map((m) => m.sum));
  return (
    <>
      <Head title="Where you stand"><Link className="btn red" href="/invoices/new">New invoice</Link></Head>
      <Note note={note} />
      <section className="stand">
        <Beam invoiced={d.sold} paid={Math.min(d.sold, d.received)} />
        <dl>
          <div><dt>Invoiced this month</dt><dd>{money(d.sold)}</dd><dd className="small">{d.invoices === 1 ? "1 invoice" : `${count(d.invoices)} invoices`}</dd></div>
          <div className="in"><dt>Received this month</dt><dd>{money(d.received)}</dd><dd className="small">Also for older invoices</dd></div>
          <div><dt>Still owed to you</dt><dd>{money(d.owed)}</dd><dd className="small">{d.late ? `${money(d.late)} of it is late` : "Nothing is late"}</dd></div>
        </dl>
      </section>

      <div className="two">
        <section>
          <h2>Late payments</h2>
          {d.lateList.length ? (
            <ul className="rows">
              {d.lateList.map((i) => (
                <li key={i.id}><Link href={`/invoices/${i.id}`}><strong>{i.customer}</strong><span>Invoice {i.number}</span><b>{money(i.owed)}</b><em>{daysLate(i.dueOn, now)} days late</em></Link></li>
              ))}
            </ul>
          ) : <p className="fine">Everyone has paid on time.</p>}
          {d.lateList.length > 0 && <p className="more"><Link href="/invoices?show=late">All late invoices</Link></p>}
        </section>
        <section>
          <h2>Running low</h2>
          {d.low.length ? (
            <ul className="rows">
              {d.low.map((p) => (
                <li key={p.id}><Link href={`/stock/${p.id}`}><strong>{p.name}</strong><span>Order again at {count(p.reorderAt)}</span><b>{count(p.stock)}</b><em>{p.stock ? `${p.unit} left` : "none left"}</em></Link></li>
              ))}
            </ul>
          ) : <p className="fine">Every shelf is above its limit.</p>}
          {d.low.length > 0 && <p className="more"><Link href="/stock?show=low">All low stock</Link></p>}
        </section>
      </div>

      <section className="months">
        <h2>Invoiced in the last six months</h2>
        <ol>
          {d.series.map((m) => (
            <li key={m.month} className={m.month === d.month ? "now" : undefined}>
              <span className="bar-label">{money(Math.round(m.sum / 100_000) * 100_000)}</span>
              <i style={{ "--part": `${(m.sum / top) * 100}%` } as CSSProperties} />
              <span>{monthName(m.month)}</span>
            </li>
          ))}
        </ol>
        <p className="hint">Rounded to a thousand. This month is not finished yet.</p>
      </section>
    </>
  );
}
