"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PARK_CAPACITY } from "@/lib/ai/advice";
import { drillTimes, MAX_EXTRA, Sim, type Drill, type DrillStep } from "@/lib/ai/engine";
import { DRILLS, SCRIPTED, type DrillKind } from "@/lib/ai/incidents";
import { POOL_IDS, ZONES, type PoolId } from "@/lib/ai/site-plan";
import { RowChart, type Row, type Series } from "../charts/Charts";
import { CloseIcon, PauseIcon, PlayIcon, PlusIcon } from "../icons";
import { Panel } from "../ui";
import { Analysis } from "./Analysis";
import { PoolRow, seconds, SeverityBadge, Suggestions } from "./parts";
import { SiteView } from "./SiteView";
import { StaffGaps } from "./StaffGaps";
import { useAiUi } from "./ui-state";
import { useSim } from "./useSim";
import { alertSpeech, hush, speak } from "./voice";
import { VoiceButton } from "./VoiceButton";

/** The drills have their own simulation, so the live day and its alerts are left alone. */
const stage = new Sim();

/** These dangers are over when everyone is out; for the others what counts is when help arrives. */
const CROWD: readonly DrillKind[] = ["evacuation", "orage", "fuite-chlore"];
const outcome = (kind: DrillKind, marks: Drill["marks"]) =>
  (CROWD.includes(kind) ? marks.fin : marks.arrivee) ?? 0;

const STEPS: { step: DrillStep; label: string }[] = [
  { step: "debut", label: "Le danger commence" },
  { step: "repere", label: "Repéré" },
  { step: "alerte", label: "Alerte donnée" },
  { step: "arrivee", label: "L’aide arrive" },
  { step: "fin", label: "Situation maîtrisée" },
];
function stepLabel(kind: DrillKind, step: DrillStep, label: string): string {
  if (kind === "evacuation" && step === "arrivee") return "Bâtiments vides";
  if (kind === "evacuation" && step === "fin") return "Tous sur la pelouse";
  if (kind === "orage" && step === "fin") return "Bassins vides";
  return label;
}

const PHASES: Series[] = [
  { name: "Repérer", color: "#0a86ab" },
  { name: "Prévenir", color: "#ff6b4a" },
  { name: "Agir", color: "#7c5cc4" },
];
const phases = (kind: DrillKind, marks: Drill["marks"]) => {
  const seen = marks.repere ?? 0;
  const told = marks.alerte ?? 0;
  const parts = [seen, told, outcome(kind, marks)].map(Math.round);
  return [parts[0]!, parts[1]! - parts[0]!, parts[2]! - parts[1]!];
};

const segment =
  "cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold aria-pressed:bg-[var(--a-navy)] aria-pressed:text-white";

export function DrillCentre() {
  const [tab, setTab] = useState<"dangers" | "effectif" | "ecarts">("dangers");

  useEffect(() => {
    // The plan also moves the simulation; this keeps the timer going if it cannot be drawn.
    const timer = setInterval(() => stage.advance(performance.now()), 200);
    return () => {
      clearInterval(timer);
      stage.speed = 1;
      stage.reset();
    };
  }, []);

  return (
    <>
      <div
        role="group"
        aria-label="Type de simulation"
        className="mb-5 flex w-fit max-w-full flex-wrap rounded-xl border border-[var(--a-line)] bg-white p-1"
      >
        <button
          type="button"
          className={segment}
          aria-pressed={tab === "dangers"}
          onClick={() => {
            stage.reset();
            setTab("dangers");
          }}
        >
          Jouer un danger
        </button>
        <button
          type="button"
          className={segment}
          aria-pressed={tab === "effectif"}
          onClick={() => {
            stage.speed = 1;
            stage.startStaffing();
            setTab("effectif");
          }}
        >
          Tester votre effectif
        </button>
        <button
          type="button"
          className={segment}
          aria-pressed={tab === "ecarts"}
          onClick={() => {
            stage.speed = 1;
            stage.reset();
            setTab("ecarts");
          }}
        >
          Écarts du personnel
        </button>
      </div>
      {tab === "dangers" ? (
        <Dangers />
      ) : tab === "effectif" ? (
        <Staffing />
      ) : (
        <StaffGaps stage={stage} />
      )}
    </>
  );
}

function Dangers() {
  const s = useSim(stage);
  const [kind, setKind] = useState<DrillKind>("enfant-eau");
  const [ai, setAi] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const def = DRILLS.find((d) => d.kind === kind)!;
  const { drill, evacuation } = s;
  const incident = drill ? (s.incidents.find((i) => i.id === drill.incidentId) ?? null) : null;
  const done = drill?.marks.fin !== undefined;

  // With the AI, the alert is spoken at the moment it is given.
  const { voice } = useAiUi();
  const alerted = drill?.ai === true && drill.marks.alerte !== undefined;
  const spoken = useRef(false);
  useEffect(() => {
    if (alerted && !spoken.current && voice && incident) speak(alertSpeech(incident));
    spoken.current = alerted;
  }, [alerted, voice, incident]);
  useEffect(() => hush, []);

  const times = useMemo(
    () => ({ with: drillTimes(kind, true), without: drillTimes(kind, false) }),
    [kind],
  );
  const rows = useMemo<Row[]>(
    () => [
      { label: "Avec l’IA", long: "Avec l’IA", values: phases(kind, times.with) },
      { label: "Sans l’IA", long: "Sans l’IA", values: phases(kind, times.without) },
    ],
    [kind, times],
  );
  const saved = outcome(kind, times.without) - outcome(kind, times.with);

  function play(nextKind: DrillKind, nextAi: boolean) {
    // Slow scenarios play faster by default; the timer always shows the real duration.
    const pace = nextAi && !CROWD.includes(nextKind) ? 1 : nextAi ? 3 : 8;
    setKind(nextKind);
    setAi(nextAi);
    setSpeed(pace);
    setPaused(false);
    hush();
    spoken.current = false;
    stage.speed = pace;
    stage.startDrill(nextKind, nextAi);
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 gap-5">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Avec ou sans IA"
              className="flex rounded-xl border border-[var(--a-line)] bg-white p-1"
            >
              <button
                type="button"
                className={segment}
                aria-pressed={ai}
                onClick={() => play(kind, true)}
              >
                Avec l’IA
              </button>
              <button
                type="button"
                className={segment}
                aria-pressed={!ai}
                onClick={() => play(kind, false)}
              >
                Sans l’IA
              </button>
            </div>
            {drill && !done ? (
              <button
                type="button"
                className="a-btn a-btn-secondary"
                onClick={() => {
                  stage.speed = paused ? speed : 0;
                  setPaused(!paused);
                }}
              >
                {paused ? <PlayIcon className="size-4" /> : <PauseIcon className="size-4" />}
                {paused ? "Reprendre" : "Pause"}
              </button>
            ) : (
              <button type="button" className="a-btn a-btn-primary" onClick={() => play(kind, ai)}>
                <PlayIcon className="size-4" />
                {done ? "Rejouer" : "Lancer"}
              </button>
            )}
            <div
              role="group"
              aria-label="Vitesse"
              className="flex rounded-xl border border-[var(--a-line)] bg-white p-1"
            >
              {[1, 3, 8].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={segment}
                  aria-pressed={speed === v}
                  onClick={() => {
                    setSpeed(v);
                    if (!paused) stage.speed = v;
                  }}
                >
                  ×{v}
                </button>
              ))}
            </div>
            <VoiceButton />
            <p
              className="font-display text-accent-800 ml-auto text-3xl font-bold"
              role="timer"
              aria-label="Temps écoulé"
            >
              {seconds(drill?.t ?? 0)}
            </p>
          </div>
          <SiteView side="tout" workerId={null} incident={incident} source={stage} live={false} />
          <ol className="mt-4 grid gap-3 sm:grid-cols-5">
            {STEPS.map(({ step, label }) => {
              const at = drill?.marks[step];
              const reached = at !== undefined;
              return (
                <li
                  key={step}
                  className={`border-t-4 pt-2 transition-colors duration-300 ${reached ? "border-[var(--a-primary)]" : "border-[#d5e2e8]"}`}
                >
                  <span
                    className={`block text-sm font-semibold ${reached ? "text-accent-800" : "text-ink-muted"}`}
                  >
                    {stepLabel(kind, step, label)}
                  </span>
                  <span className="text-ink-muted text-sm">
                    {reached ? seconds(at) : "En attente"}
                  </span>
                </li>
              );
            })}
          </ol>
          {evacuation ? (
            <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2" aria-label="Personnes évacuées">
              {(
                [
                  ["Encore à l’intérieur", evacuation.inside, "text-[#c42a4d]"],
                  ["En chemin", evacuation.walking, "text-[#8a5600]"],
                  ["En sécurité", evacuation.safe, "text-[#14532d]"],
                ] as const
              ).map(([label, n, tone]) => (
                <div key={label} className="flex items-baseline gap-2">
                  <dd className={`font-display text-2xl font-bold ${tone}`}>{n}</dd>
                  <dt className="text-sm">{label}</dt>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <Panel
          title={
            CROWD.includes(kind)
              ? `Avec l’IA, tout le monde est à l’abri ${seconds(saved)} plus tôt`
              : `Avec l’IA, l’aide arrive ${seconds(saved)} plus tôt`
          }
          description={`${SCRIPTED[kind].title}, en secondes`}
        >
          <RowChart
            data={rows}
            series={PHASES}
            unit=" s"
            rowHeight={40}
            labelWidth={84}
            title={`Temps de réaction avec et sans IA : ${SCRIPTED[kind].title}`}
          />
          <p className="text-ink-muted mt-4 text-sm">
            Sans l’IA, l’exemple suppose ceci : {def.human}. Ce sont des hypothèses, à remplacer par
            vos propres mesures.
          </p>
        </Panel>
      </div>

      <div className="grid gap-5">
        {incident ? (
          <div className="a-panel p-1.5">
            <Analysis incident={incident} source={stage} />
          </div>
        ) : null}
        <Panel title="Choisir un danger" flush>
          <ul className="divide-y divide-[var(--a-line-soft)]">
            {DRILLS.map((d) => (
              <li key={d.kind}>
                <button
                  type="button"
                  aria-pressed={d.kind === kind}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3 text-left font-semibold hover:bg-[#f6fafc] aria-pressed:bg-[#ebf7fb]"
                  onClick={() => play(d.kind, ai)}
                >
                  {SCRIPTED[d.kind].cue}
                  <SeverityBadge severity={SCRIPTED[d.kind].severity} />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

const USUAL = 212;

function Staffing() {
  const s = useSim(stage);
  const [visitors, setVisitors] = useState(USUAL);
  const guards = stage.workers.filter((w) => w.def.job === "maitre-nageur" && !w.extra);
  const extras = s.workers.filter((w) => w.extra);
  const weak = s.coverage.filter((c) => c.state === "manque" || c.state === "vide").length;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 gap-5">
        <SiteView side="parc" workerId={null} incident={null} source={stage} live={false} />
        <Panel
          title={
            weak === 0
              ? "Chaque bassin est bien surveillé"
              : `${weak} bassin${weak > 1 ? "s" : ""} sur 4 manque${weak > 1 ? "nt" : ""} de surveillance`
          }
          description="Les bassins en rouge sur le plan sont ceux qui manquent de monde."
        >
          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {s.coverage.map((c) => (
              <PoolRow key={c.zoneId} c={c} />
            ))}
          </ul>
        </Panel>
      </div>
      <div className="grid gap-5">
        <Panel title="Votre scénario">
          <label
            htmlFor="visitors"
            className="flex items-baseline justify-between gap-3 font-semibold"
          >
            Visiteurs au parc
            <span className="font-display text-accent-800 text-2xl font-bold">{visitors}</span>
          </label>
          <input
            id="visitors"
            type="range"
            min={100}
            max={300}
            step={2}
            value={visitors}
            className="mt-2 w-full cursor-pointer accent-[var(--a-primary)]"
            onChange={(event) => {
              const next = Number(event.target.value);
              setVisitors(next);
              stage.setVisitors(next);
            }}
          />
          <p
            className={`mt-1 text-sm ${visitors > PARK_CAPACITY ? "font-semibold text-[#8a1d3a]" : "text-ink-muted"}`}
          >
            {visitors > PARK_CAPACITY
              ? `${visitors - PARK_CAPACITY} personnes de plus que la capacité du parc (${PARK_CAPACITY}).`
              : `Capacité du parc : ${PARK_CAPACITY} personnes.`}
          </p>
          <fieldset className="mt-5">
            <legend className="font-semibold">Maîtres-nageurs présents</legend>
            <ul className="mt-1.5">
              {guards.map(({ def }) => {
                const present = s.workers.find((w) => w.id === def.id)?.status !== "absent";
                return (
                  <li key={def.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg py-1.5">
                      <input
                        type="checkbox"
                        checked={present}
                        className="size-4.5 accent-[var(--a-primary)]"
                        onChange={(event) => stage.setPresent(def.id, event.target.checked)}
                      />
                      <span>
                        {def.name}
                        {def.id === "karima" ? (
                          <span className="text-ink-muted"> (relève)</span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <fieldset className="mt-5">
            <legend className="font-semibold">Renforts ajoutés</legend>
            {extras.length > 0 ? (
              <ul className="mt-1.5 grid gap-2">
                {extras.map((w) => (
                  <li key={w.id} className="flex items-center gap-2">
                    <span className="w-18 shrink-0">{w.name}</span>
                    <select
                      className="a-input min-w-0 flex-1"
                      aria-label={`Bassin surveillé par ${w.name}`}
                      value={w.post}
                      onChange={(event) => stage.cover(w.id, event.target.value as PoolId)}
                    >
                      {POOL_IDS.map((id) => (
                        <option key={id} value={id}>
                          {ZONES[id].name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="text-ink-muted cursor-pointer rounded-lg p-2 hover:bg-[#e6f0f4]"
                      onClick={() => stage.removeGuard(w.id)}
                    >
                      <CloseIcon className="size-4" />
                      <span className="sr-only">Retirer {w.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <button
              type="button"
              className="a-btn a-btn-primary a-btn-sm mt-2.5"
              disabled={extras.length >= MAX_EXTRA}
              onClick={() => stage.addGuard()}
            >
              <PlusIcon className="size-4" />
              Ajouter un maître-nageur
            </button>
            <p className="text-ink-muted mt-1.5 text-sm">
              {extras.length >= MAX_EXTRA
                ? `Maximum atteint : ${MAX_EXTRA} renforts.`
                : "Placé au bassin qui en a le plus besoin. Vous pouvez ensuite changer de bassin."}
            </p>
          </fieldset>
          <button
            type="button"
            className="a-btn a-btn-secondary a-btn-sm mt-4"
            onClick={() => {
              setVisitors(USUAL);
              stage.startStaffing();
            }}
          >
            Revenir à l’équipe du jour
          </button>
        </Panel>
        <Panel title="L’IA vous propose" flush>
          <Suggestions
            source={stage}
            items={s.suggestions}
            empty={
              weak > 0
                ? "Aucun maître-nageur n’est disponible. Ajoutez un renfort ou limitez les entrées."
                : "Rien à changer avec cette équipe."
            }
          />
        </Panel>
      </div>
    </div>
  );
}
