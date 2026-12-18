/** Services (restaurant, spa, événements). TODO: placeholder copy. */
export type Service = {
  slug: string;
  name: string;
  description: string;
  details: string[];
  image?: string;
  imageLabel: string;
  /** Shape of the image mask, see ImageSlot. */
  shape: "arch" | "pill" | "round";
};

export const services: Service[] = [
  {
    slug: "restaurant",
    name: "Restaurant",
    description:
      "Poisson du jour, cuisine kabyle et plats de saison, servis en salle ou sur la terrasse.",
    details: ["Petit-déjeuner buffet", "Déjeuner et dîner", "Menu enfant"],
    image: "/images/services/restaurant.webp",
    imageLabel: "Photo : restaurant",
    shape: "arch",
  },
  {
    slug: "spa",
    name: "Spa",
    description: "Hammam, massages et soins du visage pour se remettre d’une journée de soleil.",
    details: ["Hammam", "Massages", "Soins sur rendez-vous"],
    image: "/images/services/spa.webp",
    imageLabel: "Photo : spa",
    shape: "pill",
  },
  {
    slug: "evenements",
    name: "Événements",
    description:
      "Mariages, séminaires, fêtes de famille : salle, terrasse et parc peuvent être privatisés.",
    details: ["Salle de réception", "Terrasse sur la baie", "Devis sur demande"],
    image: "/images/services/evenements.webp",
    imageLabel: "Photo : événements",
    shape: "round",
  },
];

export const servicesSection = {
  title: "Tout ce qu’il faut sur place",
  intro: "Mangez, détendez-vous, fêtez : sans quitter l’hôtel.",
} as const;
