/**
 * Reviews source. Single swap point: `getReviews()`.
 *
 * Add genuine reviews to REAL_REVIEWS. The sample reviews are invented
 * (`sample: true`, shown with an "Avis d’exemple" flag) and render only when
 * SHOW_SAMPLE_REVIEWS=true (when unset: shown in development, never in
 * production) and no real review exists. With nothing to show, the section and
 * its nav link are hidden.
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

/** Genuine guest reviews. Empty until the hotel supplies some. */
const REAL_REVIEWS: Review[] = [];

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

function showSamples(): boolean {
  const flag = process.env.SHOW_SAMPLE_REVIEWS?.trim().toLowerCase();
  if (flag) return flag === "true";
  return process.env.NODE_ENV !== "production";
}

export function getReviews(): Review[] {
  if (REAL_REVIEWS.length > 0) return REAL_REVIEWS;
  return showSamples() ? SAMPLE_REVIEWS : [];
}

export const reviewsSection = {
  title: "Ce que disent nos hôtes",
  sampleFlag: "Avis d’exemple",
  ratingLabel: (n: number) => `Note : ${n} sur 5`,
} as const;
