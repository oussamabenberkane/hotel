import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  createReceptionistAction: vi.fn(),
  resetPasswordAction: vi.fn(),
  setUserActiveAction: vi.fn(),
}));
vi.mock("@/lib/actions/admin/users", () => actions);

import { UsersPanel } from "@/components/admin/UsersPanel";

const owner = {
  id: "o1",
  name: "Owner",
  email: "o@x.dz",
  role: "owner" as const,
  isActive: true,
  createdAt: new Date(),
};
const rec = {
  id: "r1",
  name: "Reception",
  email: "r@x.dz",
  role: "receptionist" as const,
  isActive: true,
  createdAt: new Date(),
};

beforeEach(() => vi.clearAllMocks());

describe("UsersPanel", () => {
  it("never offers to deactivate the last active owner, and has no delete button", () => {
    render(<UsersPanel users={[owner, rec]} currentUserId="someone-else" />);
    expect(screen.getByText("Dernier propriétaire actif")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Désactiver" })).toHaveLength(1); // the receptionist
    expect(screen.queryByRole("button", { name: /supprimer/i })).not.toBeInTheDocument();
  });

  it("shows a generated password once after creating a receptionist", async () => {
    actions.createReceptionistAction.mockResolvedValue({
      ok: true,
      data: { id: "n", email: "new@x.dz", password: "Abcdefgh23456789" },
    });
    const user = userEvent.setup();
    render(<UsersPanel users={[owner]} currentUserId="o1" />);
    await user.type(screen.getByLabelText("Nom"), "Nouvelle Recep");
    await user.type(screen.getByLabelText("E-mail de connexion"), "new@x.dz");
    await user.click(screen.getByRole("button", { name: "Créer le compte" }));
    expect(await screen.findByTestId("temporary-password")).toHaveTextContent("Abcdefgh23456789");
    expect(actions.createReceptionistAction).toHaveBeenCalledWith({
      name: "Nouvelle Recep",
      email: "new@x.dz",
    });
    await user.click(screen.getByRole("button", { name: "J’ai noté le mot de passe" }));
    await waitFor(() => expect(screen.queryByTestId("temporary-password")).not.toBeInTheDocument());
  });

  it("confirms before resetting a password", async () => {
    actions.resetPasswordAction.mockResolvedValue({
      ok: true,
      data: { password: "ZzzzYyyy23456789" },
    });
    const user = userEvent.setup();
    render(<UsersPanel users={[owner, rec]} currentUserId="o1" />);
    await user.click(screen.getByRole("button", { name: "Nouveau mot de passe" }));
    expect(actions.resetPasswordAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Générer le mot de passe" }));
    expect(await screen.findByTestId("temporary-password")).toHaveTextContent("ZzzzYyyy23456789");
  });
});
