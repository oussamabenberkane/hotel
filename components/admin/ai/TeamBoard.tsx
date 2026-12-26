"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EMPLOYEES, h, type SegmentKind } from "@/lib/ai/cast";
import { formatClock } from "@/lib/ai/engine";
import { ZONES } from "@/lib/ai/site-plan";
import { RowChart, type Series } from "../charts/Charts";
import { Panel, StatusBadge } from "../ui";
import { workerStatusLabel, workerStatusTone } from "./parts";
import { setAiUi } from "./ui-state";
import { useSim } from "./useSim";

const DAY = { from: h(8), to: h(22) };
const HOURS = [8, 10, 12, 14, 16, 18, 20, 22];
const at = (m: number) =>
  `${(Math.min(Math.max(m, DAY.from), DAY.to) - DAY.from) / ((DAY.to - DAY.from) / 100)}%`;
const span = (a: number, b: number) =>
  `${Math.max(0, Math.min(b, DAY.to) - Math.max(a, DAY.from)) / ((DAY.to - DAY.from) / 100)}%`;

const KIND: Record<SegmentKind, { label: string; className: string }> = {
  poste: { label: "Au travail", className: "bg-[#0a86ab]" },
  pause: { label: "Pause", className: "bg-[#b9a6e3]" },
  mission: { label: "Intervention", className: "bg-[#e0910a]" },
  retard: { label: "Retard ou absence", className: "ai-late" },
  "hors-zone": { label: "Hors de sa zone", className: "bg-[#e0486b]" },
};

const SCORE: Series[] = [
  { name: "Ponctualité (40)", color: "#0a86ab" },
  { name: "Respect des zones (30)", color: "#ff6b4a" },
  { name: "Tâches faites (30)", color: "#7c5cc4" },
];

export function TeamBoard() {
  const { workers, clock } = useSim();
  const [openId, setOpenId] = useState<string | null>(null);
  const here = workers.filter((w) => w.status !== "absent").length;
  const key = workers.map((w) => w.zoneScore).join();

  // Only redrawn when a score changes, not at every tick of the clock.
  const scores = useMemo(() => {
    const zones = key.split(",").map(Number);
    return EMPLOYEES.map((e, i) => ({
      label: e.name,
      long: e.name,
      values: [e.score.punctuality, zones[i] ?? 0, e.score.tasks],
    })).sort((a, b) => b.values.reduce((x, y) => x + y, 0) - a.values.reduce((x, y) => x + y, 0));
  }, [key]);

  return (
    <div className="mb-5 grid gap-5">
      <Panel
        title="La journée de chacun"
        description={`${here} employés présents sur ${workers.length}. Cliquez sur un nom pour le détail.`}
        flush
      >
        <ul className="text-ink-muted flex flex-wrap gap-x-5 gap-y-1 px-5 pt-4 text-sm">
          {Object.values(KIND).map((k) => (
            <li key={k.label} className="inline-flex items-center gap-2">
              <span className={`size-3 rounded-sm ${k.className}`} aria-hidden="true" />
              {k.label}
            </li>
          ))}
        </ul>
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[52rem]">
            <div
              className="grid grid-cols-[13rem_minmax(0,1fr)_9rem] gap-4 px-5 pt-3 pb-1"
              aria-hidden="true"
            >
              <span />
              <span className="text-ink-muted relative h-5 text-xs">
                {HOURS.map((x) => (
                  <span key={x} className="absolute -translate-x-1/2" style={{ left: at(h(x)) }}>
                    {x} h
                  </span>
                ))}
              </span>
              <span />
            </div>
            <ul>
              {workers.map((w) => {
                const def = EMPLOYEES.find((e) => e.id === w.id)!;
                const open = openId === w.id;
                return (
                  <li key={w.id} className="border-t border-[var(--a-line-soft)]">
                    <button
                      type="button"
                      aria-expanded={open}
                      className="grid w-full cursor-pointer grid-cols-[13rem_minmax(0,1fr)_9rem] items-center gap-4 px-5 py-2.5 text-left hover:bg-[#f6fafc]"
                      onClick={() => setOpenId(open ? null : w.id)}
                    >
                      <span className="min-w-0">
                        <span className="text-accent-800 block truncate font-semibold">
                          {w.name}
                        </span>
                        <span className="text-ink-muted block truncate text-sm">{w.title}</span>
                      </span>
                      <span className="relative block h-5" aria-hidden="true">
                        <span
                          className="absolute inset-y-0 rounded-md bg-[#e6eef2]"
                          style={{
                            left: at(def.shift.from),
                            width: span(def.shift.from, def.shift.to),
                          }}
                        />
                        {w.segments.map((s, i) => (
                          <span
                            key={i}
                            className={`absolute inset-y-0 rounded-[4px] ${KIND[s.kind].className}`}
                            style={{
                              left: at(s.from),
                              width: `calc(${span(s.from, s.to)} - 1px)`,
                              minWidth: 3,
                            }}
                          />
                        ))}
                        <span
                          className="absolute -inset-y-1.5 w-px bg-[var(--a-navy)]"
                          style={{ left: at(clock) }}
                        />
                      </span>
                      <span className="justify-self-end">
                        <StatusBadge tone={workerStatusTone[w.status]}>
                          {workerStatusLabel[w.status]}
                        </StatusBadge>
                      </span>
                    </button>
                    {open ? (
                      <div className="grid gap-x-8 gap-y-3 bg-[#f6fafc] px-5 py-4 text-sm sm:grid-cols-3">
                        <div>
                          <p className="font-semibold">Service prévu</p>
                          <p className="text-ink-muted">
                            {formatClock(def.shift.from)} à {formatClock(def.shift.to)}
                          </p>
                          <p className="mt-2 font-semibold">Travail du jour</p>
                          <p className="text-ink-muted">{def.output}</p>
                        </div>
                        <div>
                          <p className="font-semibold">Zones autorisées</p>
                          <p className="text-ink-muted">
                            {w.allowed.map((z) => ZONES[z].name).join(", ")}
                          </p>
                        </div>
                        <div>
                          <p className="font-semibold">Score : {w.score} sur 100</p>
                          <p className="text-ink-muted">
                            Ponctualité {def.score.punctuality} sur 40, zones {w.zoneScore} sur 30,
                            tâches {def.score.tasks} sur 30
                          </p>
                          {w.status === "absent" ? null : (
                            <Link
                              href="/admin/ia"
                              className="text-primary-700 mt-2 inline-block font-semibold hover:underline"
                              onClick={() => setAiUi({ workerId: w.id, incidentId: null })}
                            >
                              Voir sur le plan
                            </Link>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Panel>
      <Panel
        title="Score du jour"
        description="Un repère pour ouvrir la discussion. La décision reste la vôtre : le score ne déclenche aucune sanction."
      >
        <RowChart
          data={scores}
          series={SCORE}
          max={100}
          labelWidth={150}
          title="Score du jour par employé, sur 100"
        />
      </Panel>
    </div>
  );
}
