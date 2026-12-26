"use client";

import type { ReactNode } from "react";
import type { Tone } from "@/lib/admin/labels";
import { formatClock, type Suggestion, type WorkerStatus } from "@/lib/ai/engine";
import { severityLabel, severityTone, type Severity } from "@/lib/ai/incidents";
import { sim } from "@/lib/ai/engine";
import { StatusBadge } from "../ui";
import { useSim } from "./useSim";
import { setAiUi } from "./ui-state";

export const workerStatusLabel: Record<WorkerStatus, string> = {
  "en-poste": "En poste",
  "en-route": "Se déplace",
  "en-mission": "Intervient",
  pause: "En pause",
  absent: "Absent",
  "hors-zone": "Hors de sa zone",
};
export const workerStatusTone: Record<WorkerStatus, Tone> = {
  "en-poste": "green",
  "en-route": "slate",
  "en-mission": "amber",
  pause: "violet",
  absent: "rose",
  "hors-zone": "rose",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <StatusBadge tone={severityTone[severity]}>{severityLabel[severity]}</StatusBadge>;
}

/** Every AI screen says what it is: a scripted day, not the hotel's real cameras. */
export function DemoDay() {
  const { clock } = useSim();
  return (
    <p className="inline-flex flex-wrap items-center gap-x-2 rounded-full bg-[#fdf0d0] px-3 py-1 text-[0.8125rem] font-semibold text-[#7a4d00]">
      Démonstration
      <span className="font-medium">données simulées, samedi 17 juillet, {formatClock(clock)}</span>
    </p>
  );
}

export function Suggestions({ items, empty }: { items: readonly Suggestion[]; empty: ReactNode }) {
  if (items.length === 0) return <div className="text-ink-muted px-5 py-6 text-sm">{empty}</div>;
  return (
    <ul className="divide-y divide-[var(--a-line-soft)]">
      {items.map((s) => (
        <li key={s.id} className="px-5 py-4">
          <p className="text-accent-800 font-semibold">{s.title}</p>
          <p className="text-ink-muted mt-0.5 text-sm">{s.why}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="a-btn a-btn-primary a-btn-sm"
              onClick={() => {
                if (s.run.kind === "respond") setAiUi({ incidentId: s.run.incidentId });
                sim.apply(s);
              }}
            >
              {s.action}
            </button>
            <button
              type="button"
              className="a-btn a-btn-quiet a-btn-sm"
              onClick={() => sim.ignore(s.id)}
            >
              Ignorer
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
