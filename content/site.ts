/**
 * Single source of truth for every hotel fact: identity, contact, location,
 * reception hours, socials, prices and park features. Nothing else in the codebase
 * should hard-code these.
 *
 * Every value marked `// VERIFY` is unconfirmed placeholder data. The
 * production build (`scripts/check-site.mjs`) fails while any value here still
 * contains "example" or "00 00 00". Keep this file free of imports so that
 * script can load it directly.
 */

/**
 * Public base URL. NEXT_PUBLIC_SITE_URL wins; on Vercel, the production
 * domain is the fallback. localhost only ever applies to local development
 * (the production build check rejects it).
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

// VERIFY: approximate Melbou coordinates, replace with the hotel's exact position.
const latitude = 36.6406;
const longitude = 5.3569;

export const site = {
  name: "Dreamworld",
  locale: "fr-FR",
  url: resolveSiteUrl(),
  title: "Dreamworld – Hôtel et parc aquatique à Melbou, Béjaïa",
  description:
    "Hôtel avec parc aquatique à Melbou, sur la côte de Béjaïa. Demandez votre réservation en ligne ou vos billets pour la journée : l’hôtel confirme, vous payez à l’arrivée.",
  contact: {
    streetAddress: "Route de la Corniche, Melbou", // VERIFY
    postalCode: "06000", // VERIFY
    locality: "Melbou",
    region: "Béjaïa",
    country: "Algérie",
    countryCode: "DZ",
    phone: "+213 54 96 97 53",
    phoneHref: "tel:+21354969753", // keep in sync with phone
    email: "oussamabenberkane.pro@gmail.com",
    latitude,
    longitude,
    /** "Itinéraire" link: directions to the coordinates above. */
    mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
  },
  /**
   * Reception hours: the only hour that is not a setting. Check-in/out times, park hours and
   * season come from hotel_settings (owner-editable), see lib/hours.ts and lib/domain/settings.ts.
   */
  receptionHours: "24 h/24, 7 j/7", // VERIFY
  /** Social profiles. A network renders only when `href` is a non-empty URL. */
  social: [
    { label: "Facebook", href: "" }, // VERIFY
    { label: "Instagram", href: "" }, // VERIFY
    { label: "TikTok", href: "" }, // VERIFY
  ],
  /** All amounts in DZD. */
  prices: {
    /** Per night, "from" price, keyed by room slug (see content/rooms.ts). */
    rooms: {
      classique: 12000, // VERIFY
      "vue-mer": 16500, // VERIFY
      familiale: 21000, // VERIFY
      suite: 29000, // VERIFY
    },
    /** Day passes, keyed by pass id (see content/park.ts). */
    dayPasses: {
      adult: 1500, // VERIFY
      child: 1000, // VERIFY
      family: 4500, // VERIFY
    },
  },
  parkFeatures: {
    // VERIFY: the actual attractions on site.
    activities: ["Toboggans", "Bassin enfants", "Piscine à courant", "Transats et ombrages"],
    // VERIFY: what is really included for hotel guests.
    includedForGuests: [
      "Accès illimité pendant tout votre séjour",
      "Serviettes et casiers à disposition",
      "Entrée prioritaire le matin",
    ],
  },
} as const;

export const ctas = {
  primary: "Demander une réservation",
  secondary: "Demander des billets",
  roomRequest: "Demander cette chambre",
} as const;

/** Full anchor list. Use `getNav()` (lib/nav.ts) to render: it hides empty sections. */
export const nav = [
  { label: "Chambres", href: "#chambres" },
  { label: "Parc aquatique", href: "#parc" },
  { label: "Services", href: "#services" },
  { label: "Galerie", href: "#galerie" },
  { label: "Avis", href: "#avis" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
] as const;

export type NavItem = { label: string; href: string };

/** Where the hotel site lives. The root page is the hotel/park chooser (see `destinations`). */
export const HOTEL_HOME = "/hotel";

/** The water park runs as its own site. */
export const PARK_URL = "https://aquaparc.vercel.app";

/** The two sides of the entry page. The park is a separate site, so its link leaves this one. */
export const destinations = {
  title: "Que souhaitez-vous découvrir ?",
  hotel: {
    name: "L’hôtel",
    text: "Dormir face à la Méditerranée. Chambres, restaurant et spa.",
    cta: "Voir l’hôtel",
    href: HOTEL_HOME,
    external: false,
    image: "/images/hero.webp",
    imageAlt: "L’hôtel Dreamworld au coucher du soleil, au bord de la mer",
  },
  park: {
    name: "Le parc aquatique",
    text: "Nager toute la journée. Toboggans, piscine à courant et bassin pour les enfants.",
    cta: "Aller au parc",
    href: PARK_URL,
    external: true,
    image: "/images/park.webp",
    imageAlt: "Une famille sur des bouées dans la rivière du parc aquatique, face aux toboggans",
  },
} as const;

export const hero = {
  title: "Dormez au bord de la Méditerranée, nagez toute la journée.",
  subline:
    "Un hôtel à Melbou avec son propre parc aquatique : inclus pour nos hôtes, ouvert à tous en billet journée.",
  image: "/images/hero.webp",
  imageLabel: "Photo principale : l’hôtel et ses bassins",
  bar: {
    checkIn: "Arrivée",
    checkOut: "Départ",
    adults: "Adultes",
    children: "Enfants",
    submit: "Demander une réservation",
    hint: "Sans paiement en ligne : l’hôtel confirme, vous réglez à l’arrivée.",
  },
} as const;

export const legal = {
  mentions: {
    slug: "mentions-legales",
    title: "Mentions légales",
  },
  privacy: {
    slug: "confidentialite",
    title: "Politique de confidentialité",
  },
} as const;

export const footer = {
  blurb: "Hôtel et parc aquatique à Melbou, sur la côte de Béjaïa.",
  rights: "Tous droits réservés.",
} as const;
