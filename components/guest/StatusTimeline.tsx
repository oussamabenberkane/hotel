import { timelineLabels } from "@/content/guest";
import type { ReservationStatus } from "@/lib/db/schema";

type Step = {
  key: string;
  label: string;
  state: "done" | "current" | "todo";
  tone?: "bad";
  at?: string;
};

const stamp = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Algiers",
});

/** The steps of a stay for a status. A refused or cancelled request ends on its own step. */
export function stepsFor(
  status: ReservationStatus,
  reached: Partial<Record<string, string>>,
): Step[] {
  const at = (key: string) => reached[key];
  const asked: Step = {
    key: "pending",
    label: timelineLabels.requested,
    state: "done",
    at: at("pending"),
  };
  switch (status) {
    case "declined":
      return [
        asked,
        {
          key: "declined",
          label: timelineLabels.declined,
          state: "current",
          tone: "bad",
          at: at("declined"),
        },
      ];
    case "cancelled":
      return [
        asked,
        {
          key: "cancelled",
          label: timelineLabels.cancelled,
          state: "current",
          tone: "bad",
          at: at("cancelled"),
        },
      ];
    case "no_show":
      return [
        asked,
        { key: "confirmed", label: timelineLabels.confirmed, state: "done", at: at("confirmed") },
        {
          key: "no_show",
          label: timelineLabels.noShow,
          state: "current",
          tone: "bad",
          at: at("no_show"),
        },
      ];
    default: {
      const order: ReservationStatus[] = ["pending", "confirmed", "checked_in", "checked_out"];
      const labels = [
        timelineLabels.requested,
        timelineLabels.confirmed,
        timelineLabels.checkedIn,
        timelineLabels.checkedOut,
      ];
      const index = order.indexOf(status);
      return order.map((key, i) => ({
        key,
        label: labels[i] ?? key,
        state: status === "checked_out" || i < index ? "done" : i === index ? "current" : "todo",
        at: at(key),
      }));
    }
  }
}

export function StatusTimeline({
  status,
  reached,
}: {
  status: ReservationStatus;
  reached: Partial<Record<string, string>>;
}) {
  const steps = stepsFor(status, reached);
  return (
    <ol aria-label="Suivi de la réservation" className="grid">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const dot =
          step.tone === "bad"
            ? "bg-[#b42318] text-white"
            : step.state === "todo"
              ? "border-2 border-sand-300 bg-white text-transparent"
              : "bg-accent-800 text-white";
        return (
          <li
            key={step.key}
            aria-current={step.state === "current" ? "step" : undefined}
            className="grid grid-cols-[2rem_1fr] gap-x-3"
          >
            <span className="flex flex-col items-center">
              <span className={`grid size-8 shrink-0 place-items-center text-sm font-bold ${dot}`}>
                {step.tone === "bad" ? "✕" : step.state === "todo" ? "·" : "✓"}
              </span>
              {last ? null : (
                <span
                  aria-hidden="true"
                  className={`my-1 w-0.5 flex-1 ${steps[i + 1]?.state === "todo" ? "bg-sand-300" : "bg-accent-800"}`}
                />
              )}
            </span>
            <span className={`pb-5 ${last ? "pb-0" : ""}`}>
              <span
                className={`block text-base leading-8 ${step.state === "current" ? "text-accent-800 font-bold" : step.state === "todo" ? "text-ink-muted" : "text-ink font-semibold"}`}
              >
                {step.label}
                <span className="sr-only">
                  {step.state === "done"
                    ? " (étape terminée)"
                    : step.state === "current"
                      ? " (étape en cours)"
                      : " (à venir)"}
                </span>
              </span>
              {step.at && step.state !== "todo" ? (
                <span className="text-ink-muted -mt-1 block text-sm">
                  {stamp.format(new Date(step.at))}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
