import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Head, pageId } from "@/components/parts";
import { getProduct } from "@/server/read";
import { requireOwner } from "@/server/session";
import { ProductForm } from "../../form";

export const metadata: Metadata = { title: "Change product" };

export default async function EditProduct({ params }: PageProps<"/stock/[id]/edit">) {
  await requireOwner();
  const found = await getProduct(pageId((await params).id));
  if (!found) notFound();
  return <><Head title="Change product" back={{ href: `/stock/${found.item.id}`, label: found.item.name }} /><ProductForm product={found.item} /></>;
}
