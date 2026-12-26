"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { State } from "@/lib/form";
import { count, money, percent, taxOn } from "@/lib/format";
import { Submit } from "./form";

type Goods = { id: number; code: string; name: string; unit: string; price: number; stock: number };
type Props = {
  action: (state: State, form: FormData) => Promise<State>;
  goods: Goods[]; buyers: { id: number; name: string; city: string }[]; taxRate: number;
  start: { id?: number; customerId?: number; issuedOn: string; dueOn: string; lines: { productId: number; quantity: number }[] };
};

export function InvoiceForm({ action, goods, buyers, taxRate, start }: Props) {
  const [state, send] = useActionState(action, null);
  const [lines, setLines] = useState(() => start.lines.map((l) => ({ productId: l.productId, quantity: String(l.quantity) })));
  const [customer, setCustomer] = useState(String(start.customerId ?? ""));
  const [issuedOn, setIssuedOn] = useState(start.issuedOn);
  const [dueOn, setDueOn] = useState(start.dueOn);
  const [pick, setPick] = useState("");
  const [miss, setMiss] = useState("");
  const table = useRef<HTMLUListElement>(null);
  const added = useRef(0);

  const byId = new Map(goods.map((g) => [g.id, g]));
  const rows = lines.flatMap((l) => { const item = byId.get(l.productId); return item ? [{ ...l, item, n: Number(l.quantity) || 0 }] : []; });
  const subtotal = rows.reduce((sum, r) => sum + r.item.price * r.n, 0);
  const tax = taxOn(subtotal, taxRate);
  const short = rows.some((r) => r.n > r.item.stock);
  const wrong = state?.fields ?? {};

  useEffect(() => {
    if (!added.current) return;
    table.current?.querySelector<HTMLInputElement>(`[data-line="${added.current}"]`)?.select();
    added.current = 0;
  }, [lines]);

  // Works with the list, with a typed code and with a barcode scanner that ends with Enter.
  function add(text: string, sure: boolean) {
    const wanted = text.trim().toLowerCase();
    const item = goods.find((g) => label(g).toLowerCase() === wanted) ?? (sure ? goods.find((g) => g.code.toLowerCase() === wanted || g.name.toLowerCase() === wanted) : undefined);
    if (!item) { if (sure && wanted) setMiss(`Nothing in stock is called “${text.trim()}”. Choose from the list.`); return; }
    setMiss(""); setPick(""); added.current = item.id;
    setLines((all) => all.some((l) => l.productId === item.id)
      ? all.map((l) => (l.productId === item.id ? { ...l, quantity: String((Number(l.quantity) || 0) + 1) } : l))
      : [...all, { productId: item.id, quantity: "1" }]);
  }

  return (
    <form action={send} className="invoice-form" noValidate>
      {state?.error && <p className="notice bad" role="alert">{state.error}</p>}
      {start.id && <input type="hidden" name="id" value={start.id} />}
      <input type="hidden" name="lines" value={JSON.stringify(rows.map((r) => ({ productId: r.productId, quantity: r.n })))} />
      <div className="three">
        <div className="field">
          <label htmlFor="customer">Customer</label>
          <select id="customer" name="customerId" value={customer} onChange={(e) => setCustomer(e.target.value)} aria-invalid={wrong.customerId ? true : undefined}>
            <option value="">Choose a customer</option>
            {buyers.map((b) => <option key={b.id} value={b.id}>{b.name}{b.city && `, ${b.city}`}</option>)}
          </select>
          {wrong.customerId && <p className="mistake">{wrong.customerId}</p>}
        </div>
        <div className="field">
          <label htmlFor="issued">Invoice date</label>
          <input id="issued" type="date" name="issuedOn" value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} />
          {wrong.issuedOn && <p className="mistake">{wrong.issuedOn}</p>}
        </div>
        <div className="field">
          <label htmlFor="due">Pay before</label>
          <input id="due" type="date" name="dueOn" value={dueOn} min={issuedOn} onChange={(e) => setDueOn(e.target.value)} aria-invalid={wrong.dueOn ? true : undefined} />
          {wrong.dueOn && <p className="mistake">{wrong.dueOn}</p>}
        </div>
      </div>

      <div className="field picker">
        <label htmlFor="pick">Add a product by name or code</label>
        <input
          id="pick" list="goods" value={pick} autoComplete="off"
          onChange={(e) => { setPick(e.target.value); setMiss(""); add(e.target.value, false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(pick, true); } }}
          onBlur={() => add(pick, true)}
        />
        <datalist id="goods">{goods.map((g) => <option key={g.id} value={label(g)}>{`${count(g.stock)} ${g.unit} left, ${money(g.price)}`}</option>)}</datalist>
        {miss && <p className="mistake" role="alert">{miss}</p>}
      </div>

      {rows.length > 0 ? (
        <ul className="lines" ref={table}>
          {rows.map(({ item, quantity, n }) => (
            <li key={item.id} className={n > item.stock ? "over" : undefined}>
              <div className="what"><strong>{item.name}</strong><span>{money(item.price)} each, {count(item.stock)} {item.unit} left</span></div>
              <label>
                <span className="sr">Quantity of {item.name}</span>
                <input
                  data-line={item.id} inputMode="numeric" value={quantity} maxLength={6} aria-invalid={n < 1 || n > item.stock ? true : undefined}
                  onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setLines((all) => all.map((l) => (l.productId === item.id ? { ...l, quantity: v } : l))); }}
                />
              </label>
              <span className="sum">{money(item.price * n)}</span>
              <button type="button" className="plain" onClick={() => setLines((all) => all.filter((l) => l.productId !== item.id))}>Remove<span className="sr"> {item.name}</span></button>
              {n > item.stock && <p className="mistake">{item.stock ? `Only ${count(item.stock)} left. You can save a draft, but not issue it.` : "Out of stock. You can save a draft, but not issue it."}</p>}
            </li>
          ))}
        </ul>
      ) : <p className="lines-empty">No products yet. Start typing above, or scan a code.</p>}
      {wrong.lines && <p className="mistake" role="alert">{wrong.lines}</p>}

      <div className="settle">
        <dl className="sums">
          <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
          <div><dt>Sales tax, {percent(taxRate)}</dt><dd>{money(tax)}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{money(subtotal + tax)}</dd></div>
        </dl>
        <div className="acts">
          <Submit className="btn line" name="step" value="draft">Save draft</Submit>
          <Submit className="btn red" name="step" value="issue">Issue invoice</Submit>
        </div>
        <p className="hint">{short ? "Lower the red quantities before you issue it." : "Issuing gives the invoice a number and takes the goods out of stock."}</p>
      </div>
    </form>
  );
}

const label = (g: Goods) => `${g.name} (${g.code})`;
