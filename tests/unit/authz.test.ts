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

/** The permission matrix of the spec, written out independently of PERMISSIONS. */
const EXPECTED: Record<Permission, { owner: boolean; admin: boolean; receptionist: boolean }> = {
  "reservations.view": { owner: true, admin: true, receptionist: true },
  "reservations.handle": { owner: true, admin: true, receptionist: true },
  "reservations.notes": { owner: true, admin: true, receptionist: true },
  "daypasses.view": { owner: true, admin: true, receptionist: true },
  "daypasses.handle": { owner: true, admin: true, receptionist: true },
  "rooms.status": { owner: true, admin: true, receptionist: true },
  "rooms.edit": { owner: true, admin: true, receptionist: false },
  "roomTypes.edit": { owner: true, admin: true, receptionist: false },
  "prices.edit": { owner: true, admin: false, receptionist: false },
  "settings.edit": { owner: true, admin: true, receptionist: false },
  "users.manage": { owner: true, admin: false, receptionist: false },
  "finances.manage": { owner: true, admin: false, receptionist: false },
};

beforeEach(() => {
  session.current = null;
});

describe("permission matrix", () => {
  it("lists exactly the expected permissions", () => {
    expect(Object.keys(PERMISSIONS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });
  for (const [permission, roles] of Object.entries(EXPECTED) as [
    Permission,
    { owner: boolean; admin: boolean; receptionist: boolean },
  ][]) {
    for (const role of ["owner", "admin", "receptionist"] as const) {
      it(`${role} ${roles[role] ? "can" : "cannot"} ${permission}`, () => {
        expect(can(role, permission)).toBe(roles[role]);
      });
    }
  }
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
    expect(authorize(user("owner"), ["owner", "receptionist"]).role).toBe("owner");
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
  it("lets a receptionist through staff checks", async () => {
    session.current = user("receptionist");
    await expect(requireRole("owner", "receptionist")).resolves.toMatchObject({
      role: "receptionist",
    });
  });
});

describe("requirePermission", () => {
  for (const [permission, roles] of Object.entries(EXPECTED) as [
    Permission,
    { owner: boolean; admin: boolean; receptionist: boolean },
  ][]) {
    for (const role of ["owner", "receptionist"] as const) {
      it(`${role} → ${permission} ${roles[role] ? "allowed" : "FORBIDDEN"}`, async () => {
        session.current = user(role);
        const result = requirePermission(permission);
        if (roles[role]) await expect(result).resolves.toMatchObject({ role });
        else await expect(result).rejects.toMatchObject({ code: "FORBIDDEN" });
      });
    }
  }
});

describe("temporary password (mustChangePassword)", () => {
  const temp = (role: UserRole) => ({ ...user(role), mustChangePassword: true });

  it("requireRole refuses a user who must change their password, for every role and permission", async () => {
    for (const role of ["owner", "receptionist"] as const) {
      session.current = temp(role);
      await expect(requireRole("owner", "receptionist")).rejects.toMatchObject({
        code: "PASSWORD_CHANGE_REQUIRED",
      });
      for (const permission of Object.keys(PERMISSIONS) as Permission[]) {
        await expect(requirePermission(permission)).rejects.toMatchObject({
          code: expect.stringMatching(/PASSWORD_CHANGE_REQUIRED|FORBIDDEN/),
        });
      }
    }
    session.current = temp("owner");
    await expect(requirePermission("settings.edit")).rejects.toMatchObject({
      code: "PASSWORD_CHANGE_REQUIRED",
    });
  });

  it("requireSignedIn (password change, sign-out) lets them through, but not a visitor", async () => {
    session.current = temp("receptionist");
    await expect(requireSignedIn()).resolves.toMatchObject({ mustChangePassword: true });
    session.current = null;
    await expect(requireSignedIn()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("a normal session (flag false or absent) is unaffected", async () => {
    session.current = { ...user("owner"), mustChangePassword: false };
    await expect(requireRole("owner")).resolves.toMatchObject({ role: "owner" });
  });
});
