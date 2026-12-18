/**
 * Single source of truth for every hotel fact: identity, contact, location,
 * hours, socials, prices and park features. Nothing else in the codebase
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
  name: "Aquahotel",
  locale: "fr-FR",
  url: resolveSiteUrl(),
  title: "Aquahotel – Hôtel et parc aquatique à Melbou, Béjaïa",
  description:
    "Hôtel avec parc aquatique à Melbou, sur la côte de Béjaïa. Demandez votre réservation en ligne ou vos billets pour la journée : l’hôtel confirme, vous payez à l’arrivée.",
  contact: {
    streetAddress: "Route de la Corniche, Melbou", // VERIFY
    postalCode: "06000", // VERIFY
    locality: "Melbou",
    region: "Béjaïa",
    country: "Algérie",
    countryCode: "DZ",
    phone: "+213 34 00 00 00", // VERIFY
    phoneHref: "tel:+21334000000", // VERIFY (keep in sync with phone)
    email: "contact@aquahotel.example", // VERIFY
    latitude,
    longitude,
    /** "Itinéraire" link: directions to the coordinates above. */
    mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
  },
  /** Machine-readable check-in / check-out (JSON-LD, FAQ). */
  times: {
    checkIn: "14:00", // VERIFY
    checkOut: "12:00", // VERIFY
  },
  hours: [
    { label: "Réception", value: "24 h/24, 7 j/7" }, // VERIFY
    { label: "Arrivée (check-in)", value: "à partir de 14 h" }, // VERIFY
    { label: "Départ (check-out)", value: "avant 12 h" }, // VERIFY
    { label: "Parc aquatique", value: "10 h – 18 h, en saison" }, // VERIFY
  ],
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
