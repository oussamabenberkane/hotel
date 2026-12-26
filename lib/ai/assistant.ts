import { CLEANING, COMPLAINTS, FORECAST, MACHINES, PRICE_ADVICE, SPENDING_ALERTS } from "./advice";
import { formatDA } from "@/lib/format";
import { firstName, formatClock, type Snapshot, type WorkerView } from "./engine";
import { PAST, statusLabel } from "./incidents";
import { ZONES, ZONE_LIST } from "./site-plan";

/**
 * The demo assistant: keywords in, prepared sentences out, filled with the live simulation. It
 * understands the subjects below and says so when it does not; there is no language model.
 */
export type Reply = {
  text: string;
  rows?: { label: string; value: string }[];
  link?: { href: string; label: string };
};

export const QUESTIONS = [
  "Qui est sorti de sa zone aujourd’hui ?",
  "Où est Walid ?",
  "Les bassins sont-ils bien surveillés ?",
  "Qui est absent ou en retard ?",
  "Que dois-je régler en premier ?",
  "Combien de visiteurs samedi ?",
  "Quelles chambres nettoyer d’abord ?",
  "Pourquoi changer le prix des billets ?",
] as const;

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[’']/g, " ");

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

function whereIs(w: WorkerView): string {
  if (w.status === "absent") return "pas encore arrivé";
  if (w.zoneId === null) return "sur la promenade";
  return ZONES[w.zoneId].name;
}

export function answer(question: string, s: Snapshot): Reply {
  const q = plain(question);
  const open = s.incidents.filter((i) => i.status !== "close");

  const person = s.workers.find((w) => new RegExp(`\\b${plain(firstName(w.name))}\\b`).test(q));
  if (person) {
    const place =
      person.status === "absent"
        ? `${person.name} n’est pas encore arrivé. Son service commençait à 14 h.`
        : person.status === "hors-zone"
          ? `${person.name} se trouve dans une zone non autorisée : ${whereIs(person).toLowerCase()}.`
          : person.status === "pause"
            ? `${person.name} est en pause, près de ce lieu : ${whereIs(person).toLowerCase()}.`
            : `${person.name} se trouve ici : ${whereIs(person).toLowerCase()}. Il est ${formatClock(s.clock)}.`;
    return {
      text: place,
      rows: [
        { label: "Fonction", value: person.title },
        { label: "Zones autorisées", value: person.allowed.map((z) => ZONES[z].name).join(", ") },
        { label: "Score du jour", value: `${person.score} sur 100` },
      ],
      link: { href: "/admin/equipe", label: "Voir sa journée" },
    };
  }
  if (has(q, "sorti", "hors", "interdit", "zone")) {
    const live = s.incidents.filter((i) => i.kind === "hors-zone");
    const rows = [
      ...live.map((i) => ({
        label: formatClock(i.at),
        value: `${s.workers.find((w) => w.id === i.subjectId)?.name ?? "Employé"}, ${ZONES[i.zoneId].name.toLowerCase()} (${statusLabel[i.status].toLowerCase()})`,
      })),
      ...PAST.filter((p) => p.day === "Aujourd’hui" && p.title.includes("hors de sa zone")).map(
        (p) => ({
          label: p.time,
          value: `${p.outcome.split(",")[0]}, ${p.zone.toLowerCase()} (clôturée)`,
        }),
      ),
    ];
    return {
      text: `${rows.length} sortie${rows.length > 1 ? "s" : ""} de zone aujourd’hui.`,
      rows,
      link: { href: "/admin/ia/alertes", label: "Voir les alertes" },
    };
  }
  if (has(q, "bassin", "surveill", "nageur", "baigneur", "piscine", "securit")) {
    const weak = s.coverage.filter((c) => c.state === "manque" || c.state === "vide");
    return {
      text: s.night
        ? "Le parc est fermé, aucun bassin n’a besoin de surveillance."
        : weak.length === 0
          ? "Oui, chaque bassin a assez de maîtres-nageurs en ce moment."
          : `Pas partout. À renforcer : ${weak.map((c) => ZONES[c.zoneId].name.toLowerCase()).join(", ")}.`,
      rows: s.coverage.map((c) => ({
        label: ZONES[c.zoneId].name,
        value: `${c.swimmers} baigneurs, ${c.guards} maître${c.guards > 1 ? "s" : ""}-nageur${c.guards > 1 ? "s" : ""} (${c.needed} nécessaire${c.needed > 1 ? "s" : ""})`,
      })),
      link: { href: "/admin/ia", label: "Voir en direct" },
    };
  }
  if (has(q, "absent", "retard", "pause", "pointage")) {
    const rows = s.workers
      .filter(
        (w) =>
          w.status === "absent" ||
          w.status === "pause" ||
          w.segments.some((x) => x.kind === "retard"),
      )
      .map((w) => ({
        label: w.name,
        value:
          w.status === "absent"
            ? "Absent, attendu à 14 h"
            : w.status === "pause"
              ? "En pause depuis 14 h 05"
              : "Arrivé avec 12 min de retard",
      }));
    return {
      text: "Voici les absences, retards et pauses du jour.",
      rows,
      link: { href: "/admin/equipe", label: "Voir l’équipe" },
    };
  }
  if (has(q, "premier", "priorit", "regler", "urgent", "alerte", "decid")) {
    if (s.suggestions.length === 0 && open.length === 0)
      return { text: "Rien d’urgent. Aucune alerte n’est ouverte." };
    return {
      text:
        s.suggestions.length > 0
          ? "Commencez par ceci, du plus au moins urgent."
          : "Quelqu’un s’occupe déjà des alertes ouvertes.",
      rows:
        s.suggestions.length > 0
          ? s.suggestions.map((x) => ({ label: x.title, value: x.why }))
          : open.map((i) => ({ label: i.title, value: statusLabel[i.status] })),
      link: { href: "/admin/ia", label: "Décider dans la vue en direct" },
    };
  }
  if (
    has(
      q,
      "visiteur",
      "affluence",
      "samedi",
      "vendredi",
      "prevision",
      "semaine prochaine",
      "demain",
    )
  ) {
    const day = has(q, "demain") ? FORECAST[0]! : has(q, "vendredi") ? FORECAST[5]! : FORECAST[6]!;
    return {
      text: `${day.long} : ${day.visitors} visiteurs attendus au parc et un hôtel rempli à ${day.occupancy} %.${day.visitors > 250 ? " C’est plus que les 250 places du parc." : ""}`,
      link: { href: "/admin/ia/previsions", label: "Voir les prévisions" },
    };
  }
  if (has(q, "chambre", "nettoy", "menage")) {
    return {
      text: "Dans cet ordre, pour que chaque chambre soit prête avant l’arrivée des clients.",
      rows: CLEANING.slice(0, 4).map((c) => ({
        label: `Chambre ${c.room}`,
        value: `${c.who}, arrivée ${c.arrival ?? "non prévue"}`,
      })),
      link: { href: "/admin/ia/conseils?sujet=menage", label: "Voir l’ordre complet" },
    };
  }
  if (has(q, "prix", "tarif", "revenu", "argent", "billet")) {
    const tickets = has(q, "billet", "parc", "entree");
    const list = PRICE_ADVICE.filter((p) => (tickets ? p.group === "billet" : true));
    return {
      text: `${list.length} changements de prix rapporteraient environ ${formatDA(list.reduce((n, p) => n + p.gain, 0))} cette semaine. Voici la raison principale de chacun.`,
      rows: list.map((p) => ({
        label: `${p.what}, ${p.when.toLowerCase()}`,
        value: `${formatDA(p.from)} → ${formatDA(p.to)}. ${p.reasons[0]}`,
      })),
      link: { href: "/admin/ia/conseils", label: "Voir toutes les raisons" },
    };
  }
  if (has(q, "depense", "facture", "fuite", "cout")) {
    return {
      text: "Deux dépenses sortent de l’ordinaire.",
      rows: SPENDING_ALERTS.map((x) => ({ label: x.title, value: x.why })),
    };
  }
  if (has(q, "panne", "pompe", "maintenance", "machine", "chlore", "clim")) {
    return {
      text: "Une machine demande une réparation rapide, deux autres un contrôle.",
      rows: MACHINES.filter((m) => m.tone !== "green").map((m) => ({
        label: m.name,
        value: `${m.due}. ${m.advice}`,
      })),
      link: { href: "/admin/ia/conseils?sujet=maintenance", label: "Voir la maintenance" },
    };
  }
  if (has(q, "avis", "client", "plainte", "satisf")) {
    return {
      text: "Les clients aiment l’accueil et les bassins. Trois sujets reviennent dans les plaintes.",
      rows: COMPLAINTS.map((c) => ({ label: `${c.theme} (${c.count})`, value: c.advice })),
      link: { href: "/admin/ia/conseils?sujet=avis", label: "Voir les avis" },
    };
  }
  if (has(q, "meilleur", "performance", "score", "travaille")) {
    const top = [...s.workers]
      .filter((w) => w.status !== "absent")
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return {
      text: "Les meilleurs scores du jour. Ils comptent la ponctualité, le respect des zones et les tâches faites.",
      rows: top.map((w) => ({ label: w.name, value: `${w.score} sur 100` })),
      link: { href: "/admin/equipe", label: "Voir l’équipe" },
    };
  }
  const zone = ZONE_LIST.find((z) => q.includes(plain(z.name)));
  if (zone) {
    const there = s.workers.filter((w) => w.zoneId === zone.id);
    return {
      text:
        there.length === 0
          ? `Personne en ce moment : ${zone.name.toLowerCase()}.`
          : `${there.length} personne${there.length > 1 ? "s" : ""} ici : ${zone.name.toLowerCase()}.`,
      rows: there.map((w) => ({ label: w.name, value: w.title })),
    };
  }
  return {
    text: "Cette démonstration ne comprend que quelques sujets : où se trouve un employé, les sorties de zone, les bassins, les absences, les priorités, les prévisions, le ménage, les prix, les pannes et les avis clients.",
  };
}
