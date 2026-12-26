import Link from "next/link";
import type { ReactNode } from "react";
import { daysLate, niceDate } from "@/lib/format";

export function Head({ title, children, back }: { title: string; children?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="pagehead">
      {back && <p className="back"><Link href={back.href}>{back.label}</Link></p>}
      <h1>{title}</h1>
      {children && <div className="acts">{children}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <div className="empty"><h2>{title}</h2><div>{children}</div></div>;
}

export function standing(row: { status: string; dueOn: string; sum: number; paid: number }, now: string) {
  if (row.status === "draft") return { text: "Draft", tone: "soft" };
  if (row.status === "void") return { text: "Cancelled", tone: "gone" };
  if (row.paid >= row.sum) return { text: "Paid", tone: "good" };
  const late = daysLate(row.dueOn, now);
  if (late > 0) return { text: late === 1 ? "1 day late" : `${late} days late`, tone: "bad" };
  return { text: late === 0 ? "Due today" : `Due ${niceDate(row.dueOn)}`, tone: "" };
}

/** Links for the filters above a list. The choice is part of the address, so it can be shared. */
export function Filters({ base, now, q, options }: { base: string; now: string; q: string; options: [string, string][] }) {
  return (
    <nav className="filters" aria-label="Filter">
      {options.map(([key, label]) => {
        const query = new URLSearchParams({ ...(key && { show: key }), ...(q && { q }) }).toString();
        return <Link key={key} href={query ? `${base}?${query}` : base} aria-current={now === key ? "true" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}

export function Search({ base, q, show, label }: { base: string; q: string; show: string; label: string }) {
  return (
    <form className="search" action={base} role="search">
      <label htmlFor="q">{label}</label>
      <div><input id="q" name="q" type="search" defaultValue={q} key={q} />{show && <input type="hidden" name="show" value={show} />}<button className="btn small">Search</button></div>
    </form>
  );
}

export function Pages({ base, page, total, per, query }: { base: string; page: number; total: number; per: number; query: Record<string, string> }) {
  const last = Math.ceil(total / per);
  if (last < 2) return null;
  const to = (p: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, v]) => v)), page: String(p) })}`;
  return (
    <nav className="pages" aria-label="Pages">
      {page > 1 ? <Link className="btn line small" href={to(page - 1)}>Newer</Link> : <span />}
      <span>Page {page} of {last}</span>
      {page < last ? <Link className="btn line small" href={to(page + 1)}>Older</Link> : <span />}
    </nav>
  );
}

/** Reads ?q, ?show and ?page the same way on every list. */
export async function listQuery(params: Promise<Record<string, string | string[] | undefined>>) {
  const p = await params;
  const text = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim().slice(0, 80) : "");
  return { q: text(p.q), show: text(p.show), note: text(p.note), page: Math.min(10_000, Math.max(1, Number.parseInt(text(p.page), 10) || 1)) };
}

const NOTES: Record<string, string> = {
  owner: "That page is for the owner. Log in as owner to see it.",
  issued: "Invoice issued. The goods are out of stock now.",
  draft: "Draft saved. Nothing left the stock yet.",
  saved: "Saved.",
  deleted: "Draft deleted.",
};
export const Note = ({ note }: { note: string }) => (NOTES[note] ? <p className={`notice ${note === "owner" ? "bad" : "good"}`} role="status">{NOTES[note]}</p> : null);

export const pageId = (text: string) => (/^\d{1,9}$/.test(text) ? Number(text) : 0);
