import type { Metadata } from "next";
import { Head } from "@/components/parts";
import { requireUser } from "@/server/session";
import { CustomerForm } from "../form";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomer() {
  await requireUser();
  return <><Head title="Add customer" back={{ href: "/customers", label: "Customers" }} /><CustomerForm /></>;
}
