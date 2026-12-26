/** A mistake the person can fix. The message is shown to them, so it says how. */
export class Problem extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}

export type Actor = { id: number; name: string; role: "owner" | "staff" };

export function ownerOnly(actor: Actor) {
  if (actor.role !== "owner") throw new Problem("Only the owner can do this.");
}
