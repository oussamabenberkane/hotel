import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SidebarNav } from "@/components/admin/SidebarNav";

const counts = { pendingReservations: 3, pendingDayPasses: 0 };
const links = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));

describe("SidebarNav permission gating", () => {
  it("owner sees settings, room types and team", () => {
    render(<SidebarNav role="owner" counts={counts} />);
    expect(links()).toEqual(
      expect.arrayContaining(["/admin/parametres", "/admin/equipe", "/admin/types-de-chambre"]),
    );
  });

  it("admin sees settings and room types but not the team", () => {
    render(<SidebarNav role="admin" counts={counts} />);
    const hrefs = links();
    expect(hrefs).toEqual(
      expect.arrayContaining(["/admin/parametres", "/admin/types-de-chambre", "/admin/chambres"]),
    );
    expect(hrefs).not.toContain("/admin/equipe");
  });

  it("receptionist sees desk entries only", () => {
    render(<SidebarNav role="receptionist" counts={counts} />);
    const hrefs = links();
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/admin",
        "/admin/reservations",
        "/admin/chambres",
        "/admin/billets",
      ]),
    );
    expect(hrefs).not.toContain("/admin/parametres");
    expect(hrefs).not.toContain("/admin/equipe");
    expect(hrefs).not.toContain("/admin/types-de-chambre");
    expect(screen.queryByText("Direction")).not.toBeInTheDocument();
  });

  it("shows the pending count and marks the current page", () => {
    render(<SidebarNav role="owner" counts={counts} />);
    expect(screen.getByLabelText("3 en attente")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Tableau de bord/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
