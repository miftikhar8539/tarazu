import { hash, verify } from "@node-rs/argon2";
import { and, count as rows, eq, gt, lt, ne, sql } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "@/db";
import { activity, loginAttempts, sessions, users } from "@/db/schema";
import { type Actor, ownerOnly, Problem } from "./problem";

const SESSION_DAYS = 7;
const TRIES = 5;
const WAIT_MINUTES = 15;

// Argon2id with the settings OWASP recommends.
const options = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (password: string) => hash(password, options);
const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");

/** Checked when no account matches, so the answer takes as long as for a wrong password. */
let decoy: Promise<string> | undefined;

export async function logIn(db: Db, email: string, password: string, ip: string) {
  const keys = [`mail:${email}`, `ip:${ip}`];
  const since = new Date(Date.now() - WAIT_MINUTES * 60_000);
  for (const [i, key] of keys.entries()) {
    const [{ n }] = await db.select({ n: rows() }).from(loginAttempts).where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)));
    // One address can be a whole office, so it gets more room than one account.
    if (n >= (i ? TRIES * 4 : TRIES)) throw new Problem(`Too many tries. Wait ${WAIT_MINUTES} minutes, then try again.`);
  }

  const [user] = await db.select().from(users).where(eq(users.email, email));
  const known = user?.passwordHash ?? (await (decoy ??= hashPassword(randomBytes(12).toString("hex"))));
  const right = await verify(known, password).catch(() => false);
  if (!user || !right || !user.active) {
    await db.insert(loginAttempts).values(keys.map((key) => ({ key })));
    await db.delete(loginAttempts).where(lt(loginAttempts.at, new Date(Date.now() - 86_400_000)));
    throw new Problem("The email or the password is wrong.");
  }
  await db.delete(loginAttempts).where(eq(loginAttempts.key, keys[0]));
  return user.id;
}

export async function startSession(db: Db, userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ id: fingerprint(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function whoHas(db: Db, token: string): Promise<(Actor & { email: string }) | null> {
  const [found] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, fingerprint(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)));
  return found ?? null;
}

export const endSession = (db: Db, token: string) => db.delete(sessions).where(eq(sessions.id, fingerprint(token)));

export async function saveUser(
  db: Db, actor: Actor,
  input: { id?: number; name: string; email: string; role: "owner" | "staff"; active: boolean; password: string },
  locked: (email: string) => boolean = () => false,
) {
  ownerOnly(actor);
  const { id, password, ...values } = input;
  const passwordHash = password ? await hashPassword(password) : undefined;
  await db.transaction(async (tx) => {
    const [twin] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.email, values.email), id ? ne(users.id, id) : undefined));
    if (twin) throw new Problem("Someone already uses this email.", "email");

    if (!id) {
      if (!passwordHash) throw new Problem("Choose a first password for this person.", "password");
      await tx.insert(users).values({ ...values, passwordHash });
      await tx.insert(activity).values({ who: actor.name, link: "/admin/people", what: `added ${values.name} as ${values.role}` });
      return;
    }

    const [old] = await tx.select().from(users).where(eq(users.id, id)).for("update");
    if (!old) throw new Problem("This person was already removed.");
    if (locked(old.email)) throw new Problem("The two demo accounts stay as they are, so the next visitor can log in. Try it with a new person.");
    if (old.id === actor.id && (values.role !== "owner" || !values.active)) {
      throw new Problem("You cannot take away your own access. Ask another owner.", "role");
    }
    await tx.update(users).set({ ...values, ...(passwordHash && { passwordHash }) }).where(eq(users.id, id));
    // A new password, a new role or a closed account ends every open session of that person.
    if (passwordHash || !values.active || values.role !== old.role) {
      await tx.delete(sessions).where(and(eq(sessions.userId, id), ne(sessions.userId, actor.id)));
    }
    await tx.insert(activity).values({
      who: actor.name, link: "/admin/people",
      what: values.active === old.active ? `changed the account of ${values.name}` : `${values.active ? "opened" : "closed"} the account of ${values.name}`,
    });
  });
}

export const owners = (db: Db) => db.select({ n: rows() }).from(users).where(and(eq(users.role, "owner"), sql`${users.active}`));
