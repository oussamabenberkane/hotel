import type { ZoneId } from "./site-plan";

/** Invented employees. Park names match the park app's demo accounts. */
export type Job =
  | "maitre-nageur"
  | "securite"
  | "technicien"
  | "entretien"
  | "etage"
  | "cuisine"
  | "salle"
  | "reception"
  | "caisse"
  | "spa"
  | "direction";

export type Segment = { from: number; to: number; kind: SegmentKind; zoneId?: ZoneId };
export type SegmentKind = "poste" | "pause" | "retard" | "hors-zone" | "mission";

export type Employee = {
  id: string;
  name: string;
  /** "maître-nageur", "réceptionniste"…: agrees with the person's title. */
  title: string;
  job: Job;
  home: ZoneId;
  /** The zones this person may enter. Anywhere else raises an alert (the promenade is free). */
  allowed: ZoneId[];
  /** Where the working day takes them, in order. */
  rounds: ZoneId[];
  shift: { from: number; to: number };
  /** The day before the demo starts (14:30). */
  day: Segment[];
  /** Punctuality /40, zones respected /30, tasks done /30. */
  score: { punctuality: number; zones: number; tasks: number };
  output: string;
  absent?: boolean;
  onBreakUntil?: number;
};

export const h = (hours: number, minutes = 0) => hours * 60 + minutes;
export const DEMO_START = h(14, 30);

const work = (from: number, to: number, zoneId: ZoneId): Segment => ({
  from,
  to,
  kind: "poste",
  zoneId,
});
const rest = (from: number, to: number): Segment => ({ from, to, kind: "pause" });

export const EMPLOYEES: readonly Employee[] = [
  {
    id: "sofiane",
    name: "Sofiane Hamdi",
    title: "Maître-nageur",
    job: "maitre-nageur",
    home: "grand-bassin",
    allowed: ["grand-bassin", "bassin-enfants", "toboggans"],
    rounds: ["grand-bassin"],
    shift: { from: h(9, 30), to: h(18) },
    day: [
      work(h(9, 28), h(12, 30), "grand-bassin"),
      rest(h(12, 30), h(13, 15)),
      work(h(13, 15), DEMO_START, "grand-bassin"),
    ],
    score: { punctuality: 39, zones: 30, tasks: 27 },
    output: "3 interventions, 6 rondes",
  },
  {
    id: "yacine",
    name: "Yacine Meziane",
    title: "Maître-nageur",
    job: "maitre-nageur",
    home: "grand-bassin",
    allowed: ["grand-bassin", "riviere"],
    rounds: ["grand-bassin"],
    shift: { from: h(9, 30), to: h(18) },
    day: [
      { from: h(9, 30), to: h(9, 42), kind: "retard" },
      work(h(9, 42), h(13, 15), "grand-bassin"),
      rest(h(13, 15), h(14)),
      work(h(14), DEMO_START, "grand-bassin"),
    ],
    score: { punctuality: 31, zones: 30, tasks: 25 },
    output: "1 intervention, 5 rondes",
  },
  {
    id: "ines",
    name: "Inès Saadi",
    title: "Maître-nageuse",
    job: "maitre-nageur",
    home: "bassin-enfants",
    allowed: ["bassin-enfants", "grand-bassin"],
    rounds: ["bassin-enfants"],
    shift: { from: h(9, 30), to: h(18) },
    day: [
      work(h(9, 25), h(12), "bassin-enfants"),
      rest(h(12), h(12, 45)),
      work(h(12, 45), DEMO_START, "bassin-enfants"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 28 },
    output: "4 interventions, 6 rondes",
  },
  {
    id: "walid",
    name: "Walid Kaci",
    title: "Maître-nageur",
    job: "maitre-nageur",
    home: "riviere",
    allowed: ["riviere", "bassin-enfants"],
    rounds: ["riviere"],
    shift: { from: h(9, 30), to: h(18) },
    day: [
      work(h(9, 33), h(12, 45), "riviere"),
      rest(h(12, 45), h(13, 30)),
      work(h(13, 30), DEMO_START, "riviere"),
    ],
    score: { punctuality: 37, zones: 24, tasks: 22 },
    output: "1 intervention, 4 rondes",
  },
  {
    id: "lyes",
    name: "Lyes Amrane",
    title: "Maître-nageur",
    job: "maitre-nageur",
    home: "toboggans",
    allowed: ["toboggans", "grand-bassin"],
    rounds: ["toboggans"],
    shift: { from: h(9, 30), to: h(18) },
    day: [
      work(h(9, 30), h(13), "toboggans"),
      rest(h(13), h(13, 45)),
      work(h(13, 45), DEMO_START, "toboggans"),
    ],
    score: { punctuality: 38, zones: 30, tasks: 24 },
    output: "2 interventions, 5 rondes",
  },
  {
    id: "karima",
    name: "Karima Slimani",
    title: "Maître-nageuse, relève",
    job: "maitre-nageur",
    home: "accueil-parc",
    allowed: ["accueil-parc", "grand-bassin", "bassin-enfants", "toboggans", "riviere"],
    rounds: ["accueil-parc"],
    shift: { from: h(11), to: h(19) },
    day: [
      work(h(10, 56), h(12), "accueil-parc"),
      work(h(12), h(14), "grand-bassin"),
      work(h(14), DEMO_START, "accueil-parc"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 26 },
    output: "3 relèves assurées",
  },
  {
    id: "nadia",
    name: "Nadia Cherif",
    title: "Directrice du parc",
    job: "direction",
    home: "accueil-parc",
    allowed: [
      "accueil-parc",
      "grand-bassin",
      "bassin-enfants",
      "toboggans",
      "riviere",
      "technique",
    ],
    rounds: ["accueil-parc", "grand-bassin", "toboggans", "riviere"],
    shift: { from: h(9), to: h(18) },
    day: [
      work(h(8, 50), h(13), "accueil-parc"),
      rest(h(13), h(13, 40)),
      work(h(13, 40), DEMO_START, "grand-bassin"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 28 },
    output: "8 décisions validées",
  },
  {
    id: "amine",
    name: "Amine Taleb",
    title: "Caissier du parc",
    job: "caisse",
    home: "accueil-parc",
    allowed: ["accueil-parc"],
    rounds: ["accueil-parc"],
    shift: { from: h(9), to: h(17) },
    day: [
      work(h(9, 2), h(12, 30), "accueil-parc"),
      rest(h(12, 30), h(13, 15)),
      work(h(13, 15), DEMO_START, "accueil-parc"),
    ],
    score: { punctuality: 37, zones: 30, tasks: 28 },
    output: "142 billets vendus",
  },
  {
    id: "rachid",
    name: "Rachid Ould Ali",
    title: "Technicien",
    job: "technicien",
    home: "technique",
    allowed: [
      "technique",
      "grand-bassin",
      "bassin-enfants",
      "toboggans",
      "riviere",
      "buanderie",
      "cuisine",
      "restaurant",
    ],
    rounds: ["technique", "riviere", "technique", "grand-bassin"],
    shift: { from: h(8), to: h(17) },
    day: [
      work(h(7, 55), h(12), "technique"),
      rest(h(12), h(12, 50)),
      work(h(12, 50), DEMO_START, "technique"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 25 },
    output: "5 contrôles, 2 réparations",
  },
  {
    id: "hocine",
    name: "Hocine Brahimi",
    title: "Agent de sécurité",
    job: "securite",
    home: "accueil-parc",
    allowed: [
      "accueil-parc",
      "reception",
      "restaurant",
      "grand-bassin",
      "bassin-enfants",
      "toboggans",
      "riviere",
    ],
    rounds: ["accueil-parc", "grand-bassin", "accueil-parc", "toboggans"],
    shift: { from: h(10), to: h(19) },
    day: [
      work(h(9, 58), h(13), "accueil-parc"),
      rest(h(13), h(13, 45)),
      work(h(13, 45), DEMO_START, "accueil-parc"),
    ],
    score: { punctuality: 39, zones: 30, tasks: 24 },
    output: "9 rondes",
  },
  {
    id: "tarek",
    name: "Tarek Belaïd",
    title: "Agent de sécurité",
    job: "securite",
    home: "reception",
    allowed: ["reception", "restaurant", "spa", "chambres", "accueil-parc"],
    rounds: ["reception", "restaurant", "reception", "chambres"],
    shift: { from: h(8), to: h(16) },
    day: [
      work(h(8, 4), h(12), "reception"),
      rest(h(12), h(12, 45)),
      work(h(12, 45), DEMO_START, "reception"),
    ],
    score: { punctuality: 35, zones: 28, tasks: 23 },
    output: "7 rondes",
  },
  {
    id: "amel",
    name: "Amel Boukhari",
    title: "Réceptionniste",
    job: "reception",
    home: "reception",
    allowed: ["reception", "restaurant"],
    rounds: ["reception"],
    shift: { from: h(8), to: h(16) },
    day: [
      work(h(7, 57), h(12, 30), "reception"),
      rest(h(12, 30), h(13, 10)),
      work(h(13, 10), DEMO_START, "reception"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 27 },
    output: "11 arrivées, 9 départs",
  },
  {
    id: "lilia",
    name: "Lilia Haddad",
    title: "Gouvernante",
    job: "etage",
    home: "chambres",
    allowed: ["chambres", "buanderie", "reception"],
    rounds: ["chambres", "buanderie"],
    shift: { from: h(8), to: h(16) },
    day: [
      work(h(7, 58), h(12), "chambres"),
      rest(h(12), h(12, 40)),
      work(h(12, 40), DEMO_START, "chambres"),
    ],
    score: { punctuality: 40, zones: 30, tasks: 29 },
    output: "14 chambres contrôlées",
  },
  {
    id: "samia",
    name: "Samia Belkacem",
    title: "Agente d’étage",
    job: "etage",
    home: "chambres",
    allowed: ["chambres", "buanderie"],
    rounds: ["chambres", "chambres", "buanderie"],
    shift: { from: h(8), to: h(16) },
    day: [
      work(h(8, 1), h(12, 30), "chambres"),
      rest(h(12, 30), h(13, 10)),
      work(h(13, 10), DEMO_START, "chambres"),
    ],
    score: { punctuality: 39, zones: 28, tasks: 28 },
    output: "9 chambres, 24 min en moyenne",
  },
  {
    id: "mehdi",
    name: "Mehdi Ouali",
    title: "Agent d’entretien",
    job: "entretien",
    home: "reception",
    allowed: ["reception", "spa", "restaurant", "buanderie", "accueil-parc"],
    rounds: ["reception", "spa", "restaurant"],
    shift: { from: h(9), to: h(17) },
    day: [
      work(h(9, 6), h(12, 15), "spa"),
      rest(h(12, 15), h(13)),
      work(h(13), h(14, 5), "reception"),
      rest(h(14, 5), DEMO_START),
    ],
    score: { punctuality: 34, zones: 29, tasks: 19 },
    output: "6 passages",
    onBreakUntil: h(14, 35),
  },
  {
    id: "farid",
    name: "Farid Aït Ahmed",
    title: "Chef de cuisine",
    job: "cuisine",
    home: "cuisine",
    allowed: ["cuisine", "restaurant"],
    rounds: ["cuisine"],
    shift: { from: h(9), to: h(17) },
    day: [work(h(8, 52), h(14, 30), "cuisine")],
    score: { punctuality: 40, zones: 30, tasks: 27 },
    output: "86 couverts",
  },
  {
    id: "rania",
    name: "Rania Khelifi",
    title: "Serveuse",
    job: "salle",
    home: "restaurant",
    allowed: ["restaurant", "cuisine"],
    rounds: ["restaurant", "restaurant", "cuisine"],
    shift: { from: h(10), to: h(18) },
    day: [work(h(9, 59), h(14, 30), "restaurant")],
    score: { punctuality: 39, zones: 30, tasks: 26 },
    output: "31 tables",
  },
  {
    id: "bilal",
    name: "Bilal Rahmani",
    title: "Serveur",
    job: "salle",
    home: "restaurant",
    allowed: ["restaurant", "cuisine"],
    rounds: ["restaurant"],
    shift: { from: h(14), to: h(22) },
    day: [{ from: h(14), to: DEMO_START, kind: "retard" }],
    score: { punctuality: 22, zones: 30, tasks: 21 },
    output: "Pas encore arrivé",
    absent: true,
  },
  {
    id: "lamia",
    name: "Lamia Ferhat",
    title: "Hôtesse du spa",
    job: "spa",
    home: "spa",
    allowed: ["spa", "reception"],
    rounds: ["spa"],
    shift: { from: h(10), to: h(18) },
    day: [work(h(9, 55), h(13), "spa"), rest(h(13), h(13, 45)), work(h(13, 45), DEMO_START, "spa")],
    score: { punctuality: 40, zones: 30, tasks: 25 },
    output: "8 rendez-vous",
  },
];
