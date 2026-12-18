import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { hasTestDatabase, makeActor, resetDatabase } from "./helpers";
import type { Actor } from "@/lib/domain/actor";

process.env.BETTER_AUTH_SECRET ??= "integration-test-secret-integration-test-secret";
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";

/** Signs in through Better Auth like the login form does; returns the cookie header of the session. */
async function signIn(email: string, password: string): Promise<Headers> {
  const { getAuth } = await import("@/lib/auth");
  const { headers } = await getAuth().api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

async function row(email: string) {
  const { getDb } = await import("@/lib/db");
  const { user } = await import("@/lib/db/schema");
  const [r] = await getDb().select().from(user).where(eq(user.email, email));
  return r!;
}

async function sessionCount(userId: string) {
  const { getDb } = await import("@/lib/db");
  const { session } = await import("@/lib/db/schema");
  return (await getDb().select().from(session).where(eq(session.userId, userId))).length;
}

describe("temporary passwords (database)", { skip: !hasTestDatabase }, () => {
  let owner: Actor;

  beforeAll(async () => {
    await resetDatabase();
    owner = await makeActor("owner");
  });
  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
  });

  it("a new receptionist must change the password; the first change clears it", async () => {
    const { createReceptionist, changeOwnPassword } = await import("@/lib/domain/users");
    const { getAuth } = await import("@/lib/auth");
    await createReceptionist(
      { name: "Recep Un", email: "un@test.local", password: "temporary-pass-1" },
      owner,
    );
    expect((await row("un@test.local")).mustChangePassword).toBe(true);

    const headers = await signIn("un@test.local", "temporary-pass-1");
    // The real session (what getSessionUser reads) carries the flag.
    const live = await getAuth().api.getSession({ headers });
    expect((live?.user as { mustChangePassword?: boolean }).mustChangePassword).toBe(true);

    // Wrong current password and "same password" are refused, the flag stays.
    await expect(
      changeOwnPassword((await row("un@test.local")).id, "not-it-at-all-1", "another-pass-12", headers),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(
      changeOwnPassword(
        (await row("un@test.local")).id,
        "temporary-pass-1",
        "temporary-pass-1",
        headers,
      ),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(
      changeOwnPassword((await row("un@test.local")).id, "temporary-pass-1", "short", headers),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect((await row("un@test.local")).mustChangePassword).toBe(true);

    await changeOwnPassword(
      (await row("un@test.local")).id,
      "temporary-pass-1",
      "my-own-new-password",
      headers,
    );
    expect((await row("un@test.local")).mustChangePassword).toBe(false);
    // The old password no longer works, the new one does and carries no flag.
    await expect(signIn("un@test.local", "temporary-pass-1")).rejects.toBeTruthy();
    const fresh = await getAuth().api.getSession({
      headers: await signIn("un@test.local", "my-own-new-password"),
    });
    expect((fresh?.user as { mustChangePassword?: boolean }).mustChangePassword).toBe(false);
  });

  it("an owner reset of a receptionist sets the flag again and ends their sessions", async () => {
    const { resetStaffPassword } = await import("@/lib/domain/users");
    const target = await row("un@test.local");
    await signIn("un@test.local", "my-own-new-password");
    expect(await sessionCount(target.id)).toBeGreaterThan(0);
    const temp = await resetStaffPassword(target.id, owner);
    expect((await row("un@test.local")).mustChangePassword).toBe(true);
    expect(await sessionCount(target.id)).toBe(0);
    await signIn("un@test.local", temp);
  });

  it("the seeded owner (own password) is not forced to change it", async () => {
    const { ensureOwner } = await import("@/lib/domain/users");
    await ensureOwner({ name: "Propriétaire", email: "boss@test.local", password: "owner-chosen-pass" });
    expect((await row("boss@test.local")).mustChangePassword).toBe(false);
  });

  it("owner:reset logic: new temporary password, flag set, sessions ended; refuses non-owners", async () => {
    const { resetOwnerPassword } = await import("@/lib/domain/users");
    const boss = await row("boss@test.local");
    await signIn("boss@test.local", "owner-chosen-pass");
    expect(await sessionCount(boss.id)).toBe(1);

    const { password } = await resetOwnerPassword("  BOSS@test.local ");
    expect(password).toHaveLength(16);
    expect((await row("boss@test.local")).mustChangePassword).toBe(true);
    expect(await sessionCount(boss.id)).toBe(0);
    await expect(signIn("boss@test.local", "owner-chosen-pass")).rejects.toBeTruthy();
    await signIn("boss@test.local", password);

    await expect(resetOwnerPassword("un@test.local")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    await expect(resetOwnerPassword("nobody@test.local")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
