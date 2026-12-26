import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { Problem } from "@/server/problem";
import { toPaisa } from "./format";

export type State = {
  error?: string;
  fields?: Record<string, string>;
  /** What was typed, so a mistake never empties the form. Passwords are left out. */
  values?: Record<string, string>;
  done?: string;
  at?: number;
} | null;

/** Checks a form, runs the work and turns mistakes into messages next to the right field. */
export async function handle<S extends z.ZodType>(
  schema: S, form: FormData, work: (input: z.output<S>) => Promise<string | void>,
): Promise<State> {
  const all = Object.fromEntries([...form].filter((pair): pair is [string, string] => typeof pair[1] === "string" && !pair[0].startsWith("$")));
  const values = Object.fromEntries(Object.entries(all).filter(([name]) => name !== "password"));
  const checked = schema.safeParse(all);
  if (!checked.success) {
    const fields: Record<string, string> = {};
    for (const issue of checked.error.issues) fields[String(issue.path[0] ?? "")] ??= issue.message;
    return { fields, values, at: Date.now() };
  }
  try {
    return { done: (await work(checked.data)) ?? "Saved.", at: Date.now() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Problem) {
      return error.field ? { fields: { [error.field]: error.message }, values, at: Date.now() } : { error: error.message, values, at: Date.now() };
    }
    console.error(error);
    return { error: "Something went wrong on our side and nothing was saved. Try again in a moment.", values, at: Date.now() };
  }
}

export const id = z.coerce.number().int().positive();
export const optionalId = z.preprocess((v) => (v === "" ? undefined : v), id.optional());
export const line = (message: string, max = 120) => z.string().trim().min(1, message).max(max, `Keep it under ${max} characters.`);
export const optionalLine = (max = 160) => z.string().trim().max(max, `Keep it under ${max} characters.`).default("");
export const sum = (message = "Enter an amount, for example 1250 or 1250.50.") =>
  z.string().transform((text, ctx) => {
    const paisa = toPaisa(text);
    if (paisa === null) ctx.addIssue({ code: "custom", message });
    return paisa ?? 0;
  });
export const whole = (message: string, min = 0, max = 1_000_000) =>
  z.string().trim().regex(/^\d{1,7}$/, message).transform(Number).refine((n) => n >= min && n <= max, message);
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").refine((d) => !Number.isNaN(Date.parse(d)) && d > "2000" && d < "2100", "Choose a date.");
export const checkbox = z.string().optional().transform((v) => v === "on");
