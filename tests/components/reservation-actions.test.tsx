import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  transitionReservationAction: vi.fn(),
  setReservationRoomTypeAction: vi.fn(),
  assignRoomsAction: vi.fn(),
  unassignRoomsAction: vi.fn(),
  moveRoomAction: vi.fn(),
  addInternalNoteAction: vi.fn(),
}));
vi.mock("@/lib/actions/admin/reservations", () => actions);

import {
  ReservationActions,
  type ReservationActionsProps,
} from "@/components/admin/ReservationActions";

const base: ReservationActionsProps = {
  canHandle: true,
  canNote: true,
  reservation: {
    id: "r1",
    status: "pending",
    roomTypeId: "t1",
    roomsCount: 1,
    checkIn: "2030-07-01",
    checkOut: "2030-07-04",
    nights: 3,
  },
  roomTypes: [{ id: "t1", name: "Classique", maxGuests: 2, basePriceDzd: 10000 }],
  availability: {
    t1: { freeUnits: 2, pendingOverlapping: 0, freeRooms: [{ id: "a", number: "101", floor: 1 }] },
  },
  assigned: [],
  move: null,
  allowedTransitions: ["confirmed", "declined", "cancelled"],
  today: "2030-06-01",
};

beforeEach(() => vi.clearAllMocks());

describe("ReservationActions", () => {
  it("shows availability and a calculated total before confirming", () => {
    render(<ReservationActions {...base} />);
    expect(screen.getByText(/2 chambre\(s\) libre\(s\) sur ces dates/)).toBeInTheDocument();
    expect(screen.getByText(/Calculé : 30\s000\sDA/)).toBeInTheDocument();
  });

  it("disables Confirmer when the room type is full and explains why", () => {
    render(
      <ReservationActions
        {...base}
        availability={{ t1: { freeUnits: 0, pendingOverlapping: 1, freeRooms: [] } }}
      />,
    );
    expect(screen.getByRole("button", { name: "Confirmer" })).toBeDisabled();
    expect(screen.getByText(/Plus assez de chambres/)).toBeInTheDocument();
  });

  it("asks for confirmation before declining, and only then calls the action", async () => {
    actions.transitionReservationAction.mockResolvedValue({ ok: true, data: {} });
    const user = userEvent.setup();
    render(<ReservationActions {...base} />);
    await user.click(screen.getByRole("button", { name: "Refuser" }));
    expect(actions.transitionReservationAction).not.toHaveBeenCalled();
    expect(screen.getByText("Refuser cette demande ?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Refuser la demande" }));
    await waitFor(() =>
      expect(actions.transitionReservationAction).toHaveBeenCalledWith(
        expect.objectContaining({ id: "r1", to: "declined" }),
      ),
    );
  });

  it("keeps a domain conflict visible inside the dialog", async () => {
    actions.transitionReservationAction.mockResolvedValue({
      ok: false,
      code: "NO_AVAILABILITY",
      message: "Plus assez de chambres libres.",
    });
    const user = userEvent.setup();
    render(<ReservationActions {...base} />);
    await user.click(screen.getByRole("button", { name: "Refuser" }));
    await user.click(screen.getByRole("button", { name: "Refuser la demande" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Plus assez de chambres libres.");
  });

  it("hides every action for a role that cannot handle reservations", () => {
    render(<ReservationActions {...base} canHandle={false} canNote={false} />);
    expect(screen.queryByRole("button", { name: "Confirmer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refuser" })).not.toBeInTheDocument();
    expect(screen.getByText(/réservées à la réception/)).toBeInTheDocument();
  });

  it("blocks check-in until every room is assigned", () => {
    render(
      <ReservationActions
        {...base}
        reservation={{ ...base.reservation, status: "confirmed" }}
        allowedTransitions={["checked_in", "cancelled", "no_show"]}
      />,
    );
    expect(screen.getByRole("button", { name: "Enregistrer l’arrivée" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Marquer absent" })).toBeEnabled();
  });

  it("offers an early check-out for an in-house guest leaving before the planned date", () => {
    render(
      <ReservationActions
        {...base}
        reservation={{ ...base.reservation, status: "checked_in" }}
        assigned={[{ roomId: "a", number: "101" }]}
        allowedTransitions={["checked_out"]}
        today="2030-07-02"
      />,
    );
    expect(screen.getByRole("button", { name: "Départ anticipé" })).toBeInTheDocument();
  });
});
