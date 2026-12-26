import type { Job } from "./cast";
import type { PoolId, Side, Vec, ZoneId } from "./site-plan";

export type Severity = "critique" | "urgent" | "surveiller";

/** Alerts the presenter can trigger by hand. */
export type ScriptedKind =
  | "enfant-eau"
  | "nageur-immobile"
  | "enfant-seul"
  | "apres-fermeture"
  | "bagarre"
  | "chute"
  | "course"
  | "attroupement"
  | "intrusion"
  | "fumee"
  | "issue-bloquee"
  | "objet"
  | "fuite-chlore"
  | "enfant-perdu"
  | "malaise"
  | "orage"
  | "evacuation";

/** Alerts the zone, coverage and attendance rules raise by themselves. */
export type RuleKind = "hors-zone" | "couverture" | "absence" | "pause-longue";

/** Alerts of the staff scenes on the simulations page (./gaps.ts). */
export type StaffKind = "poste-quitte" | "telephone" | "depart-anticipe";

export type IncidentKind = ScriptedKind | RuleKind | StaffKind;

export type IncidentDef = {
  title: string;
  /** Short name on the presenter's button. */
  cue: string;
  group: "Eau" | "Personnes" | "Accès et feu" | "Objets";
  severity: Severity;
  zoneId: ZoneId;
  spot: Vec;
  detail: string;
  advice: string;
  /** Who is qualified to go, most suitable first. */
  jobs: Job[];
  confidence: number;
  /** Where the person sent must stand, when it is not next to the danger (smoke, gas). */
  meet?: { zoneId: ZoneId; spot: Vec };
  /** Pools emptied as soon as the alert is sent. */
  clears?: PoolId[];
  /** Zones shown as closed on the plan. */
  closes?: ZoneId[];
  /** The danger spreads over the site: show the whole side instead of a close-up. */
  wide?: Side;
  /** What earlier cameras saw, minutes before the alert. */
  trace?: { zoneId: ZoneId; ago: number; text: string }[];
};

export const SCRIPTED: Record<ScriptedKind, IncidentDef> = {
  "enfant-eau": {
    title: "Enfant en difficulté dans l’eau",
    cue: "Enfant en difficulté",
    group: "Eau",
    severity: "critique",
    zoneId: "bassin-enfants",
    spot: { x: 13.5, z: 14 },
    detail:
      "Un enfant agite les bras sans avancer, la tête passe sous l’eau. Aucun adulte à moins de 3 m.",
    advice: "Faire intervenir le maître-nageur le plus proche.",
    jobs: ["maitre-nageur"],
    confidence: 94,
  },
  "nageur-immobile": {
    title: "Nageur immobile",
    cue: "Nageur immobile",
    group: "Eau",
    severity: "critique",
    zoneId: "grand-bassin",
    spot: { x: 9, z: -18 },
    detail: "Un nageur ne bouge plus depuis 12 secondes, visage dans l’eau.",
    advice: "Faire intervenir le maître-nageur le plus proche et préparer les secours.",
    jobs: ["maitre-nageur"],
    confidence: 91,
  },
  "enfant-seul": {
    title: "Enfant seul près du grand bassin",
    cue: "Enfant seul",
    group: "Eau",
    severity: "urgent",
    zoneId: "grand-bassin",
    spot: { x: 2, z: -7.6 },
    detail: "Un enfant d’environ 4 ans marche au bord depuis 2 minutes, sans adulte à côté de lui.",
    advice: "Éloigner l’enfant du bord et retrouver ses parents.",
    jobs: ["maitre-nageur", "securite"],
    confidence: 88,
  },
  "apres-fermeture": {
    title: "Baignade après la fermeture",
    cue: "Baignade la nuit",
    group: "Eau",
    severity: "urgent",
    zoneId: "riviere",
    spot: { x: 29, z: 17 },
    detail: "Deux personnes sont dans l’eau à 20 h 12, alors que le parc a fermé à 19 h.",
    advice: "Envoyer la sécurité faire sortir les baigneurs.",
    jobs: ["securite"],
    confidence: 97,
  },
  bagarre: {
    title: "Bagarre entre visiteurs",
    cue: "Bagarre",
    group: "Personnes",
    severity: "critique",
    zoneId: "toboggans",
    spot: { x: 45, z: -9 },
    detail:
      "Deux personnes échangent des coups dans la file d’attente. D’autres visiteurs s’approchent.",
    advice: "Envoyer la sécurité et écarter la file.",
    jobs: ["securite"],
    confidence: 89,
  },
  chute: {
    title: "Chute, la personne reste au sol",
    cue: "Chute",
    group: "Personnes",
    severity: "critique",
    zoneId: "grand-bassin",
    spot: { x: 13, z: -7.2 },
    detail: "Une personne a glissé sur le bord mouillé et ne s’est pas relevée après 20 secondes.",
    advice: "Envoyer un maître-nageur formé aux premiers secours.",
    jobs: ["maitre-nageur"],
    confidence: 92,
  },
  course: {
    title: "Enfants qui courent sur sol mouillé",
    cue: "Course au bord",
    group: "Personnes",
    severity: "surveiller",
    zoneId: "bassin-enfants",
    spot: { x: 12, z: 6.6 },
    detail: "Trois enfants courent autour du bassin depuis une minute.",
    advice: "Demander un rappel des consignes.",
    jobs: ["maitre-nageur", "securite"],
    confidence: 86,
  },
  attroupement: {
    title: "Trop de monde en haut du toboggan",
    cue: "Attroupement",
    group: "Personnes",
    severity: "urgent",
    zoneId: "toboggans",
    spot: { x: 49, z: -18 },
    detail: "19 personnes attendent sur la plateforme. La règle du parc est de 10 au maximum.",
    advice: "Bloquer l’escalier quelques minutes.",
    jobs: ["securite", "maitre-nageur"],
    confidence: 95,
  },
  intrusion: {
    title: "Visiteur dans une zone interdite",
    cue: "Intrusion",
    group: "Accès et feu",
    severity: "urgent",
    zoneId: "technique",
    spot: { x: 56, z: 7.4 },
    detail:
      "Une personne sans tenue de travail est entrée là où sont stockés les produits de traitement de l’eau.",
    advice: "Faire sortir la personne et vérifier la porte.",
    jobs: ["securite", "technicien"],
    confidence: 93,
  },
  fumee: {
    title: "Fumée détectée",
    cue: "Fumée",
    group: "Accès et feu",
    severity: "critique",
    zoneId: "cuisine",
    spot: { x: -27, z: -24 },
    detail: "De la fumée monte au-dessus des fourneaux et s’épaissit depuis 15 secondes.",
    advice:
      "Couper le gaz, évacuer la cuisine et le restaurant, appeler la protection civile (14).",
    jobs: ["technicien", "securite"],
    confidence: 90,
  },
  "issue-bloquee": {
    title: "Issue de secours bloquée",
    cue: "Issue bloquée",
    group: "Accès et feu",
    severity: "urgent",
    zoneId: "restaurant",
    spot: { x: -18.4, z: -10 },
    detail: "Des cartons bloquent la sortie de secours du restaurant depuis 6 minutes.",
    advice: "Faire dégager le passage tout de suite.",
    jobs: ["entretien", "securite", "salle"],
    confidence: 96,
  },
  objet: {
    title: "Sac laissé sans surveillance",
    cue: "Objet oublié",
    group: "Objets",
    severity: "surveiller",
    zoneId: "reception",
    spot: { x: -47, z: 8 },
    detail: "Un sac à dos noir est seul depuis 9 minutes. Son propriétaire est parti vers le parc.",
    advice: "Mettre le sac de côté et prévenir le client.",
    jobs: ["reception", "securite"],
    confidence: 87,
  },
  "fuite-chlore": {
    title: "Fuite de chlore au local technique",
    cue: "Fuite de chlore",
    group: "Accès et feu",
    severity: "critique",
    zoneId: "technique",
    spot: { x: 55, z: 9.5 },
    detail: "Un nuage jaune se forme près des cuves et avance vers la piscine à courant.",
    advice:
      "Fermer la zone, vider la piscine à courant et appeler la protection civile (14). Personne n’entre sans masque.",
    jobs: ["technicien", "securite"],
    confidence: 92,
    meet: { zoneId: "riviere", spot: { x: 44.8, z: 8 } },
    clears: ["riviere"],
    closes: ["technique", "riviere"],
    wide: "parc",
  },
  "enfant-perdu": {
    title: "Enfant perdu, retrouvé par les caméras",
    cue: "Enfant perdu",
    group: "Personnes",
    severity: "urgent",
    zoneId: "riviere",
    spot: { x: 44, z: 19.6 },
    detail:
      "Un père cherche son fils de 6 ans, en maillot orange. Les caméras ont retracé son chemin : il est seul au bord de la piscine à courant.",
    advice: "Envoyer quelqu’un auprès de l’enfant et prévenir le père à l’entrée du parc.",
    jobs: ["securite", "maitre-nageur"],
    confidence: 94,
    wide: "parc",
    trace: [
      { zoneId: "accueil-parc", ago: 21, text: "à l’entrée avec son père" },
      { zoneId: "grand-bassin", ago: 14, text: "au bord du grand bassin, encore accompagné" },
      { zoneId: "toboggans", ago: 8, text: "seul dans la file des toboggans" },
      { zoneId: "riviere", ago: 2, text: "seul au bord de la piscine à courant" },
    ],
  },
  malaise: {
    title: "Malaise sur un transat",
    cue: "Malaise",
    group: "Personnes",
    severity: "critique",
    zoneId: "grand-bassin",
    spot: { x: 16.6, z: -14.5 },
    detail:
      "Une personne s’est affaissée et ne réagit plus depuis 10 secondes. Il fait 35 degrés, un coup de chaleur est probable.",
    advice:
      "Envoyer les premiers secours et dégager l’accès de l’ambulance : entrée du parc, promenade, puis bord du grand bassin.",
    jobs: ["maitre-nageur"],
    confidence: 90,
  },
  orage: {
    title: "Orage en approche",
    cue: "Orage",
    group: "Eau",
    severity: "critique",
    zoneId: "grand-bassin",
    spot: { x: 10, z: -7.4 },
    detail:
      "Des éclairs sont visibles au large et se rapprochent. L’orage peut arriver dans 12 minutes.",
    advice:
      "Faire sortir tout le monde de l’eau et fermer les toboggans jusqu’à la fin de l’orage.",
    jobs: ["maitre-nageur"],
    confidence: 96,
    clears: ["grand-bassin", "toboggans", "bassin-enfants", "riviere"],
    closes: ["grand-bassin", "toboggans", "bassin-enfants", "riviere"],
    wide: "parc",
  },
  evacuation: {
    title: "Incendie en cuisine, évacuation de l’hôtel",
    cue: "Incendie et évacuation",
    group: "Accès et feu",
    severity: "critique",
    zoneId: "cuisine",
    spot: { x: -27, z: -23 },
    detail:
      "Le feu a pris en cuisine et la fumée gagne le restaurant. La sortie de secours du restaurant est bloquée par des cartons.",
    advice:
      "Évacuer l’hôtel par les portes principales vers la pelouse, couper le gaz et appeler la protection civile (14).",
    jobs: ["securite", "technicien"],
    confidence: 95,
    meet: { zoneId: "restaurant", spot: { x: -20, z: -6 } },
    closes: ["cuisine", "restaurant"],
    wide: "hotel",
  },
};

/** The dangers of the simulations page, with their timing assumptions in seconds. */
export type DrillKind = Extract<
  ScriptedKind,
  | "enfant-eau"
  | "nageur-immobile"
  | "malaise"
  | "chute"
  | "bagarre"
  | "enfant-perdu"
  | "fuite-chlore"
  | "orage"
  | "evacuation"
>;
export type DrillDef = {
  kind: DrillKind;
  /** With the AI: time for the camera to be sure. */
  sees: number;
  /** Without it: time before someone notices, then to find and warn the right person. */
  notices: number;
  warns: number;
  human: string;
};
export const DRILLS: readonly DrillDef[] = [
  {
    kind: "enfant-eau",
    sees: 3,
    notices: 45,
    warns: 25,
    human: "un parent s’en aperçoit après 45 secondes, puis appelle à l’aide",
  },
  {
    kind: "nageur-immobile",
    sees: 12,
    notices: 70,
    warns: 25,
    human: "un autre nageur s’en aperçoit après 1 min 10, puis va chercher de l’aide",
  },
  {
    kind: "malaise",
    sees: 10,
    notices: 80,
    warns: 35,
    human: "un voisin de transat croit la personne endormie pendant 1 min 20",
  },
  {
    kind: "chute",
    sees: 20,
    notices: 40,
    warns: 35,
    human: "un visiteur voit la personne au sol après 40 secondes, puis cherche un maître-nageur",
  },
  {
    kind: "bagarre",
    sees: 4,
    notices: 20,
    warns: 50,
    human: "un visiteur va prévenir la sécurité à l’entrée",
  },
  {
    kind: "enfant-perdu",
    sees: 12,
    notices: 240,
    warns: 60,
    human: "deux employés font le tour du parc pendant 5 minutes",
  },
  {
    kind: "fuite-chlore",
    sees: 5,
    notices: 120,
    warns: 45,
    human: "l’odeur est remarquée après 2 minutes",
  },
  {
    kind: "orage",
    sees: 10,
    notices: 180,
    warns: 60,
    human: "l’orage est remarqué au premier coup de tonnerre, 3 minutes plus tard",
  },
  {
    kind: "evacuation",
    sees: 8,
    notices: 75,
    warns: 30,
    human: "la fumée est vue en salle après 1 min 15 et 14 clients partent vers la sortie bloquée",
  },
];

export const SCRIPT_GROUPS = ["Eau", "Personnes", "Accès et feu", "Objets"] as const;

export const severityLabel: Record<Severity, string> = {
  critique: "Critique",
  urgent: "Urgent",
  surveiller: "À surveiller",
};
export const severityTone = { critique: "rose", urgent: "amber", surveiller: "blue" } as const;
export const severityRank: Record<Severity, number> = { critique: 0, urgent: 1, surveiller: 2 };

export type IncidentStatus = "ouverte" | "en-cours" | "sur-place" | "close";
export const statusLabel: Record<IncidentStatus, string> = {
  ouverte: "À traiter",
  "en-cours": "En cours",
  "sur-place": "Sur place",
  close: "Clôturée",
};

export type Incident = {
  id: string;
  kind: IncidentKind;
  severity: Severity;
  title: string;
  detail: string;
  advice: string;
  zoneId: ZoneId;
  spot: Vec;
  confidence: number | null;
  /** Minutes since midnight on the demo day. */
  at: number;
  status: IncidentStatus;
  jobs: Job[];
  /** The employee the alert is about (zone, absence, break). */
  subjectId?: string;
  responderId?: string;
  falseAlarm?: boolean;
  log: { at: number; text: string }[];
};

/** Alerts already closed when the demo starts, so the history has a past. */
export const PAST: readonly {
  day: string;
  time: string;
  title: string;
  zone: string;
  severity: Severity;
  outcome: string;
}[] = [
  {
    day: "Aujourd’hui",
    time: "13 h 52",
    title: "Employé hors de sa zone",
    zone: "Restaurant",
    severity: "surveiller",
    outcome: "Samia Belkacem, repartie après 1 min",
  },
  {
    day: "Aujourd’hui",
    time: "12 h 18",
    title: "Enfants qui courent sur sol mouillé",
    zone: "Bassin enfants",
    severity: "surveiller",
    outcome: "Rappel fait par Inès Saadi",
  },
  {
    day: "Aujourd’hui",
    time: "11 h 40",
    title: "Enfant seul près du grand bassin",
    zone: "Grand bassin",
    severity: "urgent",
    outcome: "Rendu à ses parents en 3 min",
  },
  {
    day: "Hier",
    time: "21 h 47",
    title: "Baignade après la fermeture",
    zone: "Piscine à courant",
    severity: "urgent",
    outcome: "Trois personnes raccompagnées",
  },
  {
    day: "Hier",
    time: "16 h 05",
    title: "Chute, la personne reste au sol",
    zone: "Toboggans",
    severity: "critique",
    outcome: "Premiers soins en 50 s, sans gravité",
  },
  {
    day: "Hier",
    time: "15 h 22",
    title: "Sac laissé sans surveillance",
    zone: "Entrée du parc",
    severity: "surveiller",
    outcome: "Fausse alerte",
  },
  {
    day: "Hier",
    time: "10 h 31",
    title: "Issue de secours bloquée",
    zone: "Restaurant",
    severity: "urgent",
    outcome: "Dégagée en 4 min",
  },
];

/** Alerts per day over the last seven days: critical, urgent, to watch. */
export const WEEK: readonly { label: string; long: string; values: [number, number, number] }[] = [
  { label: "Dim", long: "Dimanche 11", values: [0, 2, 5] },
  { label: "Lun", long: "Lundi 12", values: [1, 1, 3] },
  { label: "Mar", long: "Mardi 13", values: [0, 3, 4] },
  { label: "Mer", long: "Mercredi 14", values: [0, 1, 6] },
  { label: "Jeu", long: "Jeudi 15", values: [1, 4, 6] },
  { label: "Ven", long: "Vendredi 16", values: [1, 2, 4] },
  { label: "Sam", long: "Samedi 17", values: [0, 1, 2] },
];
