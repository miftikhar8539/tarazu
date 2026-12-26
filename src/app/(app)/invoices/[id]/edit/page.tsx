import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InvoiceForm } from "@/components/invoice-form";
import { Head, pageId } from "@/components/parts";
import { formChoices, getInvoice } from "@/server/read";
import { requireUser } from "@/server/session";
import { saveInvoiceAction } from "../../actions";

export const metadata: Metadata = { title: "Change draft" };

export default async function EditInvoice({ params }: PageProps<"/invoices/[id]/edit">) {
  await requireUser();
  const found = await getInvoice(pageId((await params).id));
  if (!found) notFound();
  const { invoice, lines } = found;
  if (invoice.status !== "draft") redirect(`/invoices/${invoice.id}`);
  const { goods, buyers, taxRate } = await formChoices();
  return (
    <>
      <Head title="Change draft" back={{ href: `/invoices/${invoice.id}`, label: "Draft" }} />
      <InvoiceForm action={saveInvoiceAction} goods={goods} buyers={buyers} taxRate={taxRate}
        start={{ id: invoice.id, customerId: invoice.customerId, issuedOn: invoice.issuedOn, dueOn: invoice.dueOn, lines }} />
    </>
  );
}
