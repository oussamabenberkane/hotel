import { randomInt } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { user, type UserRole } from "@/lib/db/schema";
import type { Actor } from "./actor";
import { DomainError } from "./errors";

export { MIN_PASSWORD_LENGTH } from "./password-rules";
import { MIN_PASSWORD_LENGTH } from "./password-rules";

// No 0/O/1/l/I: the password is read out or typed from a screen.
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A random temporary password (16 characters, ~93 bits), shown once to the owner. */
export function generateTemporaryPassword(length = 16): string {
  return Array.from({ length }, () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)]).join(
    "",
  );
}

export const newStaffSchema = z.object({
  name: z.string().trim().min(2, "Indiquez un nom.").max(120),
  email: z.string().trim().toLowerCase().max(254).email("E-mail invalide."),
  password: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.`,
    )
    .max(128),
});
export type NewStaffInput = z.input<typeof newStaffSchema>;

/**
 * Creates a staff account with a credential (email + password). Public sign-up
 * is disabled in Better Auth, so this goes through its internal adapter.
 * Authorization is the caller's job: only an owner may call it (see
 * lib/actions/admin/users.ts); the seed script calls it for the first owner.
 */
async function createStaffUser(input: NewStaffInput, role: UserRole) {
  const data = newStaffSchema.parse(input);
  const db = getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, data.email));
  if (existing) throw new DomainError("INVALID_INPUT", "Un compte existe déjà avec cet e-mail.");

  const ctx = await getAuth().$context;
  const hash = await ctx.password.hash(data.password);
  const created = await ctx.internalAdapter.createUser(
    { email: data.email, name: data.name, emailVerified: true, role, isActive: true },
    { method: "admin" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: created.id,
    providerId: "credential",
    accountId: created.id,
    password: hash,
  });
  return { id: created.id, email: data.email, name: data.name, role };
}

export function createReceptionist(input: NewStaffInput, actor: Actor) {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  return createStaffUser(input, "receptionist");
}

/** Seed only: the first owner. Idempotent: an existing account is kept (password untouched) and made owner. */
export async function ensureOwner(input: NewStaffInput) {
  const email = newStaffSchema.shape.email.parse(input.email);
  const db = getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing) {
    await db
      .update(user)
      .set({ role: "owner", isActive: true, updatedAt: new Date() })
      .where(eq(user.id, existing.id));
    return { id: existing.id, created: false };
  }
  const created = await createStaffUser(input, "owner");
  return { id: created.id, created: true };
}

/** Deactivates / reactivates an account (accounts are never deleted). The last active owner cannot be deactivated. */
export async function setUserActive(userId: string, isActive: boolean, actor: Actor) {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  const db = getDb();
  await db.transaction(async (tx) => {
    const [target] = await tx.select().from(user).where(eq(user.id, userId)).for("update");
    if (!target) throw new DomainError("NOT_FOUND", "Compte introuvable.");
    if (!isActive && target.role === "owner") {
      const others = await tx
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.role, "owner"), eq(user.isActive, true), ne(user.id, userId)));
      if (others.length === 0) {
        throw new DomainError("INVALID_INPUT", "Impossible de désactiver le dernier propriétaire.");
      }
    }
    await tx.update(user).set({ isActive, updatedAt: new Date() }).where(eq(user.id, userId));
  });
  if (!isActive) {
    // End the account's open sessions right away.
    const ctx = await getAuth().$context;
    await ctx.internalAdapter.deleteUserSessions(userId);
  }
}

/**
 * Owner only: sets a new temporary password on a receptionist account and ends its
 * open sessions. Returns the password: the caller shows it once, it is never stored in clear.
 * Owner accounts are not reset from here.
 */
export async function resetStaffPassword(userId: string, actor: Actor): Promise<string> {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  const [target] = await getDb().select().from(user).where(eq(user.id, userId));
  if (!target) throw new DomainError("NOT_FOUND", "Compte introuvable.");
  if (target.role === "owner") {
    throw new DomainError(
      "INVALID_INPUT",
      "Le mot de passe d’un propriétaire se change depuis son propre compte.",
    );
  }
  const password = generateTemporaryPassword();
  const ctx = await getAuth().$context;
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(password));
  await ctx.internalAdapter.deleteUserSessions(userId);
  return password;
}
