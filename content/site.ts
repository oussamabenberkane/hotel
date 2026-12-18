/**
 * Site-wide copy and facts. Every value marked TODO is a placeholder to be
 * replaced with real hotel information before launch.
 */

export const site = {
  name: "Aquahotel",
  locale: "fr-FR",
  /** Base URL, overridden by NEXT_PUBLIC_SITE_URL in production. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  title: "Aquahotel – Hôtel et parc aquatique à Melbou, Béjaïa",
  description:
    "Hôtel avec parc aquatique à Melbou, sur la côte de Béjaïa. Demandez votre réservation en ligne, paiement sur place, ou réservez vos billets pour la journée.",
  contact: {
    // TODO: real address, phone and email.
    streetAddress: "Route de la Corniche, Melbou",
    postalCode: "06000",
    locality: "Melbou",
    region: "Béjaïa",
    country: "Algérie",
    countryCode: "DZ",
    phone: "+213 34 00 00 00",
    phoneHref: "tel:+21334000000",
    email: "contact@aquahotel.example",
    // TODO: replace with the hotel's real coordinates (approximate Melbou).
    latitude: 36.6406,
    longitude: 5.3569,
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Melbou%2C%20B%C3%A9ja%C3%AFa",
  },
  hours: [
    { label: "Réception", value: "24 h/24, 7 j/7" },
    { label: "Arrivée (check-in)", value: "à partir de 14 h" },
    { label: "Départ (check-out)", value: "avant 12 h" },
    { label: "Parc aquatique", value: "10 h – 18 h, en saison" },
  ],
  social: [
    // TODO: real profile URLs. Entries with href "#" render as disabled placeholders.
    { label: "Facebook", href: "#" },
    { label: "Instagram", href: "#" },
    { label: "TikTok", href: "#" },
  ],
} as const;

export const ctas = {
  primary: "Demander une réservation",
  secondary: "Billets parc aquatique",
  roomRequest: "Demander cette chambre",
} as const;

export const nav = [
  { label: "Chambres", href: "#chambres" },
  { label: "Parc aquatique", href: "#parc" },
  { label: "Services", href: "#services" },
  { label: "Galerie", href: "#galerie" },
  { label: "Avis", href: "#avis" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
] as const;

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
