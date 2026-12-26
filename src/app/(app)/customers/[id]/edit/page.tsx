import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Head, pageId } from "@/components/parts";
import { getCustomer } from "@/server/read";
import { requireUser } from "@/server/session";
import { CustomerForm } from "../../form";

export const metadata: Metadata = { title: "Change customer" };

export default async function EditCustomer({ params }: PageProps<"/customers/[id]/edit">) {
  await requireUser();
  const found = await getCustomer(pageId((await params).id));
  if (!found) notFound();
  return <><Head title="Change customer" back={{ href: `/customers/${found.customer.id}`, label: found.customer.name }} /><CustomerForm customer={found.customer} /></>;
}
