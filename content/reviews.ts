/**
 * Reviews source. Single swap point: `getReviews()`.
 *
 * DEV-ONLY SAMPLE DATA: every review below is invented and carries
 * `sample: true`. The UI shows a visible "Avis d’exemple" flag on each one.
 * To go live: replace SAMPLE_REVIEWS with real reviews (without `sample`),
 * or delete the array and return [] (the section then hides itself).
 */
export type Review = {
  id: string;
  author: string;
  origin?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  /** ISO month, e.g. "2026-08". */
  date: string;
  sample?: true;
};

const SAMPLE_REVIEWS: Review[] = [
  {
    id: "sample-1",
    author: "Karima B.",
    origin: "Alger",
    rating: 5,
    text: "Les enfants ne voulaient plus quitter le parc. Chambre propre, personnel aux petits soins.",
    date: "2026-08",
    sample: true,
  },
  {
    id: "sample-2",
    author: "Yanis M.",
    origin: "Tizi Ouzou",
    rating: 5,
    text: "Réveil face à la mer, petit-déjeuner sur la terrasse, puis toboggans. Le week-end idéal.",
    date: "2026-07",
    sample: true,
  },
  {
    id: "sample-3",
    author: "Samia L.",
    origin: "Sétif",
    rating: 4,
    text: "Très bon séjour en famille. La demande de réservation a été confirmée en quelques heures.",
    date: "2026-09",
    sample: true,
  },
];

export function getReviews(): Review[] {
  return SAMPLE_REVIEWS;
}

export const reviewsSection = {
  title: "Ce que disent nos hôtes",
  sampleFlag: "Avis d’exemple",
  ratingLabel: (n: number) => `Note : ${n} sur 5`,
} as const;
