"use client";

import { CLUES } from "@/lib/ai/detection";
import { formatClock, sim } from "@/lib/ai/engine";
import { statusLabel, type Incident } from "@/lib/ai/incidents";
import { ZONES } from "@/lib/ai/site-plan";
import { Analysis } from "./Analysis";
import { SeverityBadge } from "./parts";
import { useSim } from "./useSim";

/** One alert: what was seen, what to do, who can go, and what has happened since. */
export function IncidentDetail({ incident }: { incident: Incident }) {
  const { workers, evacuation } = useSim();
  const responder = workers.find((w) => w.id === incident.responderId);
  const people = incident.status === "ouverte" ? sim.candidates(incident).slice(0, 3) : [];
  const closed = incident.status === "close";
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={incident.severity} />
        <span className="text-ink-muted text-sm">
          {ZONES[incident.zoneId].name}, {formatClock(incident.at)}
        </span>
      </div>
      <h3 className="font-display text-accent-800 mt-2 text-lg leading-snug font-semibold">
        {incident.title}
      </h3>
      <p className="mt-1 text-sm">{incident.detail}</p>
      {incident.confidence === null ? null : closed || !(incident.kind in CLUES) ? (
        <p className="text-ink-muted mt-1 text-sm">
          Certitude de l’analyse : {incident.confidence} %
        </p>
      ) : (
        <div className="mt-3">
          <Analysis incident={incident} />
        </div>
      )}
      {closed ? null : (
        <p className="mt-3 rounded-xl bg-[#ebf7fb] px-3.5 py-2.5 text-sm font-medium text-[#0a4a62]">
          {incident.advice}
        </p>
      )}

      {incident.kind === "evacuation" && evacuation && !closed ? (
        <p className="mt-3 text-sm">
          <span className="font-semibold">{evacuation.inside}</span> encore à l’intérieur,{" "}
          <span className="font-semibold">{evacuation.walking}</span> en chemin,{" "}
          <span className="font-semibold">{evacuation.safe}</span> en sécurité
        </p>
      ) : null}

      {people.length > 0 ? (
        <ul className="mt-3 grid gap-1.5" aria-label="Personnes qualifiées les plus proches">
          {people.map(({ worker, metres }, i) => (
            <li key={worker.def.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">{worker.def.name}</span>
                <span className="text-ink-muted">
                  {worker.def.title}, à {metres} m
                </span>
              </span>
              <button
                type="button"
                className={`a-btn a-btn-sm ${i === 0 ? "a-btn-primary" : "a-btn-secondary"}`}
                onClick={() => sim.respond(incident.id, worker.def.id)}
              >
                Envoyer
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {responder && !closed ? (
        <p className="mt-3 text-sm">
          <span className="font-semibold">{responder.name}</span> :{" "}
          {statusLabel[incident.status].toLowerCase()}
        </p>
      ) : null}

      {closed ? null : (
        <div className="mt-4 flex flex-wrap gap-2">
          {incident.kind === "hors-zone" && incident.subjectId && incident.status === "ouverte" ? (
            <>
              <button
                type="button"
                className="a-btn a-btn-primary a-btn-sm"
                onClick={() => sim.recall(incident.subjectId!)}
              >
                Rappeler à son poste
              </button>
              <button
                type="button"
                className="a-btn a-btn-secondary a-btn-sm"
                onClick={() => sim.allowZone(incident.id)}
              >
                Autoriser aujourd’hui
              </button>
            </>
          ) : null}
          {incident.kind !== "hors-zone" && incident.kind !== "couverture" ? (
            <button
              type="button"
              className={`a-btn a-btn-sm ${incident.status === "sur-place" ? "a-btn-primary" : "a-btn-secondary"}`}
              onClick={() => sim.close(incident.id)}
            >
              Clôturer
            </button>
          ) : null}
          {incident.confidence !== null && incident.kind !== "hors-zone" ? (
            <button
              type="button"
              className="a-btn a-btn-quiet a-btn-sm"
              onClick={() => sim.close(incident.id, true)}
            >
              Fausse alerte
            </button>
          ) : null}
        </div>
      )}

      <ol className="mt-4 grid gap-1.5 border-t border-[var(--a-line-soft)] pt-3 text-sm">
        {incident.log.map((entry, i) => (
          <li key={i} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-2">
            <span className="text-ink-muted">{formatClock(entry.at)}</span>
            <span>{entry.text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
