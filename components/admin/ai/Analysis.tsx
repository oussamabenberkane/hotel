"use client";

import { useEffect, useState } from "react";
import { readingOf, type Reading } from "@/lib/ai/detection";
import { sim, type Sim } from "@/lib/ai/engine";
import type { Incident } from "@/lib/ai/incidents";
import { CheckIcon } from "../icons";

/** Follows the analysis between two updates of the simulation; stops once it is settled. */
export function useReading(incident: Incident | null, source: Sim = sim): Reading | null {
  const [, tick] = useState(0);
  const reading = incident ? readingOf(incident, source) : null;
  const moving = reading?.state === "analyse";
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => tick((n) => n + 1), 120);
    return () => clearInterval(timer);
  }, [moving]);
  return reading;
}

const TITLES = {
  brut: "Personne ne regarde cette caméra",
  analyse: "Analyse en cours",
} as const;

/** The clues found so far and the certainty they give. */
export function Analysis({ incident, source = sim }: { incident: Incident; source?: Sim }) {
  const reading = useReading(incident, source);
  if (!reading) return null;
  const { state, verdict, certainty, clues } = reading;
  return (
    <div className="rounded-xl bg-[#f4f9fb] px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-accent-800 text-sm font-semibold">
          {state === "danger" ? verdict : TITLES[state]}
        </h4>
        {state === "brut" ? null : (
          <span
            className={`font-display text-xl font-bold tabular-nums ${state === "danger" ? "text-[#c42a4d]" : "text-accent-800"}`}
          >
            {certainty} %<span className="sr-only"> de certitude</span>
          </span>
        )}
      </div>
      {state === "brut" ? (
        <p className="text-ink-muted mt-1 text-sm">
          Sans l’IA, l’image est enregistrée mais personne n’est prévenu.
        </p>
      ) : (
        <>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e2ebef]"
            aria-hidden="true"
          >
            <div
              className={`h-full origin-left rounded-full transition-transform duration-200 motion-reduce:transition-none ${state === "danger" ? "bg-[#e0486b]" : "bg-[var(--a-primary)]"}`}
              style={{ transform: `scaleX(${certainty / 100})` }}
            />
          </div>
          <ol className="mt-2.5 grid gap-1 text-sm">
            {clues.map(({ text, seen }) => (
              <li
                key={text}
                className={`flex items-start gap-2 transition-opacity duration-300 motion-reduce:transition-none ${seen ? "" : "text-ink-muted opacity-55"}`}
              >
                {seen ? (
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-[#0a86ab]" />
                ) : (
                  <span
                    className="mt-1.5 ml-1 size-2 shrink-0 rounded-full border border-[#8aa3af]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {text}
                  <span className="sr-only">{seen ? ", repéré" : ", en attente"}</span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
