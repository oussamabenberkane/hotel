"use client";

import { useEffect, useRef, useState } from "react";
import { formatClock, type Gap, type GapStep, type Sim } from "@/lib/ai/engine";
import { gapOf, GAPS, type GapKind } from "@/lib/ai/gaps";
import { ZONES } from "@/lib/ai/site-plan";
import { PlayIcon } from "../icons";
import { Panel } from "../ui";
import { Analysis } from "./Analysis";
import { seconds, SeverityBadge } from "./parts";
import { SiteView } from "./SiteView";
import { useAiUi } from "./ui-state";
import { useSim } from "./useSim";
import { alertSpeech, hush, speak } from "./voice";
import { VoiceButton } from "./VoiceButton";

const STEPS: { step: GapStep; label: string }[] = [
  { step: "debut", label: "La situation commence" },
  { step: "alerte", label: "Vous êtes prévenu" },
  { step: "decision", label: "Vous décidez" },
  { step: "fin", label: "Situation réglée" },
];

function progress(gap: Gap, name: string, standIn: string | undefined): string {
  const done = gap.marks.fin !== undefined;
  if (gap.outcome === "autorise") return "Vous avez accepté la situation. L’alerte est clôturée.";
  if (gap.outcome === "remplace")
    return done ? `${standIn} a pris la relève.` : `${standIn} arrive pour prendre la relève.`;
  return done ? `${name} a repris son poste.` : `${name} retourne à son poste.`;
}

/** Third tab of the simulations: an employee away from their work, and what the owner can do. */
export function StaffGaps({ stage }: { stage: Sim }) {
  const s = useSim(stage);
  const { gap } = s;
  const [kind, setKind] = useState<GapKind>("zone");
  const incident = gap ? (s.incidents.find((i) => i.id === gap.incidentId) ?? null) : null;
  const def = gapOf(gap?.kind ?? kind);
  const worker = s.workers.find((w) => w.id === def.workerId)!;
  const pending = incident !== null && gap?.outcome === null;
  const standIn = pending ? stage.standIn() : undefined;
  const helper = s.workers.find((w) => w.id === gap?.standInId)?.name;
  const zoned = def.kind === "zone" || def.kind === "interdit";

  const { voice } = useAiUi();
  const spoken = useRef(false);
  useEffect(() => {
    if (pending && !spoken.current && voice && incident) speak(alertSpeech(incident));
    spoken.current = pending;
  }, [pending, voice, incident]);
  useEffect(() => hush, []);

  function play(next: GapKind) {
    setKind(next);
    hush();
    stage.startGap(next);
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" className="a-btn a-btn-primary" onClick={() => play(def.kind)}>
            <PlayIcon className="size-4" />
            {gap ? "Rejouer" : "Lancer"}
          </button>
          <VoiceButton />
        </div>
        <SiteView
          side={gap ? ZONES[worker.post].side : "tout"}
          // Selecting the person shows where they may go, in blue, and may not, in red.
          workerId={gap && zoned && gap.marks.fin === undefined ? worker.id : null}
          incident={pending ? incident : null}
          source={stage}
          live={false}
        />
        <ol className="mt-4 grid gap-3 sm:grid-cols-4">
          {STEPS.map(({ step, label }) => {
            const at = gap?.marks[step];
            const reached = at !== undefined;
            return (
              <li
                key={step}
                className={`border-t-4 pt-2 transition-colors duration-300 ${reached ? "border-[var(--a-primary)]" : "border-[#d5e2e8]"}`}
              >
                <span
                  className={`block text-sm font-semibold ${reached ? "text-accent-800" : "text-ink-muted"}`}
                >
                  {label}
                </span>
                <span className="text-ink-muted text-sm">
                  {reached ? seconds(at) : "En attente"}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="text-ink-muted mt-4 text-sm">
          Personnes et situations inventées. Les employés sont reconnus à leur tenue et à leur
          badge, pas à leur visage. Une alerte signale un fait, la décision reste la vôtre.
        </p>
      </div>

      <div className="grid gap-5">
        {gap ? (
          <section className="a-panel px-5 py-4" aria-live="polite">
            {incident ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={incident.severity} />
                  <span className="text-ink-muted text-sm">
                    {ZONES[incident.zoneId].name}, {formatClock(incident.at)}
                  </span>
                </div>
                <h3 className="font-display text-accent-800 mt-2 text-lg leading-snug font-semibold">
                  {incident.title}
                </h3>
                <p className="mt-1 mb-3 text-sm">{incident.detail}</p>
                {pending ? (
                  <>
                    <Analysis incident={incident} source={stage} />
                    <p className="mt-3 rounded-xl bg-[#ebf7fb] px-3.5 py-2.5 text-sm font-medium text-[#0a4a62]">
                      {incident.advice}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="a-btn a-btn-primary a-btn-sm"
                        onClick={() => stage.recall(worker.id)}
                      >
                        Rappeler à son poste
                      </button>
                      {standIn ? (
                        <button
                          type="button"
                          className="a-btn a-btn-secondary a-btn-sm"
                          onClick={() => stage.replaceStray()}
                        >
                          Envoyer {standIn.def.name} en relève
                        </button>
                      ) : null}
                      {def.allow ? (
                        <button
                          type="button"
                          className="a-btn a-btn-secondary a-btn-sm"
                          onClick={() => stage.allowStray()}
                        >
                          {def.allow}
                        </button>
                      ) : null}
                    </div>
                    {standIn ? null : (
                      <p className="text-ink-muted mt-2 text-sm">
                        Personne du même métier n’est libre pour une relève.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="rounded-xl bg-[#ebf7fb] px-3.5 py-2.5 text-sm font-medium text-[#0a4a62]">
                    {progress(gap, worker.name, helper)}
                  </p>
                )}
                <ol className="mt-4 grid gap-1.5 border-t border-[var(--a-line-soft)] pt-3 text-sm">
                  {incident.log.map((entry, i) => (
                    <li key={i} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-2">
                      <span className="text-ink-muted">{formatClock(entry.at)}</span>
                      <span>{entry.text}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="text-ink-muted text-sm">
                <span className="text-accent-800 font-semibold">{worker.name}</span>,{" "}
                {worker.title.toLowerCase()}. Rien n’est encore signalé.
              </p>
            )}
          </section>
        ) : null}
        <Panel title="Choisir une situation" flush>
          <ul className="divide-y divide-[var(--a-line-soft)]">
            {GAPS.map((g) => (
              <li key={g.kind}>
                <button
                  type="button"
                  aria-pressed={gap?.kind === g.kind}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3 text-left font-semibold hover:bg-[#f6fafc] aria-pressed:bg-[#ebf7fb]"
                  onClick={() => play(g.kind)}
                >
                  {g.cue}
                  <SeverityBadge severity={g.severity} />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
