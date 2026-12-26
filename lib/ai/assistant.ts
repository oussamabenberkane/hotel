import { CLEANING, COMPLAINTS, FORECAST, MACHINES, PRICE_ADVICE, SPENDING_ALERTS } from "./advice";
import { formatDA } from "@/lib/format";
import { CLUES } from "./detection";
import { firstName, formatClock, type Snapshot, type WorkerView } from "./engine";
import { PAST, severityRank, statusLabel, type Incident, type ScriptedKind } from "./incidents";
import { ZONES, ZONE_LIST } from "./site-plan";

/**
 * The demo assistant: keywords in, prepared sentences out, filled with the live simulation. It
 * understands the subjects below and says so when it does not; there is no language model.
 */
export type Reply = {
  text: string;
  rows?: { label: string; value: string }[];
  link?: { href: string; label: string };
  /** Questions that follow naturally from this answer. */
  next?: readonly string[];
  /** The employee this answer is about, so "Et ses zones ?" makes sense afterwards. */
  workerId?: string;
};
/** What the conversation already holds: it varies the wording and gives pronouns a meaning. */
export type Talk = { turn: number; workerId?: string };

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

export const ALERT_QUESTION = "Que se passe-t-il en ce moment ?";
const WHY = "Pourquoi cette alerte ?";
const WHO = "Qui intervient ?";
const DO = "Que faire maintenant ?";

/** The alert under way: what it is, why it was raised, who goes and what to do. */
function aboutAlert(q: string, i: Incident, s: Snapshot, say: Say): Reply {
  const place = ZONES[i.zoneId].name;
  const link = { href: "/admin/ia", label: "Voir la caméra" };
  const helper = s.workers.find((w) => w.id === i.responderId);
  if (has(q, "pourquoi", "certain", "certitude", "fiable", "sur de", "erreur", "comment")) {
    const clues = i.kind in CLUES ? CLUES[i.kind as ScriptedKind].clues : null;
    return {
      text:
        i.confidence === null
          ? `${i.title}. ${i.detail}`
          : say(
              `La certitude est de ${i.confidence} %. Voici ce qui a compté.`,
              `L’alerte repose sur ces indices, avec une certitude de ${i.confidence} %.`,
            ) + (i.confidence < 90 ? " Un coup d’œil à l’image reste utile." : ""),
      rows: clues?.map((text, n) => ({ label: `Indice ${n + 1}`, value: text })),
      link,
      next: [WHO, DO],
    };
  }
  if (!has(q, "se passe") && has(q, "qui ", "intervien", "envoyer", "secours", "aide", "arrive")) {
    const best = s.suggestions.find((x) => x.run.kind === "respond" && x.run.incidentId === i.id);
    return {
      text: helper
        ? i.status === "sur-place"
          ? `${helper.name} est sur place : ${place.toLowerCase()}.`
          : `${helper.name} est en route vers ce lieu : ${place.toLowerCase()}.`
        : best
          ? `Personne n’a encore été envoyé. ${best.title}. ${best.why}`
          : "Personne n’a encore été envoyé. La vue en direct montre les personnes les plus proches.",
      link,
      next: [DO, WHY],
    };
  }
  if (has(q, "que faire", "quoi faire", "fais", "consigne", "faut"))
    return { text: i.advice, link, next: [WHO, WHY] };
  const others = s.incidents.filter((x) => x.status !== "close" && x !== i);
  return {
    text:
      say(
        `Une alerte est ouverte depuis ${formatClock(i.at)} : ${i.title.toLowerCase()}. ${i.detail}`,
        `${i.title}, ${place.toLowerCase()}. ${i.detail}`,
      ) + (helper ? ` ${helper.name} s’en occupe.` : " Personne n’a encore été envoyé."),
    rows: others.length
      ? others.map((x) => ({ label: x.title, value: statusLabel[x.status] }))
      : undefined,
    link,
    next: helper ? [WHY, DO] : [WHO, WHY, DO],
  };
}

type Say = (...options: [string, ...string[]]) => string;

export function answer(question: string, s: Snapshot, talk: Talk = { turn: 0 }): Reply {
  const q = plain(question);
  const say: Say = (...options) => options[talk.turn % options.length]!;
  const open = s.incidents.filter((i) => i.status !== "close");
  const asked = s.workers.find((w) => new RegExp(`\\b${plain(firstName(w.name))}\\b`).test(q));

  if (/^(bonjour|bonsoir|salut|coucou)\b/.test(q) && q.length < 24)
    return {
      text:
        open.length > 0
          ? `Bonjour. ${open.length === 1 ? "Une alerte est ouverte" : `${open.length} alertes sont ouvertes`} en ce moment.`
          : `Bonjour. Tout est calme, ${s.visitors} personnes sont au parc.`,
      next: open.length > 0 ? [ALERT_QUESTION] : [QUESTIONS[2], QUESTIONS[4]],
    };
  if (/\bmerci\b/.test(q))
    return { text: say("Avec plaisir.", "De rien."), next: [QUESTIONS[4], QUESTIONS[5]] };

  const main = open
    .filter((i) => i.kind !== "absence")
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || b.at - a.at)[0];
  if (
    !asked &&
    has(
      q,
      "se passe",
      "en cours",
      "cette alerte",
      "l alerte",
      "danger",
      "incident",
      "intervien",
      "qui envoyer",
      "que faire",
      "quoi faire",
      "certitude",
      "fiable",
      "secours",
    )
  )
    return main
      ? aboutAlert(q, main, s, say)
      : {
          text: say(
            "Tout est calme : aucune alerte n’est ouverte.",
            "Rien à signaler pour le moment.",
          ),
          next: [QUESTIONS[2], QUESTIONS[4]],
        };

  const pronoun = /\b(il|elle|lui|son|sa|ses)\b/.test(q) && q.length < 40;
  const person = asked ?? (pronoun ? s.workers.find((w) => w.id === talk.workerId) : undefined);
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
      workerId: person.id,
      next: [QUESTIONS[0], "Quels sont les meilleurs scores ?"],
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
      text: say(
        `${rows.length} sortie${rows.length > 1 ? "s" : ""} de zone aujourd’hui.`,
        `J’en compte ${rows.length} depuis ce matin.`,
      ),
      next: [QUESTIONS[3], QUESTIONS[4]],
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
          ? say(
              "Oui, chaque bassin a assez de maîtres-nageurs en ce moment.",
              `Oui. À ${formatClock(s.clock)}, la surveillance suffit partout.`,
            )
          : `Pas partout. À renforcer : ${weak.map((c) => ZONES[c.zoneId].name.toLowerCase()).join(", ")}.`,
      rows: s.coverage.map((c) => ({
        label: ZONES[c.zoneId].name,
        value: `${c.swimmers} baigneurs, ${c.guards} maître${c.guards > 1 ? "s" : ""}-nageur${c.guards > 1 ? "s" : ""} (${c.needed} nécessaire${c.needed > 1 ? "s" : ""})`,
      })),
      link: { href: "/admin/ia", label: "Voir en direct" },
      next: [QUESTIONS[3], QUESTIONS[5]],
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
      text: say(
        "Voici les absences, retards et pauses du jour.",
        `${rows.length} personnes sont concernées aujourd’hui.`,
      ),
      rows,
      next: [QUESTIONS[2], QUESTIONS[0]],
      link: { href: "/admin/equipe", label: "Voir l’équipe" },
    };
  }
  if (has(q, "premier", "priorit", "regler", "urgent", "alerte", "decid")) {
    if (s.suggestions.length === 0 && open.length === 0)
      return {
        text: say(
          "Rien d’urgent. Aucune alerte n’est ouverte.",
          "Vous pouvez souffler : rien n’attend votre décision.",
        ),
        next: [QUESTIONS[5], QUESTIONS[7]],
      };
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
      next: main ? [ALERT_QUESTION, WHO] : [QUESTIONS[2], QUESTIONS[3]],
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
      next: has(q, "samedi")
        ? ["Et vendredi ?", QUESTIONS[7]]
        : ["Combien de visiteurs samedi ?", QUESTIONS[7]],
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
      next: ["Que disent les clients ?", QUESTIONS[5]],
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
      next: [QUESTIONS[5], "Quelles dépenses sont anormales ?"],
    };
  }
  if (has(q, "depense", "facture", "fuite d eau", "cout")) {
    return {
      text: "Deux dépenses sortent de l’ordinaire.",
      rows: SPENDING_ALERTS.map((x) => ({ label: x.title, value: x.why })),
      next: ["Quelles machines sont à réparer ?", QUESTIONS[7]],
    };
  }
  if (has(q, "panne", "pompe", "maintenance", "machine", "repar", "chlore", "clim")) {
    return {
      text: "Une machine demande une réparation rapide, deux autres un contrôle.",
      rows: MACHINES.filter((m) => m.tone !== "green").map((m) => ({
        label: m.name,
        value: `${m.due}. ${m.advice}`,
      })),
      link: { href: "/admin/ia/conseils?sujet=maintenance", label: "Voir la maintenance" },
      next: ["Quelles dépenses sont anormales ?", QUESTIONS[4]],
    };
  }
  if (has(q, "avis", "client", "plainte", "satisf")) {
    return {
      text: "Les clients aiment l’accueil et les bassins. Trois sujets reviennent dans les plaintes.",
      rows: COMPLAINTS.map((c) => ({ label: `${c.theme} (${c.count})`, value: c.advice })),
      link: { href: "/admin/ia/conseils?sujet=avis", label: "Voir les avis" },
      next: [QUESTIONS[6], QUESTIONS[7]],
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
    next: open.length > 0 ? [ALERT_QUESTION, QUESTIONS[4]] : [QUESTIONS[1], QUESTIONS[2]],
    text: "Cette démonstration ne comprend que quelques sujets : où se trouve un employé, les sorties de zone, les bassins, les absences, les priorités, les prévisions, le ménage, les prix, les pannes et les avis clients.",
  };
}
