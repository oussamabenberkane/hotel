import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  createReservationByStaffAction: vi.fn(),
  getAvailabilityAction: vi.fn(),
}));
vi.mock("@/lib/actions/admin/reservations", () => actions);

import { StaffReservationForm } from "@/components/admin/StaffReservationForm";

const types = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Classique",
    maxGuests: 2,
    basePriceDzd: 10000,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  actions.getAvailabilityAction.mockResolvedValue({
    ok: true,
    data: { freeUnits: 3, pendingOverlapping: 0, freeRooms: [] },
  });
});

describe("StaffReservationForm", () => {
  it("requires name and phone but not e-mail", async () => {
    const user = userEvent.setup();
    render(<StaffReservationForm roomTypes={types} today="2030-07-01" />);
    expect(screen.getByLabelText("E-mail (facultatif)")).not.toBeRequired();
    await user.click(screen.getByRole("button", { name: "Créer la réservation" }));
    expect(screen.getByText("Indiquez le nom du client.")).toBeInTheDocument();
    expect(screen.getByText(/Le téléphone est obligatoire/)).toBeInTheDocument();
    expect(screen.queryByText(/adresse e-mail n’est pas valide/)).not.toBeInTheDocument();
    expect(actions.createReservationByStaffAction).not.toHaveBeenCalled();
  });

  it("submits without an e-mail", async () => {
    actions.createReservationByStaffAction.mockResolvedValue({
      ok: true,
      data: { id: "x", reference: "AQH-2030-0001", status: "pending" },
    });
    const user = userEvent.setup();
    render(<StaffReservationForm roomTypes={types} today="2030-07-01" />);
    await user.type(screen.getByLabelText("Nom complet"), "Walk In");
    await user.type(screen.getByRole("textbox", { name: "Téléphone" }), "0555123456");
    await user.selectOptions(screen.getByLabelText("État de départ"), "pending");
    await user.click(screen.getByRole("button", { name: "Créer la réservation" }));
    await waitFor(() =>
      expect(actions.createReservationByStaffAction).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: "Walk In",
          email: "",
          status: "pending",
          source: "phone",
        }),
      ),
    );
  });

  it("rejects a malformed e-mail but accepts a blank one", async () => {
    const user = userEvent.setup();
    render(<StaffReservationForm roomTypes={types} today="2030-07-01" />);
    await user.type(screen.getByLabelText("E-mail (facultatif)"), "pas-un-email");
    await user.click(screen.getByRole("button", { name: "Créer la réservation" }));
    expect(screen.getByText(/adresse e-mail n’est pas valide/)).toBeInTheDocument();
  });

  it("needs a room type unless the request stays pending", async () => {
    const user = userEvent.setup();
    render(<StaffReservationForm roomTypes={types} today="2030-07-01" />);
    await user.type(screen.getByLabelText("Nom complet"), "Walk In");
    await user.type(screen.getByRole("textbox", { name: "Téléphone" }), "0555123456");
    await user.click(screen.getByRole("button", { name: "Créer la réservation" }));
    expect(screen.getByText("Choisissez un type de chambre.")).toBeInTheDocument();
  });
});
