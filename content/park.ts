/** Aquatic park copy and day-pass data. TODO: placeholder prices, in DZD. */
export type DayPass = {
  id: "adult" | "child" | "family";
  label: string;
  detail: string;
  price: number;
};

export const park = {
  title: "Un parc aquatique à deux pas de la chambre",
  intro:
    "Toboggans, bassin pour enfants, piscine à courant et transats : le parc est inclus pour tous nos hôtes, et ouvert au public avec un billet journée.",
  image: "/images/park.webp",
  imageLabel: "Photo : le parc aquatique",
  guests: {
    title: "Inclus pour les hôtes",
    items: [
      "Accès illimité pendant tout votre séjour",
      "Serviettes et casiers à disposition",
      "Entrée prioritaire le matin",
    ],
  },
  public: {
    title: "Billets à la journée",
    intro: "Pas besoin de dormir à l’hôtel pour profiter du parc.",
    priceNote: "Tarifs indicatifs, à confirmer.",
  },
  passes: [
    { id: "adult", label: "Adulte", detail: "dès 12 ans", price: 1500 },
    { id: "child", label: "Enfant", detail: "de 3 à 11 ans", price: 1000 },
    { id: "family", label: "Famille", detail: "2 adultes + 2 enfants", price: 4500 },
  ] satisfies DayPass[],
  activities: ["Toboggans", "Bassin enfants", "Piscine à courant", "Transats et ombrages"],
} as const;

export const ticketsPage = {
  title: "Billets parc aquatique",
  // TODO: day-pass purchase flow is out of scope for v1.
  body: "La vente de billets en ligne arrive bientôt. En attendant, contactez la réception pour réserver vos entrées à la journée.",
  back: "Retour à l’accueil",
} as const;
