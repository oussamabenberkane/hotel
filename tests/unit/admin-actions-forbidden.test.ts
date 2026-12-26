import { beforeEach, describe, expect, it, vi } from "vitest";

// A session with a former role calling server actions directly (no UI involved).
const domain = vi.hoisted(() => ({
  settings: { updateSetting: vi.fn(), isSettingKey: () => true },
  inventory: {
    createRoom: vi.fn(),
    createRoomType: vi.fn(),
    updateRoom: vi.fn(),
    updateRoomType: vi.fn(),
    setRoomStatus: vi.fn(),
  },
  users: {
    setUserActive: vi.fn(),
  },
}));
vi.mock("@/lib/domain/settings", () => domain.settings);
vi.mock("@/lib/domain/inventory-admin", () => domain.inventory);
vi.mock("@/lib/domain/users", () => domain.users);
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/session", () => ({
  getSessionUser: async () => ({ id: "rec", email: "r@x.dz", name: "Rec", role: "receptionist" }),
}));

import {
  setRoomStatusAction,
  createRoomAction,
  createRoomTypeAction,
  updateRoomAction,
  updateRoomTypeAction,
} from "@/lib/actions/admin/inventory";
import { updateSettingAction } from "@/lib/actions/admin/settings";
import { setUserActiveAction } from "@/lib/actions/admin/users";

const uuid = "11111111-1111-4111-8111-111111111111";
beforeEach(() => vi.clearAllMocks());

describe("a former receptionist is refused by every action", () => {
  it.each([
    ["updateSettingAction", () => updateSettingAction({ key: "park.daily_capacity", value: 10 })],
    [
      "updateSettingAction (prices)",
      () =>
        updateSettingAction({ key: "daypass.prices", value: { adult: 1, child: 1, family: 1 } }),
    ],
    ["setUserActiveAction", () => setUserActiveAction({ userId: "u1", isActive: false })],
    ["updateRoomTypeAction", () => updateRoomTypeAction({ id: uuid, patch: { basePriceDzd: 1 } })],
    [
      "createRoomTypeAction",
      () => createRoomTypeAction({ slug: "a", name: "Ab", maxGuests: 2, basePriceDzd: 1 }),
    ],
    ["createRoomAction", () => createRoomAction({ roomTypeId: uuid, number: "9", floor: 1 })],
    ["setRoomStatusAction", () => setRoomStatusAction({ roomId: uuid, status: "cleaning" })],
    ["updateRoomAction", () => updateRoomAction({ id: uuid, patch: { isActive: false } })],
  ])("%s → FORBIDDEN and the domain is not called", async (_n, run) => {
    await expect(run()).resolves.toMatchObject({ ok: false, code: "FORBIDDEN" });
    for (const group of Object.values(domain)) {
      for (const fn of Object.values(group))
        if (vi.isMockFunction(fn)) expect(fn).not.toHaveBeenCalled();
    }
  });
});
