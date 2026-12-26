/** Invented figures behind the forecast and advice screens. */

export const PARK_CAPACITY = 250;

export type ForecastDay = {
  label: string;
  long: string;
  weather: string;
  temperature: number;
  visitors: number;
  occupancy: number;
  arrivals: number;
};

export const FORECAST: readonly ForecastDay[] = [
  {
    label: "Dim 18",
    long: "Dimanche 18 juillet",
    weather: "Soleil",
    temperature: 33,
    visitors: 226,
    occupancy: 92,
    arrivals: 9,
  },
  {
    label: "Lun 19",
    long: "Lundi 19 juillet",
    weather: "Soleil",
    temperature: 31,
    visitors: 158,
    occupancy: 84,
    arrivals: 6,
  },
  {
    label: "Mar 20",
    long: "Mardi 20 juillet",
    weather: "Nuages",
    temperature: 28,
    visitors: 121,
    occupancy: 81,
    arrivals: 5,
  },
  {
    label: "Mer 21",
    long: "Mercredi 21 juillet",
    weather: "Vent fort",
    temperature: 26,
    visitors: 94,
    occupancy: 80,
    arrivals: 4,
  },
  {
    label: "Jeu 22",
    long: "Jeudi 22 juillet",
    weather: "Soleil",
    temperature: 30,
    visitors: 172,
    occupancy: 88,
    arrivals: 11,
  },
  {
    label: "Ven 23",
    long: "Vendredi 23 juillet",
    weather: "Soleil",
    temperature: 34,
    visitors: 249,
    occupancy: 97,
    arrivals: 14,
  },
  {
    label: "Sam 24",
    long: "Samedi 24 juillet",
    weather: "Soleil",
    temperature: 35,
    visitors: 262,
    occupancy: 100,
    arrivals: 12,
  },
];

/** Staff to plan, from the forecast. Same lifeguard rule as the live view, shared over the pools. */
export function staffNeeds(day: ForecastDay) {
  return {
    guards: Math.max(4, Math.ceil(day.visitors / 38)),
    cashiers: day.visitors > 200 ? 2 : 1,
    security: day.visitors > 220 ? 3 : 2,
    housekeeping: Math.ceil((day.occupancy / 100) * 5),
    service: Math.ceil((day.occupancy / 100) * 4),
  };
}
export const STAFF_ROWS = [
  { key: "guards", label: "Maîtres-nageurs", planned: 6 },
  { key: "cashiers", label: "Caisse du parc", planned: 1 },
  { key: "security", label: "Sécurité", planned: 2 },
  { key: "housekeeping", label: "Étages", planned: 4 },
  { key: "service", label: "Salle et cuisine", planned: 4 },
] as const;

export type PriceAdvice = {
  id: string;
  what: string;
  when: string;
  from: number;
  to: number;
  gain: number;
  why: string;
};
export const PRICE_ADVICE: readonly PriceAdvice[] = [
  {
    id: "vue-mer",
    what: "Chambre vue mer",
    when: "Vendredi 23 et samedi 24",
    from: 16500,
    to: 18500,
    gain: 32000,
    why: "Il reste 2 chambres sur 16 et les demandes continuent d’arriver.",
  },
  {
    id: "billet-mercredi",
    what: "Billet adulte",
    when: "Mercredi 21",
    from: 1500,
    to: 1200,
    gain: 21000,
    why: "Vent annoncé, parc rempli à 38 %. Un prix plus bas attire les familles de Melbou.",
  },
  {
    id: "suite",
    what: "Suite, à partir de 3 nuits",
    when: "Du 19 au 22",
    from: 29000,
    to: 25500,
    gain: 51000,
    why: "Trois suites sont vides quatre nuits de suite.",
  },
];

/** Hotel revenue per night in thousands of DA: with today's prices, then with the advice applied. */
export const REVENUE: readonly { label: string; long: string; values: [number, number] }[] = [
  { label: "Dim", long: "Dimanche 18", values: [742, 742] },
  { label: "Lun", long: "Lundi 19", values: [655, 706] },
  { label: "Mar", long: "Mardi 20", values: [631, 682] },
  { label: "Mer", long: "Mercredi 21", values: [624, 675] },
  { label: "Jeu", long: "Jeudi 22", values: [698, 749] },
  { label: "Ven", long: "Vendredi 23", values: [788, 820] },
  { label: "Sam", long: "Samedi 24", values: [812, 844] },
];

export const SPENDING_ALERTS = [
  {
    id: "eau",
    title: "Eau : 31 % de plus que la semaine dernière",
    why: "La hausse vient de la nuit, entre 2 h et 5 h. Une fuite sur la piscine à courant est probable.",
  },
  {
    id: "poisson",
    title: "Poisson : même fournisseur, prix en hausse de 18 %",
    why: "Deux factures de juillet dépassent le tarif convenu en juin.",
  },
] as const;

export type CleaningRoom = {
  room: string;
  type: string;
  arrival: string | null;
  minutes: number;
  who: string;
  why: string;
};
export const CLEANING: readonly CleaningRoom[] = [
  {
    room: "204",
    type: "Vue mer",
    arrival: "15 h 00",
    minutes: 25,
    who: "Samia Belkacem",
    why: "Arrivée la plus proche, au même étage qu’elle",
  },
  {
    room: "207",
    type: "Familiale",
    arrival: "15 h 30",
    minutes: 35,
    who: "Lilia Haddad",
    why: "Deux lits d’appoint à préparer",
  },
  {
    room: "112",
    type: "Classique",
    arrival: "16 h 00",
    minutes: 22,
    who: "Samia Belkacem",
    why: "Juste après la 204, par l’escalier de service",
  },
  {
    room: "301",
    type: "Suite",
    arrival: "17 h 30",
    minutes: 45,
    who: "Lilia Haddad",
    why: "Client régulier, contrôle demandé",
  },
  {
    room: "109",
    type: "Classique",
    arrival: null,
    minutes: 22,
    who: "Samia Belkacem",
    why: "Aucune arrivée aujourd’hui, peut attendre",
  },
];

export type Machine = {
  id: string;
  name: string;
  place: string;
  health: number;
  sign: string;
  advice: string;
  due: string;
  tone: "rose" | "amber" | "green";
};
export const MACHINES: readonly Machine[] = [
  {
    id: "pompe-2",
    name: "Pompe de filtration 2",
    place: "Piscine à courant",
    health: 38,
    sign: "Vibrations deux fois plus fortes depuis 4 jours",
    advice: "Changer le roulement avant vendredi, jour de forte affluence.",
    due: "Panne probable sous 6 jours",
    tone: "rose",
  },
  {
    id: "chlore",
    name: "Doseur de chlore",
    place: "Bassin enfants",
    health: 61,
    sign: "Le chlore descend plus vite l’après-midi",
    advice: "Nettoyer la sonde et refaire l’étalonnage.",
    due: "À voir cette semaine",
    tone: "amber",
  },
  {
    id: "clim-3",
    name: "Climatisation, 3e étage",
    place: "Hôtel",
    health: 67,
    sign: "Consommation en hausse de 14 %",
    advice: "Nettoyer les filtres.",
    due: "À voir cette semaine",
    tone: "amber",
  },
  {
    id: "toboggan-b",
    name: "Toboggan bleu",
    place: "Toboggans",
    health: 92,
    sign: "Débit d’eau normal",
    advice: "Contrôle habituel le 1er août.",
    due: "Rien à signaler",
    tone: "green",
  },
  {
    id: "ascenseur",
    name: "Ascenseur",
    place: "Hôtel",
    health: 95,
    sign: "Temps de fermeture stable",
    advice: "Contrôle habituel en septembre.",
    due: "Rien à signaler",
    tone: "green",
  },
];
/** Vibration of pump 2 against its normal level, mm/s. */
export const VIBRATION: readonly { label: string; long: string; values: [number, number] }[] = [
  { label: "Sam 10", long: "Samedi 10", values: [2.1, 2.2] },
  { label: "Dim 11", long: "Dimanche 11", values: [2.2, 2.2] },
  { label: "Lun 12", long: "Lundi 12", values: [2.1, 2.2] },
  { label: "Mar 13", long: "Mardi 13", values: [2.4, 2.2] },
  { label: "Mer 14", long: "Mercredi 14", values: [3.1, 2.2] },
  { label: "Jeu 15", long: "Jeudi 15", values: [3.8, 2.2] },
  { label: "Ven 16", long: "Vendredi 16", values: [4.3, 2.2] },
  { label: "Sam 17", long: "Samedi 17", values: [4.7, 2.2] },
];

/** Share of happy guests by subject, over 128 invented comments. */
export const SATISFACTION: readonly {
  label: string;
  long: string;
  values: [number];
  count: number;
}[] = [
  { label: "Accueil", long: "Accueil", values: [94], count: 41 },
  { label: "Bassins", long: "Bassins", values: [91], count: 52 },
  { label: "Propreté", long: "Propreté des chambres", values: [86], count: 37 },
  { label: "Restaurant", long: "Restaurant", values: [72], count: 33 },
  { label: "Attente", long: "Attente aux toboggans", values: [54], count: 29 },
];
export const COMPLAINTS = [
  {
    theme: "Attente aux toboggans",
    count: 13,
    summary: "Plus de 20 minutes d’attente entre 14 h et 16 h.",
    advice: "Ouvrir la deuxième file dès 13 h 30 le week-end.",
  },
  {
    theme: "Service lent au restaurant",
    count: 9,
    summary: "Les plats arrivent tard après 13 h.",
    advice: "Avancer l’arrivée du second serveur à 12 h 30.",
  },
  {
    theme: "Eau chaude le matin",
    count: 4,
    summary: "Quatre clients du 3e étage ont manqué d’eau chaude vers 8 h.",
    advice: "Faire vérifier le ballon du 3e étage.",
  },
] as const;
