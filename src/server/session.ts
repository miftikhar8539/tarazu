import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { endSession, startSession, whoHas } from "./people";

const COOKIE = "tarazu_session";
export const isDemo = () => process.env.DEMO === "true";

/** One database question per page, however many parts of the page ask. */
export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? whoHas(getDb(), token) : null;
});

/** Every page and every action calls one of these two. Hiding a link is not protection. */
export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}
export async function requireOwner() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/home?note=owner");
  return user;
}

export async function openSession(userId: number) {
  const { token, expiresAt } = await startSession(getDb(), userId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt,
  });
}

export async function closeSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(getDb(), token);
  jar.delete(COOKIE);
}
