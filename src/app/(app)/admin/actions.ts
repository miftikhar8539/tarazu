"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { checkbox, handle, line, optionalId, optionalLine, type State, whole } from "@/lib/form";
import { saveSettings } from "@/server/catalog";
import { isDemoAccount } from "@/server/demo";
import { saveUser } from "@/server/people";
import { isDemo, requireOwner } from "@/server/session";

const person = z.object({
  id: optionalId, name: line("Enter the name.", 80), email: z.string().trim().toLowerCase().max(120).pipe(z.email("Enter an email address, for example ali@example.com.")),
  role: z.enum(["owner", "staff"]), active: checkbox,
  password: z.string().max(200).refine((p) => !p || (p.length >= 10 && /[a-z]/i.test(p) && /\d/.test(p)), "Use at least 10 characters with letters and numbers."),
});

export async function savePersonAction(_: State, form: FormData): Promise<State> {
  const user = await requireOwner();
  return handle(person, form, async (input) => {
    await saveUser(getDb(), user, input, isDemo() ? isDemoAccount : undefined);
    revalidatePath("/admin", "layout");
    return input.id ? "Saved." : `${input.name} can log in now.`;
  });
}

const company = z.object({
  company: line("Enter the company name.", 80), address: optionalLine(160), phone: optionalLine(40),
  taxRate: z.string().trim().regex(/^\d{1,2}(\.\d{1,2})?$/, "Enter a percentage, for example 18 or 7.5.").transform((v) => Math.round(Number(v) * 100)),
  dueDays: whole("Enter a number of days from 0 to 180.", 0, 180),
});

export async function saveCompanyAction(_: State, form: FormData): Promise<State> {
  const user = await requireOwner();
  return handle(company, form, async (input) => {
    await saveSettings(getDb(), user, input);
    revalidatePath("/", "layout");
    return "Saved. New invoices use this. Issued invoices keep their tax rate.";
  });
}
