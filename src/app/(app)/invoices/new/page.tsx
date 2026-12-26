import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceForm } from "@/components/invoice-form";
import { Empty, Head, pageId } from "@/components/parts";
import { formChoices } from "@/server/read";
import { requireUser } from "@/server/session";
import { saveInvoiceAction } from "../actions";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoice({ searchParams }: PageProps<"/invoices/new">) {
  await requireUser();
  const { goods, buyers, taxRate, today, due } = await formChoices();
  const { customer } = await searchParams;
  return (
    <>
      <Head title="New invoice" back={{ href: "/invoices", label: "Invoices" }} />
      {buyers.length && goods.length ? (
        <InvoiceForm action={saveInvoiceAction} goods={goods} buyers={buyers} taxRate={taxRate}
          start={{ customerId: pageId(String(customer ?? "")) || undefined, issuedOn: today, dueOn: due, lines: [] }} />
      ) : (
        <Empty title={buyers.length ? "Add a product first" : "Add a customer first"}>
          <p>An invoice needs someone to send it to and something to sell.</p>
          <Link className="btn" href={buyers.length ? "/stock/new" : "/customers/new"}>{buyers.length ? "Add product" : "Add customer"}</Link>
        </Empty>
      )}
    </>
  );
}
