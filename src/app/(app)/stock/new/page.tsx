import type { Metadata } from "next";
import { Head } from "@/components/parts";
import { requireOwner } from "@/server/session";
import { ProductForm } from "../form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  await requireOwner();
  return <><Head title="Add product" back={{ href: "/stock", label: "Stock" }} /><ProductForm /></>;
}
