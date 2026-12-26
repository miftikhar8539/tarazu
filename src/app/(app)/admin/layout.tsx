import type { ReactNode } from "react";
import { AdminNav } from "@/components/nav";
import { Head } from "@/components/parts";
import { requireOwner } from "@/server/session";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireOwner();
  return <><Head title="Admin" /><AdminNav />{children}</>;
}
