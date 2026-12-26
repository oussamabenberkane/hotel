"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { formatClock, sim } from "@/lib/ai/engine";
import {
  SCRIPTED,
  SCRIPT_GROUPS,
  severityRank,
  statusLabel,
  type ScriptedKind,
} from "@/lib/ai/incidents";
import { ZONES } from "@/lib/ai/site-plan";
import { CloseIcon } from "../icons";
import { SeverityBadge } from "./parts";
import { dismissAlert, resetAiUi, setAiUi, togglePresenter, useAiUi } from "./ui-state";
import { useSim } from "./useSim";
import { alertSpeech, speak } from "./voice";

/** On every staff page: keeps the simulation running, shows new alerts and the presenter's panel. */
export function AiOverlay() {
  useEffect(() => {
    const timer = setInterval(() => sim.advance(performance.now()), 200);
    const onKey = (event: KeyboardEvent) => {
      const field = (event.target as HTMLElement | null)?.closest(
        "input, textarea, select, [contenteditable]",
      );
      if (event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === "KeyP" && !field)
        togglePresenter();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <>
      <AlertStack />
      <AlertVoice />
      <PresenterPanel />
    </>
  );
}

/** Reads each new alert once, the most serious first; those already open are not repeated. */
function AlertVoice() {
  const { incidents } = useSim();
  const { voice } = useAiUi();
  const known = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const open = incidents.filter((i) => i.status !== "close" && i.kind !== "absence");
    const key = (i: (typeof open)[number]) => `${i.id} ${i.kind}`;
    const fresh = open
      .filter((i) => !known.current.has(key(i)))
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity])[0];
    known.current = new Set(open.map(key));
    if (voice && fresh) speak(alertSpeech(fresh));
  }, [incidents, voice]);
  return null;
}

function AlertStack() {
  const { incidents } = useSim();
  const { dismissed } = useAiUi();
  const router = useRouter();
  const live = usePathname() === "/admin/ia";
  const shown = incidents
    .filter((i) => i.status !== "close" && i.kind !== "absence" && !dismissed.includes(i.id))
    .slice(0, 3);
  return (
    <div
      role="alert"
      className="pointer-events-none fixed top-20 right-4 z-40 flex w-[min(23rem,calc(100vw-2rem))] flex-col gap-2.5"
    >
      {/* The live view already shows its alerts next to the plan. */}
      {live
        ? null
        : shown.map((i) => (
            <article
              key={i.id}
              className={`ai-alert pointer-events-auto rounded-2xl border bg-white p-4 shadow-[0_24px_50px_-18px_rgb(5_40_58/0.45)] ${
                i.severity === "critique" ? "border-[#e0486b]" : "border-[var(--a-line)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <SeverityBadge severity={i.severity} />
                <button
                  type="button"
                  className="text-ink-muted -m-1.5 cursor-pointer rounded-lg p-1.5 hover:bg-[#e6f0f4]"
                  onClick={() => dismissAlert(i.id)}
                >
                  <CloseIcon className="size-4" />
                  <span className="sr-only">Masquer cette alerte</span>
                </button>
              </div>
              <h2 className="font-display text-accent-800 mt-2 font-semibold">{i.title}</h2>
              <p className="text-ink-muted text-sm">
                {ZONES[i.zoneId].name}, {formatClock(i.at)}. {statusLabel[i.status]}.
              </p>
              <button
                type="button"
                className="a-btn a-btn-primary a-btn-sm mt-3"
                onClick={() => {
                  setAiUi({ incidentId: i.id, workerId: null });
                  router.push("/admin/ia");
                }}
              >
                Voir la caméra
              </button>
            </article>
          ))}
    </div>
  );
}

const CUES = Object.entries(SCRIPTED) as [ScriptedKind, (typeof SCRIPTED)[ScriptedKind]][];

function PresenterPanel() {
  const { presenter } = useAiUi();
  const { incidents } = useSim();
  if (!presenter) return null;
  const running = (kind: string) => incidents.some((i) => i.kind === kind && i.status !== "close");
  const cue = "a-btn a-btn-secondary a-btn-sm !px-2.5 !text-[0.8125rem]";
  const play = (run: () => void) => {
    setAiUi({ incidentId: null, workerId: null });
    run();
  };
  return (
    <section
      aria-label="Panneau de présentation"
      className="fixed right-4 bottom-4 z-40 max-h-[calc(100svh-6rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[var(--a-line)] bg-white p-4 shadow-[0_24px_60px_-16px_rgb(5_40_58/0.5)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-accent-800 font-semibold">Panneau de présentation</h2>
          <p className="text-ink-muted text-[0.8125rem]">Maj + P pour l’afficher ou le masquer</p>
        </div>
        <button
          type="button"
          className="text-ink-muted cursor-pointer rounded-lg p-1.5 hover:bg-[#e6f0f4]"
          onClick={togglePresenter}
        >
          <CloseIcon className="size-4" />
          <span className="sr-only">Masquer le panneau</span>
        </button>
      </div>
      <h3 className="text-accent-800 mt-3 mb-1.5 text-sm font-semibold">Équipe</h3>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={cue}
          disabled={running("hors-zone")}
          onClick={() => play(() => sim.triggerBreach("walid", "technique"))}
        >
          Walid quitte sa zone
        </button>
        <button
          type="button"
          className={cue}
          disabled={running("hors-zone")}
          onClick={() => play(() => sim.triggerBreach("samia", "spa"))}
        >
          Samia va au spa
        </button>
        <button
          type="button"
          className={cue}
          disabled={running("pause-longue")}
          onClick={() => play(() => sim.triggerLongBreak())}
        >
          Pause trop longue
        </button>
      </div>
      {SCRIPT_GROUPS.map((group) => (
        <div key={group}>
          <h3 className="text-accent-800 mt-3 mb-1.5 text-sm font-semibold">{group}</h3>
          <div className="flex flex-wrap gap-1.5">
            {CUES.filter(([, def]) => def.group === group).map(([kind, def]) => (
              <button
                key={kind}
                type="button"
                className={cue}
                disabled={running(kind)}
                onClick={() => play(() => sim.trigger(kind))}
              >
                {def.cue}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="a-btn a-btn-quiet a-btn-sm mt-4 w-full"
        onClick={() => {
          sim.reset();
          resetAiUi();
        }}
      >
        Recommencer la démonstration
      </button>
    </section>
  );
}
