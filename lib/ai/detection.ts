import type { Sim } from "./engine";
import { gapOf } from "./gaps";
import { DRILLS, type Incident, type ScriptedKind } from "./incidents";

/**
 * What the demo shows of the "analysis": the clues that lead to an alert, one after the other, and
 * a certainty that rises with them. All of it is written here in advance; nothing is computed from
 * an image.
 */
type Clues = {
  /** The word on the frame drawn around the person or the thing. */
  target: string;
  clues: readonly [string, string, string, string];
};

export const CLUES: Record<ScriptedKind, Clues> = {
  "enfant-eau": {
    target: "Enfant",
    clues: [
      "Enfant dans l’eau, corps à la verticale",
      "Bras qui battent sans avancer",
      "Tête sous l’eau à plusieurs reprises",
      "Aucun adulte à moins de 3 m",
    ],
  },
  "nageur-immobile": {
    target: "Nageur",
    clues: [
      "Nageur au milieu du bassin",
      "Mouvements arrêtés",
      "Visage dans l’eau",
      "Immobile depuis 12 secondes",
    ],
  },
  "enfant-seul": {
    target: "Enfant",
    clues: [
      "Enfant d’environ 4 ans",
      "À moins d’un mètre de l’eau",
      "Se penche au-dessus du bord",
      "Aucun adulte proche depuis 2 minutes",
    ],
  },
  "apres-fermeture": {
    target: "Baigneur",
    clues: [
      "Mouvement dans l’eau",
      "Deux personnes dans la piscine à courant",
      "Parc fermé depuis 19 h",
      "Aucun employé avec elles",
    ],
  },
  bagarre: {
    target: "Personne",
    clues: [
      "Deux personnes très proches",
      "Gestes rapides et répétés",
      "Coups échangés",
      "Les autres visiteurs s’écartent",
    ],
  },
  chute: {
    target: "Personne",
    clues: [
      "Perte d’équilibre au bord du bassin",
      "Personne allongée au sol",
      "Sol mouillé autour d’elle",
      "Ne s’est pas relevée après 20 secondes",
    ],
  },
  course: {
    target: "Enfant",
    clues: [
      "Trois enfants au bord du bassin",
      "Vitesse de course",
      "Sol mouillé",
      "Même trajet depuis une minute",
    ],
  },
  attroupement: {
    target: "Personne",
    clues: [
      "Plateforme du toboggan occupée",
      "19 personnes comptées",
      "Maximum autorisé : 10",
      "La file continue d’avancer",
    ],
  },
  intrusion: {
    target: "Visiteur",
    clues: [
      "Personne dans le local technique",
      "Aucune tenue de travail",
      "Aucun badge visible",
      "Touche aux vannes des cuves",
    ],
  },
  fumee: {
    target: "Fumée",
    clues: [
      "Forme grise au-dessus des fourneaux",
      "Monte et s’étend",
      "Plus dense que la vapeur de cuisson",
      "S’épaissit depuis 15 secondes",
    ],
  },
  "issue-bloquee": {
    target: "Cartons",
    clues: [
      "Objets devant la sortie de secours",
      "Passage libre : moins de 40 cm",
      "Aucun déplacement en cours",
      "En place depuis 6 minutes",
    ],
  },
  objet: {
    target: "Sac",
    clues: [
      "Sac à dos posé au sol",
      "Personne à moins de 5 m",
      "Propriétaire parti vers le parc",
      "Seul depuis 9 minutes",
    ],
  },
  "fuite-chlore": {
    target: "Nuage",
    clues: [
      "Nuage près des cuves",
      "Couleur jaune-vert",
      "Reste près du sol",
      "Avance vers la piscine à courant",
    ],
  },
  "enfant-perdu": {
    target: "Enfant",
    clues: [
      "Recherche : enfant, maillot orange",
      "Vu à l’entrée puis au grand bassin",
      "Seul dans la file des toboggans",
      "Retrouvé au bord de la piscine à courant",
    ],
  },
  malaise: {
    target: "Personne",
    clues: [
      "Personne allongée sur un transat",
      "Tête et bras qui retombent",
      "Aucune réaction depuis 10 secondes",
      "35 degrés, plein soleil",
    ],
  },
  orage: {
    target: "Orage",
    clues: [
      "Nuages sombres au large",
      "Éclairs à l’horizon",
      "Le front se rapproche",
      "Arrivée possible dans 12 minutes",
    ],
  },
  evacuation: {
    target: "Feu",
    clues: [
      "Flammes au-dessus des fourneaux",
      "Fumée épaisse vers le restaurant",
      "Des clients encore à l’intérieur",
      "Sortie de secours bloquée",
    ],
  },
};

/** In the live view an alert is analysed in a few seconds; in a drill, in its own time. */
const LIVE_SECONDS = 2.4;

export type Reading = {
  /** "brut": nobody analyses this image; "analyse": in progress; "danger": confirmed. */
  state: "brut" | "analyse" | "danger";
  /** What is said once it is confirmed: a danger, or only a situation to look at. */
  verdict: string;
  target: string;
  certainty: number;
  clues: { text: string; seen: boolean }[];
};

const smooth = (k: number) => k * k * (3 - 2 * k);

/** What the analysis shows at this moment, or null for alerts that come from a rule. */
export function readingOf(incident: Incident, source: Sim): Reading | null {
  const { gap } = source;
  const staged = gap?.incidentId === incident.id ? gapOf(gap.kind) : null;
  if (!(staged || incident.kind in CLUES) || incident.confidence === null) return null;
  const { target, clues } = staged ?? CLUES[incident.kind as ScriptedKind];
  const verdict = staged ? "Situation confirmée" : "Danger confirmé";
  const { drill } = source;
  const own = drill?.incidentId === incident.id ? drill : null;
  const list = (share: number) =>
    clues.map((text, i) => ({ text, seen: share >= (i + 0.6) / clues.length }));
  if (own && !own.ai) {
    return { state: "brut", verdict, target, certainty: 0, clues: list(0) };
  }
  // The clock of the day runs five times faster than real time.
  const seconds = own ? own.t : (source.clock - incident.at) * 12;
  const total = own ? DRILLS.find((d) => d.kind === own.kind)!.sees : LIVE_SECONDS;
  const share = Math.min(1, Math.max(0, seconds / total));
  if (share >= 1) {
    return {
      state: "danger",
      verdict,
      target,
      certainty: incident.confidence,
      clues: list(1),
    };
  }
  // Each new clue adds a step, so the figure climbs by stages rather than evenly.
  const step = share * clues.length;
  const climb = (Math.floor(step) + smooth(step % 1)) / clues.length;
  const certainty = Math.round(21 + (incident.confidence - 21) * climb);
  return { state: "analyse", verdict, target, certainty, clues: list(share) };
}
