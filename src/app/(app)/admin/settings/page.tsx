import type { Metadata } from "next";
import { Field, Form, Submit } from "@/components/form";
import { getSettings } from "@/server/read";
import { requireOwner } from "@/server/session";
import { saveCompanyAction } from "../actions";

export const metadata: Metadata = { title: "Company" };

export default async function Settings() {
  await requireOwner();
  const shop = await getSettings();
  return (
    <div className="two wide">
      <section>
        <h2>On every invoice</h2>
        <Form action={saveCompanyAction}>
          <Field label="Company name" name="company" value={shop.company} />
          <Field label="Address" name="address" value={shop.address} optional />
          <Field label="Phone" name="phone" value={shop.phone} optional />
          <div className="pair">
            <Field label="Sales tax in percent" name="taxRate" inputMode="decimal" value={shop.taxRate / 100} />
            <Field label="Days to pay" name="dueDays" inputMode="numeric" value={shop.dueDays} />
          </div>
          <Submit>Save</Submit>
        </Form>
      </section>
      <aside>
        <h2>Take your data with you</h2>
        <p>Both files open in Excel and Google Sheets.</p>
        <div className="acts"><a className="btn line" href="/export/invoices" download>Invoices</a><a className="btn line" href="/export/stock" download>Stock</a></div>
      </aside>
    </div>
  );
}
