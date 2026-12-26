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
  group: "chambre" | "billet";
  what: string;
  when: string;
  from: number;
  to: number;
  /** Extra income expected, in DA. */
  gain: number;
  /** The facts that lead to the price, in the order they count. */
  reasons: string[];
  accept: string;
  keep: string;
  /** What the owner must know before accepting. */
  note?: string;
};

/** Every figure below is invented, but each gain can be recomputed from its own sentences. */
export const PRICE_ADVICE: readonly PriceAdvice[] = [
  {
    id: "suite",
    group: "chambre",
    what: "Suite, à partir de 3 nuits",
    when: "Du lundi 19 au jeudi 22",
    from: 29000,
    to: 25500,
    gain: 204000,
    reasons: [
      "6 clients partent dimanche : 3 suites se libèrent en même temps.",
      "Aucune demande reçue pour ces 4 nuits.",
      "La semaine est calme, avec un hôtel rempli entre 80 et 88 %.",
    ],
    accept: "2 suites sur 3 louées pendant 4 nuits, soit 204 000 DA.",
    keep: "Les 3 suites risquent de rester vides toute la semaine.",
  },
  {
    id: "vue-mer",
    group: "chambre",
    what: "Chambre vue mer",
    when: "Nuits du vendredi 23 et du samedi 24",
    from: 16500,
    to: 18500,
    gain: 32000,
    reasons: [
      "16 clients partent vendredi matin : 8 chambres vue mer se libèrent.",
      "11 demandes sont déjà arrivées pour ces 8 chambres.",
      "Le week-end sera chaud, avec 34 puis 35 degrés, et l’hôtel presque complet.",
    ],
    accept: "Même si 3 demandes renoncent, les 8 chambres se louent 2 nuits à 2 000 DA de plus.",
    keep: "Les 8 chambres se louent aussi, mais moins cher, et vous refusez 3 demandes.",
  },
  {
    id: "billet-mercredi",
    group: "billet",
    what: "Billet adulte",
    when: "Mercredi 21",
    from: 1500,
    to: 1200,
    gain: 21000,
    reasons: [
      "16 clients de l’hôtel partent mercredi matin : 16 entrées gratuites de moins, donc 16 places de plus à vendre.",
      "Vent fort et 26 degrés : 94 visiteurs attendus pour 250 places.",
      "Mercredi est le jour le plus calme de la semaine.",
    ],
    accept: "80 adultes au lieu de 50 : 96 000 DA au lieu de 75 000.",
    keep: "156 places restent vides.",
  },
  {
    id: "billet-samedi",
    group: "billet",
    what: "Billet adulte",
    when: "Samedi 24",
    from: 1500,
    to: 1800,
    gain: 33000,
    reasons: [
      "L’hôtel est complet samedi : 90 de ses clients entrent gratuitement au parc.",
      "Il reste donc 160 places à vendre, pour 172 visiteurs attendus.",
      "35 degrés un samedi : les familles viendront même à ce prix.",
    ],
    accept: "110 adultes paient 300 DA de plus, et l’entrée reste fluide.",
    keep: "12 visiteurs sont refusés à l’entrée après avoir fait la route.",
  },
  {
    id: "billet-famille",
    group: "billet",
    what: "Billet famille (2 adultes + 2 enfants)",
    when: "Lundi 19 et mardi 20",
    from: 4500,
    to: 3900,
    gain: 28800,
    reasons: [
      "14 clients de l’hôtel partent lundi : autant d’entrées gratuites en moins.",
      "92 places vides sont prévues lundi et 129 mardi.",
      "En début de semaine, les familles choisissent surtout selon le prix.",
    ],
    accept: "42 familles au lieu de 30 sur les deux jours : 48 visiteurs de plus.",
    keep: "221 places restent vides sur les deux jours.",
  },
  {
    id: "billet-groupe",
    group: "billet",
    what: "Billet enfant en groupe, dès 20 enfants",
    when: "Jeudi 22",
    from: 1000,
    to: 800,
    gain: 48000,
    reasons: [
      "172 visiteurs attendus jeudi : il reste 78 places.",
      "7 clients de l’hôtel partent ce matin-là, ce qui libère encore des places.",
      "Ce sont les vacances : les colonies et les associations cherchent des sorties en semaine.",
    ],
    accept: "2 groupes de 30 enfants, soit 60 entrées à 800 DA.",
    keep: "Ces groupes choisissent une autre sortie.",
    note: "Prévoyez un maître-nageur de plus au bassin enfants ce jour-là.",
  },
  {
    id: "billet-15h",
    group: "billet",
    what: "Billet adulte après 15 h",
    when: "Du lundi 19 au jeudi 22",
    from: 1500,
    to: 900,
    gain: 54000,
    reasons: [
      "Vers 15 h, 4 visiteurs sur 10 sont déjà partis : leurs places peuvent être revendues.",
      "Le parc reste ouvert 4 heures de plus, jusqu’à 19 h.",
      "Au prix plein, presque personne n’achète de billet après 15 h.",
    ],
    accept: "15 billets de plus par jour pendant 4 jours, soit 60 billets.",
    keep: "Les places libérées l’après-midi restent vides.",
    note: "Il faudra d’abord ajouter le choix de l’heure au formulaire de billets.",
  },
];
export const TOTAL_GAIN = PRICE_ADVICE.reduce((n, p) => n + p.gain, 0);

/** Hotel revenue per night in thousands of DA: with today's prices, then with the advice applied. */
export const REVENUE: readonly { label: string; long: string; values: [number, number] }[] = [
  { label: "Dim", long: "Dimanche 18", values: [742, 742] },
  { label: "Lun", long: "Lundi 19", values: [655, 706] },
  { label: "Mar", long: "Mardi 20", values: [631, 682] },
  { label: "Mer", long: "Mercredi 21", values: [624, 675] },
  { label: "Jeu", long: "Jeudi 22", values: [698, 749] },
  { label: "Ven", long: "Vendredi 23", values: [788, 804] },
  { label: "Sam", long: "Samedi 24", values: [812, 828] },
];

/** The same for park tickets, per day. */
export const TICKET_REVENUE: readonly { label: string; long: string; values: [number, number] }[] =
  [
    { label: "Dim", long: "Dimanche 18", values: [188, 188] },
    { label: "Lun", long: "Lundi 19", values: [128, 156] },
    { label: "Mar", long: "Mardi 20", values: [96, 124] },
    { label: "Mer", long: "Mercredi 21", values: [92, 127] },
    { label: "Jeu", long: "Jeudi 22", values: [139, 201] },
    { label: "Ven", long: "Vendredi 23", values: [205, 205] },
    { label: "Sam", long: "Samedi 24", values: [216, 249] },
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
