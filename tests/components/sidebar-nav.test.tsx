import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SidebarNav } from "@/components/admin/SidebarNav";

const counts = { pendingReservations: 3, pendingDayPasses: 0 };
const links = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));

describe("SidebarNav permission gating", () => {
  it("the owner sees every section, the AI centre included", () => {
    render(<SidebarNav role="owner" counts={counts} />);
    expect(links()).toEqual(
      expect.arrayContaining([
        "/admin/ia",
        "/admin/ia/alertes",
        "/admin/equipe",
        "/admin/parametres",
        "/admin/finances",
      ]),
    );
  });

  it("hides the AI centre when the showcase is off", () => {
    render(<SidebarNav role="owner" counts={counts} ai={false} />);
    expect(links().filter((href) => href?.startsWith("/admin/ia"))).toEqual([]);
    expect(links()).toContain("/admin/equipe");
  });

  it("a former role sees nothing it could open", () => {
    render(<SidebarNav role="receptionist" counts={counts} />);
    expect(links()).toEqual(["/admin"]);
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
