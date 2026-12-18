import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { RangeCalendar, type DateRange } from "@/components/reservation/RangeCalendar";
import { ReservationRecap } from "@/components/reservation/ReservationRecap";

vi.mock("@/lib/actions/booking", () => ({}));

function Harness({ blocked = [] }: { blocked?: { startDate: string; endDate: string }[] }) {
  const [range, setRange] = useState<DateRange>({ checkIn: "", checkOut: "" });
  return (
    <>
      <RangeCalendar
        value={range}
        onChange={setRange}
        blocked={blocked}
        today="2030-07-01"
        maxDate="2031-12-31"
        degraded={false}
      />
      <output data-testid="range">{`${range.checkIn}|${range.checkOut}`}</output>
    </>
  );
}

describe("RangeCalendar quick picks", () => {
  it("offers a week-end before any date is chosen and sets the stay in one tap", async () => {
    render(<Harness />);
    // 2030-07-01 is a Monday, so the next week-end is Friday 5th to Sunday 7th.
    await userEvent.click(screen.getByRole("button", { name: /Ce week-end/ }));
    expect(screen.getByTestId("range")).toHaveTextContent("2030-07-05|2030-07-07");
  });

  it("offers night counts once an arrival is chosen", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: /10 juillet 2030/ }));
    await userEvent.click(screen.getByRole("button", { name: "3 nuits" }));
    expect(screen.getByTestId("range")).toHaveTextContent("2030-07-10|2030-07-13");
    expect(screen.getByRole("button", { name: "3 nuits" })).toHaveAttribute("aria-pressed", "true");
  });

  it("disables a night count that would cross unavailable dates", async () => {
    render(<Harness blocked={[{ startDate: "2030-07-12", endDate: "2030-07-14" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /10 juillet 2030/ }));
    expect(screen.getByRole("button", { name: "1 nuit" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "5 nuits" })).toBeDisabled();
  });
});

describe("ReservationRecap", () => {
  it("keeps the reference readable as one line of text", () => {
    render(
      <ReservationRecap
        onReset={() => {}}
        recap={{
          reference: "AQH-2030-0042",
          fullName: "Yasmine Benali",
          email: "yasmine@example.com",
          phone: "0555 12 34 56",
          checkIn: "2030-07-10",
          checkOut: "2030-07-13",
          adults: 2,
          children: 0,
          roomName: null,
        }}
      />,
    );
    // The e2e suite matches the full text of one element, so label and value must share it.
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === "P" && /^Référence\s+AQH-\d{4}-\d{4}$/.test(el.textContent?.trim() ?? ""),
      ),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Demande envoyée" })).toBeVisible();
    expect(screen.getByText("3 nuits")).toBeVisible();
    expect(screen.getByText("Yasmine Benali")).toBeVisible();
  });
});
