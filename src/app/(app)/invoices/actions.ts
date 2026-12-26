"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { day, handle, id, optionalId, type State, sum } from "@/lib/form";
import { deleteDraft, recordPayment, removePayment, saveInvoice, voidInvoice } from "@/server/invoices";
import { requireOwner, requireUser } from "@/server/session";

const lines = z.string().max(20_000).transform((text, ctx) => {
  try { return JSON.parse(text) as unknown; } catch { ctx.addIssue({ code: "custom", message: "Add at least one product." }); return z.NEVER; }
}).pipe(z.array(z.object({
  productId: z.number().int().positive(),
  quantity: z.number("Enter a quantity.").int().min(1, "Every product needs a quantity of 1 or more.").max(100_000, "That quantity is too high."),
})).min(1, "Add at least one product.").max(100, "One invoice can hold up to 100 products."));

const invoice = z.object({
  id: optionalId, customerId: z.coerce.number<string>("Choose a customer.").int().positive("Choose a customer."),
  issuedOn: day, dueOn: day, lines, step: z.enum(["draft", "issue"]),
});

export async function saveInvoiceAction(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  return handle(invoice, form, async ({ step, ...input }) => {
    const saved = await saveInvoice(getDb(), user, input, step === "issue");
    revalidatePath("/", "layout");
    redirect(`/invoices/${saved}?note=${step === "issue" ? "issued" : "draft"}`);
  });
}

const payment = z.object({ invoiceId: id, amount: sum("Enter an amount, for example 5000.").refine((n) => n > 0, "Enter an amount above zero."), method: z.enum(["cash", "bank", "cheque"]), paidOn: day });

export async function recordPaymentAction(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  return handle(payment, form, async (input) => {
    await recordPayment(getDb(), user, input);
    revalidatePath("/", "layout");
    return "Payment recorded.";
  });
}

export async function removePaymentAction(_: State, form: FormData): Promise<State> {
  const user = await requireOwner();
  return handle(z.object({ id }), form, async (input) => {
    await removePayment(getDb(), user, input.id);
    revalidatePath("/", "layout");
  });
}

export async function voidInvoiceAction(_: State, form: FormData): Promise<State> {
  const user = await requireOwner();
  return handle(z.object({ id }), form, async (input) => {
    await voidInvoice(getDb(), user, input.id);
    revalidatePath("/", "layout");
  });
}

export async function deleteDraftAction(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  return handle(z.object({ id }), form, async (input) => {
    await deleteDraft(getDb(), user, input.id);
    redirect("/invoices?note=deleted");
  });
}
