"use client";

import { useState } from "react";
import {
  CLEANING,
  COMPLAINTS,
  MACHINES,
  PRICE_ADVICE,
  REVENUE,
  SATISFACTION,
  SPENDING_ALERTS,
  VIBRATION,
} from "@/lib/ai/advice";
import { PARK_URL } from "@/content/site";
import { formatDA } from "@/lib/format";
import { BarChart, LineChart, RowChart, type Series } from "../charts/Charts";
import { useToast } from "../Toast";
import { EmptyState, Panel, StatusBadge } from "../ui";

const PRICES: Series[] = [
  { name: "Prix actuels", color: "#0a86ab" },
  { name: "Avec les conseils", color: "#ff6b4a" },
];
const PUMP: Series[] = [
  { name: "Mesuré", color: "#ff6b4a" },
  { name: "Niveau normal", color: "#0a86ab" },
];
const HAPPY: Series[] = [{ name: "Clients satisfaits", color: "#0a86ab" }];

export function RevenueAdvice() {
  const toast = useToast();
  const [done, setDone] = useState<string[]>([]);
  const left = PRICE_ADVICE.filter((p) => !done.includes(p.id));
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="grid min-w-0 gap-5">
        <Panel
          title="Revenu de l’hôtel par nuit"
          description="Sept prochains jours, en milliers de dinars"
        >
          <BarChart
            data={REVENUE}
            series={PRICES}
            max={1000}
            unit=" k DA"
            title="Revenu prévu par nuit, avec les prix actuels et avec les conseils"
          />
        </Panel>
        <Panel title="Dépenses inhabituelles" flush>
          <ul className="divide-y divide-[var(--a-line-soft)]">
            {SPENDING_ALERTS.map((s) => (
              <li key={s.id} className="px-5 py-4">
                <p className="text-accent-800 font-semibold">{s.title}</p>
                <p className="text-ink-muted text-sm">{s.why}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Prix conseillés" description="Rien ne change sans votre accord." flush>
        {left.length === 0 ? (
          <EmptyState title="Tous les conseils sont traités" />
        ) : (
          <ul className="divide-y divide-[var(--a-line-soft)]">
            {left.map((p) => (
              <li key={p.id} className="px-5 py-4">
                <p className="text-accent-800 font-semibold">{p.what}</p>
                <p className="text-ink-muted text-sm">{p.when}</p>
                <p className="mt-2">
                  <span className="text-ink-muted line-through">{formatDA(p.from)}</span>{" "}
                  <span className="font-display text-accent-800 text-lg font-bold">
                    {formatDA(p.to)}
                  </span>
                </p>
                <p className="mt-1 text-sm">{p.why}</p>
                <p className="mt-1 text-sm font-semibold text-[#14532d]">
                  Environ {formatDA(p.gain)} de plus
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="a-btn a-btn-primary a-btn-sm"
                    onClick={() => {
                      setDone((d) => [...d, p.id]);
                      toast.success(
                        "Conseil accepté. En démonstration, vos vrais prix ne changent pas.",
                      );
                    }}
                  >
                    Accepter
                  </button>
                  <button
                    type="button"
                    className="a-btn a-btn-quiet a-btn-sm"
                    onClick={() => setDone((d) => [...d, p.id])}
                  >
                    Ignorer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function CleaningAdvice() {
  const toast = useToast();
  const [sent, setSent] = useState(false);
  return (
    <Panel
      title="Ordre de ménage"
      description="Classé par heure d’arrivée, puis par distance entre les chambres. Tout est prêt 20 minutes avant chaque arrivée."
      actions={
        <button
          type="button"
          className="a-btn a-btn-primary a-btn-sm"
          disabled={sent}
          onClick={() => {
            setSent(true);
            toast.success("Ordre validé. En démonstration, aucun message n’est envoyé.");
          }}
        >
          {sent ? "Ordre validé" : "Valider cet ordre"}
        </button>
      }
      flush
    >
      <div className="overflow-x-auto">
        <table className="a-table">
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Chambre</th>
              <th scope="col">Arrivée</th>
              <th scope="col">Durée</th>
              <th scope="col">Confiée à</th>
              <th scope="col">Pourquoi</th>
            </tr>
          </thead>
          <tbody>
            {CLEANING.map((c, i) => (
              <tr key={c.room}>
                <td className="font-display text-accent-800 text-lg font-bold">{i + 1}</td>
                <td>
                  <span className="text-accent-800 block font-semibold">{c.room}</span>
                  <span className="text-ink-muted text-sm">{c.type}</span>
                </td>
                <td className="whitespace-nowrap">{c.arrival ?? "Aucune"}</td>
                <td className="whitespace-nowrap">{c.minutes} min</td>
                <td className="whitespace-nowrap">{c.who}</td>
                <td className="text-ink-muted">{c.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function MaintenanceAdvice() {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel title="Pompe de filtration 2" description="Vibrations sur huit jours, en mm/s">
        <LineChart
          data={VIBRATION}
          series={PUMP}
          max={6}
          unit=" mm/s"
          title="Vibrations de la pompe 2 et niveau normal"
          height={230}
        />
        <p className="mt-4 rounded-xl bg-[#fde3e6] px-4 py-3 font-medium text-[#8a1d3a]">
          À ce rythme, elle tombe en panne dans environ 6 jours, un week-end de forte affluence.
          Remplacez le roulement avant vendredi.
        </p>
      </Panel>
      <Panel
        title="État des machines"
        actions={
          <a
            href={PARK_URL}
            target="_blank"
            rel="noopener"
            className="text-primary-700 text-sm font-semibold hover:underline"
          >
            Créer un ticket dans l’application du parc
          </a>
        }
        flush
      >
        <ul className="divide-y divide-[var(--a-line-soft)]">
          {MACHINES.map((m) => (
            <li key={m.id} className="px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-accent-800 font-semibold">
                  {m.name} <span className="text-ink-muted font-normal">({m.place})</span>
                </p>
                <StatusBadge tone={m.tone}>{m.due}</StatusBadge>
              </div>
              <p className="text-ink-muted text-sm">
                {m.sign}. {m.advice}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export function GuestAdvice() {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel
        title="Clients satisfaits par sujet"
        description="D’après 128 messages et avis des 30 derniers jours"
      >
        <RowChart
          data={SATISFACTION}
          series={HAPPY}
          max={100}
          unit=" %"
          rowHeight={38}
          labelWidth={96}
          title="Part de clients satisfaits par sujet"
        />
      </Panel>
      <Panel title="Ce qui revient dans les plaintes" flush>
        <ul className="divide-y divide-[var(--a-line-soft)]">
          {COMPLAINTS.map((c) => (
            <li key={c.theme} className="px-5 py-4">
              <p className="text-accent-800 font-semibold">
                {c.theme} <span className="text-ink-muted font-normal">({c.count} messages)</span>
              </p>
              <p className="text-ink-muted text-sm">{c.summary}</p>
              <p className="mt-1.5 text-sm font-medium">{c.advice}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
