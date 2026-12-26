"use client";

import Link from "next/link";
import { useState } from "react";
import { formatClock } from "@/lib/ai/engine";
import { PAST, severityLabel, statusLabel, WEEK, type Severity } from "@/lib/ai/incidents";
import { ZONES } from "@/lib/ai/site-plan";
import { BarChart, type Series } from "../charts/Charts";
import { Panel, StatusBadge } from "../ui";
import { IncidentDetail } from "./IncidentDetail";
import { SeverityBadge } from "./parts";
import { setAiUi } from "./ui-state";
import { useSim } from "./useSim";

const SERIES: Series[] = [
  { name: "Critique", color: "#c42a4d" },
  { name: "Urgent", color: "#d98e04" },
  { name: "À surveiller", color: "#3b78d8" },
];
const FILTERS = ["toutes", "critique", "urgent", "surveiller"] as const;

export function AlertsBoard() {
  const { incidents } = useSim();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("toutes");
  const [chosen, setChosen] = useState<string | null>(null);
  const match = (s: Severity) => filter === "toutes" || s === filter;
  const list = incidents.filter((i) => match(i.severity));
  const past = PAST.filter((p) => match(p.severity));
  const current = incidents.find((i) => i.id === chosen) ?? list[0] ?? null;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid min-w-0 gap-5">
        <Panel title="Alertes des sept derniers jours">
          <BarChart
            data={WEEK}
            series={SERIES}
            stacked
            title="Alertes par jour et par gravité"
            height={210}
          />
        </Panel>
        <Panel
          title="Historique"
          flush
          actions={
            <div role="group" aria-label="Gravité" className="flex flex-wrap gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={f === filter}
                  className="cursor-pointer rounded-lg px-3 py-1 text-sm font-semibold hover:bg-[#e6f0f4] aria-pressed:bg-[var(--a-navy)] aria-pressed:text-white"
                  onClick={() => setFilter(f)}
                >
                  {f === "toutes" ? "Toutes" : severityLabel[f]}
                </button>
              ))}
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Quand</th>
                  <th scope="col">Alerte</th>
                  <th scope="col">Gravité</th>
                  <th scope="col">Suite donnée</th>
                </tr>
              </thead>
              <tbody>
                {list.map((i) => (
                  <tr key={i.id} className={i === current ? "bg-[#ebf7fb]" : ""}>
                    <td className="whitespace-nowrap">Aujourd’hui, {formatClock(i.at)}</td>
                    <td>
                      <button
                        type="button"
                        className="text-accent-800 cursor-pointer text-left font-semibold hover:underline"
                        onClick={() => setChosen(i.id)}
                      >
                        {i.title}
                      </button>
                      <span className="text-ink-muted block text-sm">{ZONES[i.zoneId].name}</span>
                    </td>
                    <td>
                      <SeverityBadge severity={i.severity} />
                    </td>
                    <td>
                      <StatusBadge
                        tone={
                          i.status === "close" ? "slate" : i.status === "ouverte" ? "rose" : "amber"
                        }
                      >
                        {i.falseAlarm ? "Fausse alerte" : statusLabel[i.status]}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
                {past.map((p) => (
                  <tr key={p.day + p.time}>
                    <td className="whitespace-nowrap">
                      {p.day}, {p.time}
                    </td>
                    <td>
                      <span className="text-accent-800 block font-semibold">{p.title}</span>
                      <span className="text-ink-muted block text-sm">{p.zone}</span>
                    </td>
                    <td>
                      <SeverityBadge severity={p.severity} />
                    </td>
                    <td className="text-ink-muted text-sm">{p.outcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {current ? (
        <Panel
          title="Détail"
          flush
          actions={
            current.status === "close" ? null : (
              <Link
                href="/admin/ia"
                className="text-primary-700 text-sm font-semibold hover:underline"
                onClick={() => setAiUi({ incidentId: current.id })}
              >
                Voir en direct
              </Link>
            )
          }
        >
          <IncidentDetail incident={current} />
        </Panel>
      ) : null}
    </div>
  );
}
