"use client";

import type { ReactNode } from "react";
import type { Tone } from "@/lib/admin/labels";
import {
  formatClock,
  sim,
  type Coverage,
  type Sim,
  type Suggestion,
  type WorkerStatus,
} from "@/lib/ai/engine";
import { severityLabel, severityTone, type Severity } from "@/lib/ai/incidents";
import { ZONES } from "@/lib/ai/site-plan";
import { UserIcon } from "../icons";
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
  ecart: "À vérifier",
};
export const workerStatusTone: Record<WorkerStatus, Tone> = {
  "en-poste": "green",
  "en-route": "slate",
  "en-mission": "amber",
  pause: "violet",
  absent: "rose",
  "hors-zone": "rose",
  ecart: "amber",
};

export const seconds = (n: number) => {
  const s = Math.round(n);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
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

export function Suggestions({
  items,
  empty,
  source = sim,
}: {
  items: readonly Suggestion[];
  empty: ReactNode;
  /** The owner's live day by default; the staffing test passes its own simulation. */
  source?: Sim;
}) {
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
                source.apply(s);
              }}
            >
              {s.action}
            </button>
            <button
              type="button"
              className="a-btn a-btn-quiet a-btn-sm"
              onClick={() => source.ignore(s.id)}
            >
              Ignorer
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One pool: swimmers, lifeguards present and lifeguards missing. */
export function PoolRow({ c }: { c: Coverage }) {
  const missing = Math.max(0, c.needed - c.guards);
  const tone =
    c.state === "ok"
      ? "green"
      : c.state === "vide"
        ? "rose"
        : c.state === "manque"
          ? "amber"
          : "slate";
  const word =
    c.state === "ok"
      ? "Bien couvert"
      : c.state === "vide"
        ? "Sans surveillance"
        : c.state === "manque"
          ? "À renforcer"
          : "Fermé";
  return (
    <li className="flex items-center justify-between gap-4">
      <div>
        <p className="text-accent-800 font-semibold">{ZONES[c.zoneId].name}</p>
        <p className="text-ink-muted text-sm">
          {c.swimmers} baigneurs, {c.guards} sur {Math.max(c.needed, c.guards)} maîtres-nageurs
        </p>
        <span className="mt-1 flex gap-0.5" aria-hidden="true">
          {Array.from({ length: c.guards }, (_, i) => (
            <UserIcon key={i} className="size-5 text-[#0a86ab]" />
          ))}
          {c.state === "ferme"
            ? null
            : Array.from({ length: missing }, (_, i) => (
                <UserIcon
                  key={`m${i}`}
                  className="size-5 text-[#ff6b4a]"
                  strokeDasharray="2.5 2.5"
                />
              ))}
        </span>
      </div>
      <StatusBadge tone={tone}>{word}</StatusBadge>
    </li>
  );
}
