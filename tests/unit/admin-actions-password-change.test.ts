import { beforeEach, describe, expect, it, vi } from "vitest";

// A signed-in user who still has a temporary password calls server actions directly.
const domain = vi.hoisted(() => ({
  settings: { updateSetting: vi.fn(), isSettingKey: () => true },
  reservations: {},
  users: {
    createStaffMember: vi.fn(),
    ASSIGNABLE_ROLES: ["admin", "receptionist"],
    resetStaffPassword: vi.fn(),
    setUserActive: vi.fn(),
    changeOwnPassword: vi.fn(),
    generateTemporaryPassword: () => "x",
    newStaffSchema: { omit: () => ({ extend: () => ({ parse: (v: unknown) => v }) }) },
  },
}));
vi.mock("@/lib/domain/settings", () => domain.settings);
vi.mock("@/lib/domain/users", () => domain.users);
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/session", () => ({
  getSessionUser: async () => ({
    id: "own",
    email: "o@x.dz",
    name: "Owner",
    role: "owner",
    mustChangePassword: true,
  }),
}));

import { changePasswordAction } from "@/lib/actions/admin/account";
import { updateSettingAction } from "@/lib/actions/admin/settings";
import {
  createStaffAction,
  resetPasswordAction,
  setUserActiveAction,
} from "@/lib/actions/admin/users";

beforeEach(() => vi.clearAllMocks());

describe("a user on a temporary password", () => {
  it.each([
    ["updateSettingAction", () => updateSettingAction({ key: "park.daily_capacity", value: 10 })],
    ["createStaffAction", () => createStaffAction({ name: "Abc", email: "a@b.dz" })],
    ["resetPasswordAction", () => resetPasswordAction({ userId: "u1" })],
    ["setUserActiveAction", () => setUserActiveAction({ userId: "u1", isActive: false })],
  ])("%s → PASSWORD_CHANGE_REQUIRED, domain untouched (even for an owner)", async (_n, run) => {
    await expect(run()).resolves.toMatchObject({ ok: false, code: "PASSWORD_CHANGE_REQUIRED" });
    expect(domain.settings.updateSetting).not.toHaveBeenCalled();
    expect(domain.users.createStaffMember).not.toHaveBeenCalled();
    expect(domain.users.resetStaffPassword).not.toHaveBeenCalled();
    expect(domain.users.setUserActive).not.toHaveBeenCalled();
  });

  it("can still change their password", async () => {
    domain.users.changeOwnPassword.mockResolvedValue(undefined);
    await expect(
      changePasswordAction({ currentPassword: "temp", newPassword: "a-brand-new-password" }),
    ).resolves.toMatchObject({ ok: true });
    expect(domain.users.changeOwnPassword).toHaveBeenCalledWith(
      "own",
      "temp",
      "a-brand-new-password",
      expect.any(Headers),
    );
  });
});
