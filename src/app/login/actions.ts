"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { handle, type State } from "@/lib/form";
import { DEMO, refreshDemo } from "@/server/demo";
import { logIn } from "@/server/people";
import { closeSession, isDemo, openSession } from "@/server/session";

const login = z.object({
  email: z.string().trim().toLowerCase().max(120).pipe(z.email("Enter your email address.")),
  password: z.string().min(1, "Enter your password.").max(200),
});

export async function logInAction(_: State, form: FormData): Promise<State> {
  return handle(login, form, async ({ email, password }) => {
    // On Vercel the platform writes this header itself, visitors cannot fake it.
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    await openSession(await logIn(getDb(), email, password, ip));
    redirect("/home");
  });
}

/** Opens the demo without a password. Does nothing on an installation that is not a demo. */
export async function openDemo(form: FormData) {
  if (!isDemo()) redirect("/login");
  const db = getDb();
  await refreshDemo(db);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, form.get("as") === "staff" ? DEMO.staff : DEMO.owner));
  if (!user) redirect("/login");
  await openSession(user.id);
  redirect("/home");
}

export async function logOut() {
  await closeSession();
  redirect("/login");
}
