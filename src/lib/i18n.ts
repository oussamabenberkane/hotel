export const locales = ["fr"] as const;
export type Locale = (typeof locales)[number];
export const isLocale = (value: string): value is Locale => value === "fr";

export const copy = {
  fr: {
    explore: "Découvrir Aqua Hotel",
    guest: "Expérience client",
    hotels: "Administration",
    find: "Trouver un séjour",
    eyebrow: "Votre séjour commence ici",
    place: "L’Algérie à portée de main",
    title1: "Partir ailleurs.",
    title2: "Se sentir chez soi.",
    intro: "Trouvez un lieu qui vous ressemble et profitez d’un séjour plus simple, de la découverte au départ.",
    search: "Où souhaitez-vous aller ?",
    browse: "Découvrir Aqua Hotel",
    first: "Pensé pour votre façon de voyager",
    places: "Des lieux qui ont du caractère",
    stories: "De beaux lieux. De belles histoires.",
    placesText: "De l’énergie des villes au calme du littoral, découvrez des séjours qui valent le voyage.",
    all: "Découvrir Aqua Hotel",
    arrival: "Une fois sur place",
    pocket: "Votre hôtel, dans votre poche.",
    pocketText: "Commandez un repas, demandez des serviettes ou contactez l’équipe. Profitez pleinement de chaque instant.",
    seeGuest: "Découvrir l’expérience client",
    team: "Pour les équipes qui vous accueillent",
    handled: "Chaque détail, bien orchestré.",
    teamText: "Une vue claire des demandes, commandes, messages et opérations quotidiennes.",
    tools: "Découvrir les outils hôteliers",
    preview: "Aperçu de votre séjour",
    routeSoon: "Cette expérience prend forme.",
    routeText: "Nous préparons une expérience simple et agréable pour votre prochain séjour.",
    back: "Retour à l’accueil",
  },
} as const;
