"use client";

import { useState } from "react";
import { PARK_URL } from "@/content/site";
import { sim, type Coverage } from "@/lib/ai/engine";
import { severityRank } from "@/lib/ai/incidents";
import { ZONES } from "@/lib/ai/site-plan";
import { ExternalIcon, UserIcon } from "../icons";
import { PageHeader, Panel, StatusBadge } from "../ui";
import { IncidentDetail } from "./IncidentDetail";
import { DemoDay, SeverityBadge, Suggestions, workerStatusLabel, workerStatusTone } from "./parts";
import type { ViewSide } from "./scene";
import { SiteView } from "./SiteView";
import { setAiUi, togglePresenter, useAiUi } from "./ui-state";
import { useSim } from "./useSim";

const SIDES: { value: ViewSide; label: string }[] = [
  { value: "tout", label: "Tout" },
  { value: "hotel", label: "Hôtel" },
  { value: "parc", label: "Parc" },
];

export function LiveCentre() {
  const s = useSim();
  const { incidentId, workerId, dismissed, presenter } = useAiUi();
  const [side, setSide] = useState<ViewSide>("tout");

  const inSide = (zoneId: keyof typeof ZONES | null) =>
    side === "tout" || (zoneId !== null && ZONES[zoneId].side === side);
  const open = s.incidents
    .filter((i) => i.status !== "close")
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || b.at - a.at);
  const chosen = open.find((i) => i.id === incidentId);
  // Without a choice, the view follows the most serious alert the owner has not put aside.
  const current =
    chosen ?? open.find((i) => i.kind !== "absence" && !dismissed.includes(i.id)) ?? null;
  const worker = s.workers.find((w) => w.id === workerId) ?? null;
  const others = open.filter((i) => i !== current && inSide(i.zoneId));
  const suggestions = s.suggestions.filter(
    (x) => x.run.kind !== "respond" || x.run.incidentId !== current?.id,
  );
  const team = s.workers.filter((w) => inSide(w.zoneId ?? w.post));

  return (
    <>
      <PageHeader
        title="En direct"
        description={<DemoDay />}
        actions={
          <>
            <div
              role="group"
              aria-label="Partie du site"
              className="flex rounded-xl border border-[var(--a-line)] bg-white p-1"
            >
              {SIDES.map((x) => (
                <button
                  key={x.value}
                  type="button"
                  aria-pressed={side === x.value}
                  className="cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold aria-pressed:bg-[var(--a-navy)] aria-pressed:text-white"
                  onClick={() => {
                    setSide(x.value);
                    setAiUi({ workerId: null });
                  }}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="a-btn a-btn-secondary"
              aria-pressed={presenter}
              onClick={togglePresenter}
            >
              Présenter
            </button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-5">
          <div>
            <SiteView side={side} workerId={workerId} incident={current} />
            {worker ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <p>
                  <span className="font-semibold">{worker.name}</span>, {worker.title.toLowerCase()}
                </p>
                <p className="flex items-center gap-2">
                  <span className="size-3 rounded-sm bg-[#0a86ab]" aria-hidden="true" />
                  Autorisé : {worker.allowed.map((z) => ZONES[z].name.toLowerCase()).join(", ")}
                </p>
                <p className="flex items-center gap-2">
                  <span className="size-3 rounded-sm bg-[#ff5a36]" aria-hidden="true" />
                  Ailleurs, vous êtes prévenu
                </p>
                <button
                  type="button"
                  className="a-btn a-btn-quiet a-btn-sm"
                  onClick={() => setAiUi({ workerId: null })}
                >
                  Effacer
                </button>
              </div>
            ) : (
              <p className="text-ink-muted mt-3 text-sm">
                Cliquez sur un employé pour voir où il a le droit d’aller. Faites glisser le plan
                pour le tourner.
              </p>
            )}
          </div>

          <Panel
            title="Surveillance des bassins"
            description="Un maître-nageur pour 25 à 40 baigneurs, selon le bassin."
            actions={
              <a
                href={PARK_URL}
                target="_blank"
                rel="noopener"
                className="text-primary-700 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
              >
                Ouvrir l’application du parc
                <ExternalIcon className="size-4" />
              </a>
            }
          >
            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {s.coverage.map((c) => (
                <PoolRow key={c.zoneId} c={c} />
              ))}
            </ul>
          </Panel>

          <Panel
            title={`Équipe sur le terrain (${team.filter((w) => w.status !== "absent").length})`}
            flush
          >
            <ul className="grid sm:grid-cols-2">
              {team.map((w) => (
                <li key={w.id} className="border-b border-[var(--a-line-soft)]">
                  <button
                    type="button"
                    aria-pressed={w.id === workerId}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-2.5 text-left hover:bg-[#f6fafc] aria-pressed:bg-[#ebf7fb]"
                    onClick={() => setAiUi({ workerId: w.id === workerId ? null : w.id })}
                  >
                    <span className="min-w-0">
                      <span className="text-accent-800 block truncate font-semibold">{w.name}</span>
                      <span className="text-ink-muted block truncate text-sm">
                        {w.status === "absent"
                          ? w.title
                          : w.zoneId
                            ? ZONES[w.zoneId].name
                            : "Promenade"}
                      </span>
                    </span>
                    <StatusBadge tone={workerStatusTone[w.status]}>
                      {workerStatusLabel[w.status]}
                    </StatusBadge>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          <p className="text-ink-muted text-sm">
            Aucune caméra dans les chambres, les vestiaires ni les cabines du spa. Les employés sont
            reconnus à leur tenue et à leur badge, pas à leur visage.
          </p>
        </div>

        <div className="grid gap-5">
          {current ? (
            <section
              className={`a-panel ${current.severity === "critique" ? "!border-[#e0486b]" : ""}`}
              aria-live="polite"
            >
              <IncidentDetail incident={current} />
            </section>
          ) : null}
          <Panel title="L’IA vous propose" flush>
            <Suggestions
              items={suggestions}
              empty="Rien à décider pour le moment. Les propositions apparaissent ici."
            />
          </Panel>
          {others.length > 0 ? (
            <Panel title="Autres alertes ouvertes" flush>
              <ul className="divide-y divide-[var(--a-line-soft)]">
                {others.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3 text-left hover:bg-[#f6fafc]"
                      onClick={() => setAiUi({ incidentId: i.id })}
                    >
                      <span className="min-w-0">
                        <span className="text-accent-800 block truncate font-semibold">
                          {i.title}
                        </span>
                        <span className="text-ink-muted block truncate text-sm">
                          {i.subjectId ? sim.worker(i.subjectId)?.def.name : ZONES[i.zoneId].name}
                        </span>
                      </span>
                      <SeverityBadge severity={i.severity} />
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}

function PoolRow({ c }: { c: Coverage }) {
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
