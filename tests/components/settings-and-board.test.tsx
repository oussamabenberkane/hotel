import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const settings = vi.hoisted(() => ({ updateSettingAction: vi.fn() }));
const inventory = vi.hoisted(() => ({
  updateRoomTypeAction: vi.fn(),
  setRoomStatusAction: vi.fn(),
}));
vi.mock("@/lib/actions/admin/settings", () => settings);
vi.mock("@/lib/actions/admin/inventory", () => inventory);

import { RoomBoard } from "@/components/admin/RoomBoard";
import { SettingsForms } from "@/components/admin/SettingsForms";

beforeEach(() => vi.clearAllMocks());

const values = {
  capacity: 600,
  season: { open: "06-01", close: "09-30" },
  hours: { open: "10:00", close: "18:00" },
  checkIn: "14:00",
  checkOut: "12:00",
  passPrices: { adult: 1500, child: 1000, family: 4500 },
};

describe("SettingsForms", () => {
  it("rejects a zero capacity and saves a valid one through the action", async () => {
    settings.updateSettingAction.mockResolvedValue({ ok: true, data: undefined });
    const user = userEvent.setup();
    render(<SettingsForms values={values} roomTypes={[]} canEditPrices />);
    const cap = screen.getByLabelText("Visiteurs par jour");
    await user.clear(cap);
    await user.type(cap, "0");
    expect(screen.getByText(/nombre entier supérieur à 0/)).toBeInTheDocument();
    await user.clear(cap);
    await user.type(cap, "450");
    await user.click(screen.getAllByRole("button", { name: "Enregistrer" })[0]!);
    expect(settings.updateSettingAction).toHaveBeenCalledWith({
      key: "park.daily_capacity",
      value: 450,
    });
  });
});

const room = (over: object) => ({
  id: "a",
  number: "101",
  floor: 1,
  status: "available" as const,
  isActive: true,
  roomTypeId: "t",
  roomTypeName: "Classique",
  guest: null,
  ...over,
});

describe("RoomBoard", () => {
  const board = {
    total: 2,
    floors: [
      {
        floor: 1,
        rooms: [
          room({ id: "a", number: "101" }),
          room({
            id: "b",
            number: "102",
            status: "occupied",
            guest: { reservationId: "r", fullName: "Client Test", checkOut: "2030-07-04" },
          }),
        ],
      },
    ],
  };

  it("shows today's guest on an occupied room and forbids freeing it by hand", () => {
    render(<RoomBoard board={board} canChange />);
    expect(screen.getByText("Client Test")).toBeInTheDocument();
    const occupiedSelect = screen.getByLabelText("Statut de la chambre 102");
    expect(occupiedSelect.querySelector('option[value="available"]')).toBeDisabled();
    const freeSelect = screen.getByLabelText("Statut de la chambre 101");
    expect(freeSelect.querySelector('option[value="available"]')).not.toBeDisabled();
  });

  it("is read-only without the room status permission", () => {
    render(<RoomBoard board={board} canChange={false} />);
    expect(screen.queryByLabelText("Statut de la chambre 101")).not.toBeInTheDocument();
  });

  it("shows prices read-only, with no price inputs, when the role cannot edit them", () => {
    render(
      <SettingsForms
        values={values}
        roomTypes={[{ id: "t1", name: "Vue mer", basePriceDzd: 9000 }]}
        canEditPrices={false}
      />,
    );
    expect(screen.getByText(/Seul le propriétaire modifie les tarifs/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Adulte (DA)")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Capacité du parc", { exact: false })).toBeDefined();
  });
});
