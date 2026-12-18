import { site } from "@/content/site";

/**
 * Rooms. Shaped like a future `rooms` DB table: slug is the stable key, and
 * `fromPrice` is a number in DZD so it can be formatted anywhere; the amounts
 * live in content/site.ts. TODO: names and descriptions are placeholders.
 */
export type Room = {
  slug: string;
  name: string;
  description: string;
  /** Max guests. */
  capacity: number;
  /** Placeholder, per night, in DZD. */
  fromPrice: number;
  features: string[];
  /** Path under /public, e.g. "/images/rooms/classique.jpg". Omit for a placeholder. */
  image?: string;
  imageLabel: string;
};

export const rooms: Room[] = [
  {
    slug: "classique",
    name: "Chambre Classique",
    description: "Lumineuse et calme, avec lit double, climatisation et salle d’eau privative.",
    capacity: 2,
    fromPrice: site.prices.rooms["classique"],
    features: ["Lit double", "Climatisation", "Wi-Fi"],
    image: "/images/rooms/classique.webp",
    imageLabel: "Chambre Classique",
  },
  {
    slug: "vue-mer",
    name: "Chambre Vue mer",
    description: "Un balcon face à la baie pour le petit-déjeuner les yeux sur l’horizon.",
    capacity: 3,
    fromPrice: site.prices.rooms["vue-mer"],
    features: ["Balcon", "Vue sur la baie", "Climatisation"],
    image: "/images/rooms/vue-mer.webp",
    imageLabel: "Chambre Vue mer",
  },
  {
    slug: "familiale",
    name: "Chambre Familiale",
    description:
      "Deux espaces de couchage et plus de place pour les valises, les bouées et les enfants.",
    capacity: 4,
    fromPrice: site.prices.rooms["familiale"],
    features: ["2 espaces couchage", "Coin salon", "Climatisation"],
    image: "/images/rooms/familiale.webp",
    imageLabel: "Chambre Familiale",
  },
  {
    slug: "suite",
    name: "Suite Terrasse",
    description: "Salon séparé et grande terrasse, à quelques pas des bassins du parc.",
    capacity: 4,
    fromPrice: site.prices.rooms["suite"],
    features: ["Salon séparé", "Grande terrasse", "Accès direct au parc"],
    image: "/images/rooms/suite.webp",
    imageLabel: "Suite Terrasse",
  },
];

export const roomsSection = {
  title: "Des chambres pensées pour se reposer entre deux plongeons",
  intro:
    "Choisissez le type de chambre qui vous convient : l’hôtel vous répond avec la disponibilité et le tarif exact.",
  priceNote: "Tarifs indicatifs par nuit. Le prix définitif est confirmé par l’hôtel.",
  perNight: "par nuit",
  from: "à partir de",
  capacityLabel: (n: number) => (n === 1 ? "1 personne" : `jusqu’à ${n} personnes`),
} as const;
