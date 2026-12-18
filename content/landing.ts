/**
 * Copy for the landing page sections added in the night redesign: the three
 * ways to stay, how a request works, the park highlights and the closing call.
 * Prices are not stored here: they come from the catalog so they stay current.
 */

export type Stay = {
  id: string;
  title: string;
  text: string;
  image: string;
  alt: string;
  /** Where the tile leads. */
  href: string;
  cta: string;
  /** Which price to show under the tile. */
  price: { kind: "room"; slug: string } | { kind: "dayPass" };
};

export const staysSection = {
  title: "Comment voulez-vous profiter de Melbou ?",
  intro: "Dites-nous ce que vous cherchez : chaque envie mène à la bonne demande.",
  fromRoom: "à partir de",
  perNight: "par nuit",
  fromPass: "le billet adulte",
} as const;

export const stays: Stay[] = [
  {
    id: "duo",
    title: "Un week-end à deux",
    text: "Une chambre vue mer, le petit-déjeuner sur le balcon et le dîner sur la terrasse au coucher du soleil.",
    image: "/images/gallery/terrasse.webp",
    alt: "Tables dressées sur la terrasse du restaurant au coucher du soleil",
    href: "/reservation?room=vue-mer",
    cta: "Demander une chambre vue mer",
    price: { kind: "room", slug: "vue-mer" },
  },
  {
    id: "famille",
    title: "Des vacances en famille",
    text: "Une chambre pour quatre, le bassin des enfants et les toboggans à quelques pas.",
    image: "/images/gallery/enfants.webp",
    alt: "Enfants qui jouent dans le bassin du parc aquatique",
    href: "/reservation?room=familiale",
    cta: "Demander une chambre familiale",
    price: { kind: "room", slug: "familiale" },
  },
  {
    id: "parc",
    title: "Une journée au parc",
    text: "Pas besoin de dormir à l’hôtel : toboggans, piscine à courant et transats avec un billet journée.",
    image: "/images/gallery/toboggans.webp",
    alt: "Les toboggans du parc aquatique",
    href: "/billets",
    cta: "Demander des billets",
    price: { kind: "dayPass" },
  },
];

export const howSection = {
  title: "Réservez sans payer en ligne",
  intro: "Une demande, une confirmation, un paiement à l’arrivée. Rien n’est débité avant.",
} as const;

export const steps = [
  {
    title: "Vous envoyez une demande",
    text: "Indiquez vos dates (ou votre jour de visite), le nombre de personnes et vos coordonnées.",
  },
  {
    title: "L’hôtel vous répond",
    text: "La réception vérifie ses disponibilités, puis confirme votre demande avec le tarif exact.",
  },
  {
    title: "Vous réglez à l’arrivée",
    text: "Le paiement se fait sur place, à la réception. Aucun paiement n’est demandé en ligne.",
  },
] as const;

/** Photos for the park highlight, in display order. */
export const parkShowcase = {
  label: "Photos du parc aquatique",
  counter: (i: number, n: number) => `Photo ${i} sur ${n}`,
  previous: "Photo précédente",
  next: "Photo suivante",
  goTo: (i: number) => `Voir la photo ${i}`,
  slides: [
    {
      src: "/images/park.webp",
      alt: "Des familles en bouée sur la piscine à courant, face aux toboggans",
      caption: "La piscine à courant et les toboggans",
    },
    {
      src: "/images/gallery/toboggans.webp",
      alt: "Les toboggans du parc aquatique",
      caption: "Les toboggans",
    },
    {
      src: "/images/gallery/piscine.webp",
      alt: "Piscine à courant du parc",
      caption: "La piscine à courant",
    },
    {
      src: "/images/gallery/enfants.webp",
      alt: "Bassin pour enfants",
      caption: "Le bassin des enfants",
    },
  ],
  facts: {
    attractions: "attractions",
    guests: "pour les hôtes",
    guestsValue: "Inclus",
    from: "dès",
    fromLabel: "le billet journée",
  },
} as const;

export const closing = {
  title: "Dites-nous quand vous venez.",
  text: "Une chambre pour la nuit ou un billet pour la journée : l’hôtel vous répond avec la disponibilité et le tarif.",
  image: "/images/gallery/baie.webp",
  alt: "La baie de Melbou au coucher du soleil",
} as const;
