"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { checkbox, handle, id, line, optionalId, optionalLine, type State, sum, whole } from "@/lib/form";
import { changeStock, saveProduct } from "@/server/catalog";
import { requireOwner, requireUser } from "@/server/session";

const product = z.object({
  id: optionalId, name: line("Give the product a name.", 80), code: line("Give it a short code, for example PAP-A4.", 24),
  unit: line("Say what you count, for example pieces.", 20), price: sum(), cost: sum(), reorderAt: whole("Enter a whole number."), active: checkbox,
});

export async function saveProductAction(_: State, form: FormData): Promise<State> {
  const user = await requireOwner();
  return handle(product, form, async (input) => {
    const saved = await saveProduct(getDb(), user, input);
    redirect(`/stock/${saved}?note=saved`);
  });
}

const move = z.object({
  productId: id, kind: z.enum(["received", "corrected"]), quantity: whole("Enter a whole number, for example 40."), note: optionalLine(120),
});

export async function changeStockAction(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  return handle(move, form, async (input) => {
    await changeStock(getDb(), user, input);
    revalidatePath("/", "layout");
    return input.kind === "received" ? "Added to the shelf." : "The count is corrected.";
  });
}
