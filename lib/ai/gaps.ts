import { h } from "./cast";
import type { IncidentKind, Severity } from "./incidents";
import type { Vec, ZoneId } from "./site-plan";

/**
 * Staged moments when an employee is not where the day's plan expects them. Six invented
 * situations with invented people, told in facts only. Two of them ("hors-zone") are raised by the
 * same zone rule as in the live view; the others carry their own alert here.
 */
export type GapKind = "zone" | "interdit" | "bassin" | "pause" | "telephone" | "depart";

export type GapDef = {
  kind: GapKind;
  /** Name in the list. */
  cue: string;
  workerId: string;
  severity: Severity;
  /** Where the scene begins, then the way to where it is played. */
  path: readonly [Vec, ...Vec[]];
  /** The clock, when the hour matters. */
  clock?: number;
  /** What the owner may accept. Absent when it cannot be accepted. */
  allow?: string;
  /** The word on the frame, and the four clues that lead to the alert. */
  target: string;
  clues: readonly [string, string, string, string];
  /** Seconds on the spot before the alert, and the alert itself. Absent: the zone rule raises it. */
  alert?: {
    kind: IncidentKind;
    after: number;
    title: string;
    detail: string;
    advice: string;
    zoneId: ZoneId;
    spot: Vec;
    confidence: number;
  };
};

export const GAPS: readonly GapDef[] = [
  {
    kind: "zone",
    cue: "Sort de sa zone",
    workerId: "samia",
    severity: "surveiller",
    path: [
      { x: -42, z: 0 },
      { x: -35, z: 0 },
      { x: -35, z: 5.5 },
      { x: -36.4, z: 10.2 },
    ],
    allow: "Autoriser aujourd’hui",
    target: "Employé",
    clues: [
      "Tenue d’étage et badge reconnus",
      "Couloir des chambres quitté",
      "Entrée à l’accueil du spa",
      "Zone absente de ses autorisations",
    ],
  },
  {
    kind: "interdit",
    cue: "Entre dans un local interdit",
    workerId: "amine",
    severity: "urgent",
    path: [
      { x: 45, z: 0 },
      { x: 54.5, z: 0 },
      { x: 54.5, z: 5.5 },
      { x: 56.9, z: 8.9 },
    ],
    allow: "Autoriser aujourd’hui",
    target: "Employé",
    clues: [
      "Tenue de caisse et badge reconnus",
      "Porte du local technique franchie",
      "Local réservé aux personnes formées",
      "À moins d’un mètre des produits de traitement",
    ],
  },
  {
    kind: "bassin",
    cue: "Laisse un bassin sans surveillance",
    workerId: "ines",
    severity: "critique",
    path: [
      { x: 9, z: 6.2 },
      { x: 12, z: 5.5 },
      { x: 13.3, z: 3.4 },
    ],
    target: "Employé",
    clues: [
      "Aucun maître-nageur au bord du bassin",
      "34 baigneurs dans l’eau",
      "Tenue de surveillance vue sur la promenade",
      "Conversation en cours, loin du bord",
    ],
    alert: {
      kind: "poste-quitte",
      after: 4,
      title: "Bassin laissé sans surveillance",
      detail:
        "Inès Saadi discute sur la promenade. Le bassin enfants compte 34 baigneurs et plus personne pour les surveiller.",
      advice:
        "Rappeler Inès Saadi tout de suite ou envoyer la relève. Un bassin ouvert ne reste jamais sans maître-nageur.",
      zoneId: "bassin-enfants",
      spot: { x: 12.6, z: 7.6 },
      confidence: 95,
    },
  },
  {
    kind: "pause",
    cue: "Prolonge sa pause",
    workerId: "mehdi",
    severity: "surveiller",
    path: [{ x: -46.55, z: 7.9 }],
    clock: h(14, 52),
    allow: "Accorder 15 min de plus",
    target: "Employé",
    clues: [
      "Personne assise à la réception",
      "Badge entretien, en pause depuis 14 h 05",
      "Fin de pause prévue à 14 h 35",
      "Aucun retour vers son poste",
    ],
    alert: {
      kind: "pause-longue",
      after: 5,
      title: "Pause qui se prolonge",
      detail:
        "Mehdi Ouali est en pause depuis 14 h 05. Sa pause devait finir à 14 h 35, et le passage au restaurant n’est pas fait.",
      advice: "L’appeler d’abord : il y a peut-être une bonne raison. Puis décaler le passage.",
      zoneId: "reception",
      spot: { x: -46.55, z: 7.9 },
      confidence: 93,
    },
  },
  {
    kind: "telephone",
    cue: "Regarde son téléphone",
    workerId: "yacine",
    severity: "urgent",
    path: [
      { x: 10, z: -6.5 },
      { x: 6.6, z: -7.4 },
    ],
    allow: "Autoriser cet appel",
    target: "Employé",
    clues: [
      "Maître-nageur à son poste",
      "Téléphone en main",
      "Dos au bassin, regard vers l’écran",
      "Même position depuis 45 secondes",
    ],
    alert: {
      kind: "telephone",
      after: 5,
      title: "Surveillance interrompue par le téléphone",
      detail:
        "Yacine Meziane est à son poste au grand bassin, mais regarde son téléphone, dos à l’eau, depuis 45 secondes.",
      advice:
        "Lui demander de reprendre la surveillance, ou envoyer la relève si l’appel est urgent.",
      zoneId: "grand-bassin",
      spot: { x: 6.6, z: -7.4 },
      confidence: 88,
    },
  },
  {
    kind: "depart",
    cue: "Part avant l’heure",
    workerId: "tarek",
    severity: "urgent",
    path: [
      { x: -51, z: 5.5 },
      { x: -51, z: 0.6 },
      { x: -59.5, z: 0.6 },
    ],
    clock: h(14, 40),
    allow: "Autoriser le départ",
    target: "Employé",
    clues: [
      "Tenue de sécurité et badge reconnus",
      "Sac sur le dos",
      "Marche vers la sortie du site",
      "Fin de service prévue à 16 h",
    ],
    alert: {
      kind: "depart-anticipe",
      after: 2,
      title: "Départ avant la fin du service",
      detail:
        "Tarek Belaïd quitte la réception avec ses affaires. Son service finit à 16 h et personne ne l’a encore remplacé.",
      advice: "L’appeler pour comprendre, puis envoyer la relève à la réception si besoin.",
      zoneId: "reception",
      spot: { x: -57, z: 0.6 },
      confidence: 91,
    },
  },
];

export const gapOf = (kind: GapKind): GapDef => GAPS.find((g) => g.kind === kind)!;
