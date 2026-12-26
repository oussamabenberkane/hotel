import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ setUserActiveAction: vi.fn() }));
vi.mock("@/lib/actions/admin/users", () => actions);

import { UsersPanel } from "@/components/admin/UsersPanel";
import type { StaffUser } from "@/lib/queries/admin/users";

const person = (id: string, name: string, over: Partial<StaffUser> = {}): StaffUser => ({
  id,
  name,
  email: `${id}@x.dz`,
  role: "owner",
  isActive: true,
  createdAt: new Date(),
  ...over,
});
const owner = person("o1", "Karim");
const former = person("r1", "Amel", { role: "receptionist", isActive: false });

beforeEach(() => vi.clearAllMocks());

describe("UsersPanel", () => {
  it("offers no way to create an account, to close the last owner or to reopen a former one", () => {
    render(<UsersPanel users={[owner, former]} currentUserId="someone-else" />);
    expect(screen.getByText("Amel")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Désactiver" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Réactiver" })).not.toBeInTheDocument();
  });

  it("asks before deactivating a second owner", async () => {
    actions.setUserActiveAction.mockResolvedValue({ ok: true, data: undefined });
    const user = userEvent.setup();
    render(<UsersPanel users={[owner, person("o2", "Lina")]} currentUserId="o1" />);
    await user.click(screen.getByRole("button", { name: "Désactiver" }));
    expect(actions.setUserActiveAction).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: "Désactiver" }).at(-1)!);
    expect(actions.setUserActiveAction).toHaveBeenCalledWith({ userId: "o2", isActive: false });
  });
});
