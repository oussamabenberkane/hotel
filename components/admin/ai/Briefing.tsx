"use client";

import Link from "next/link";
import { PRICE_ADVICE, TOTAL_GAIN } from "@/lib/ai/advice";
import { formatDA } from "@/lib/format";
import { Panel } from "../ui";
import { DemoDay, Suggestions } from "./parts";
import { useSim } from "./useSim";

const NOTES = [
  {
    text: "Samedi 24, 262 visiteurs sont attendus pour 250 places.",
    href: "/admin/ia/previsions",
    link: "Prévisions",
  },
  {
    text: "La pompe 2 de la piscine à courant risque la panne sous 6 jours.",
    href: "/admin/ia/conseils?sujet=maintenance",
    link: "Maintenance",
  },
  {
    text: `${PRICE_ADVICE.length} changements de prix rapporteraient environ ${formatDA(TOTAL_GAIN)} cette semaine.`,
    href: "/admin/ia/conseils",
    link: "Prix",
  },
];

/** The owner's morning summary, on top of the dashboard. */
export function Briefing() {
  const { suggestions, workers } = useSim();
  const absent = workers.filter((w) => w.status === "absent");
  return (
    <Panel className="mb-5" title="Briefing de l’IA" actions={<DemoDay />} flush>
      <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-[var(--a-line-soft)]">
        <div className="px-5 py-4">
          <h3 className="text-accent-800 text-sm font-semibold">À savoir</h3>
          <ul className="mt-2 grid gap-2.5">
            {absent.map((w) => (
              <li key={w.id} className="flex items-baseline justify-between gap-4">
                <span>{w.name} devait commencer à 14 h et n’est pas arrivé.</span>
                <Link
                  href="/admin/equipe"
                  className="text-primary-700 shrink-0 text-sm font-semibold hover:underline"
                >
                  Équipe
                </Link>
              </li>
            ))}
            {NOTES.map((n) => (
              <li key={n.href} className="flex items-baseline justify-between gap-4">
                <span>{n.text}</span>
                <Link
                  href={n.href}
                  className="text-primary-700 shrink-0 text-sm font-semibold hover:underline"
                >
                  {n.link}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="max-lg:border-t max-lg:border-[var(--a-line-soft)]">
          <h3 className="text-accent-800 px-5 pt-4 text-sm font-semibold">À décider maintenant</h3>
          <Suggestions items={suggestions.slice(0, 2)} empty="Rien d’urgent pour le moment." />
        </div>
      </div>
    </Panel>
  );
}
