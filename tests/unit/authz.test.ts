import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserRole } from "@/lib/db/schema";

const session = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/session", () => ({ getSessionUser: async () => session.current }));

import {
  authorize,
  AuthzError,
  can,
  PERMISSIONS,
  requirePermission,
  requireRole,
  requireSignedIn,
  type Permission,
} from "@/lib/authz";

const user = (role: UserRole) => ({ id: `u-${role}`, email: `${role}@x.test`, name: role, role });

/** The owner is the only role: they can do everything, the former roles nothing. */
const EXPECTED: Permission[] = [
  "reservations.view",
  "reservations.handle",
  "reservations.notes",
  "daypasses.view",
  "daypasses.handle",
  "rooms.status",
  "rooms.edit",
  "roomTypes.edit",
  "prices.edit",
  "settings.edit",
  "users.manage",
  "finances.manage",
  "ai.view",
];
const FORMER = ["admin", "receptionist"] as const;

beforeEach(() => {
  session.current = null;
});

describe("permission matrix", () => {
  it("lists exactly the expected permissions", () => {
    expect(Object.keys(PERMISSIONS).sort()).toEqual([...EXPECTED].sort());
  });
  it.each(EXPECTED)("%s: the owner only", (permission) => {
    expect(can("owner", permission)).toBe(true);
    for (const role of FORMER) expect(can(role, permission)).toBe(false);
  });
});

describe("authorize", () => {
  it("rejects a missing user as UNAUTHENTICATED", () => {
    expect(() => authorize(null, ["owner"])).toThrowError(AuthzError);
    try {
      authorize(null, ["owner"]);
    } catch (error) {
      expect((error as AuthzError).code).toBe("UNAUTHENTICATED");
    }
  });
  it("rejects a wrong role as FORBIDDEN", () => {
    try {
      authorize(user("receptionist"), ["owner"]);
      expect.unreachable();
    } catch (error) {
      expect((error as AuthzError).code).toBe("FORBIDDEN");
    }
  });
  it("returns the user when the role matches", () => {
    expect(authorize(user("owner"), ["owner"]).role).toBe("owner");
  });
});

describe("requireRole", () => {
  it("throws UNAUTHENTICATED without a session", async () => {
    await expect(requireRole("owner", "receptionist")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });
  it("lets an owner through owner-only checks", async () => {
    session.current = user("owner");
    await expect(requireRole("owner")).resolves.toMatchObject({ role: "owner" });
  });
  it("blocks a receptionist from owner-only checks", async () => {
    session.current = user("receptionist");
    await expect(requireRole("owner")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("requirePermission", () => {
  it.each(EXPECTED)(
    "%s: allowed for the owner, FORBIDDEN for a former role",
    async (permission) => {
      session.current = user("owner");
      await expect(requirePermission(permission)).resolves.toMatchObject({ role: "owner" });
      for (const role of FORMER) {
        session.current = user(role);
        await expect(requirePermission(permission)).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
    },
  );
});

describe("temporary password (mustChangePassword)", () => {
  const temp = (role: UserRole) => ({ ...user(role), mustChangePassword: true });

  it("refuses an owner who must change their password, for every permission", async () => {
    session.current = temp("owner");
    await expect(requireRole("owner")).rejects.toMatchObject({ code: "PASSWORD_CHANGE_REQUIRED" });
    for (const permission of EXPECTED) {
      await expect(requirePermission(permission)).rejects.toMatchObject({
        code: "PASSWORD_CHANGE_REQUIRED",
      });
    }
  });

  it("requireSignedIn (password change, sign-out) lets them through, but not a visitor", async () => {
    session.current = temp("owner");
    await expect(requireSignedIn()).resolves.toMatchObject({ mustChangePassword: true });
    session.current = null;
    await expect(requireSignedIn()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("a normal session (flag false or absent) is unaffected", async () => {
    session.current = { ...user("owner"), mustChangePassword: false };
    await expect(requireRole("owner")).resolves.toMatchObject({ role: "owner" });
  });
});
