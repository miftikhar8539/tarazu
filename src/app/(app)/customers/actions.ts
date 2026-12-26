"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { handle, line, optionalId, optionalLine, type State } from "@/lib/form";
import { saveCustomer } from "@/server/catalog";
import { requireUser } from "@/server/session";

const customer = z.object({
  id: optionalId, name: line("Enter the name.", 80), city: optionalLine(60),
  phone: optionalLine(30).refine((v) => !v || /^[+\d][\d\s()-]{5,}$/.test(v), "Use digits, for example 0300 1234567."),
  email: optionalLine(120).refine((v) => !v || z.email().safeParse(v).success, "This does not look like an email address."),
});

export async function saveCustomerAction(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  return handle(customer, form, async (input) => {
    const saved = await saveCustomer(getDb(), user, input);
    redirect(`/customers/${saved}?note=saved`);
  });
}
