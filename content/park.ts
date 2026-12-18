import { site } from "@/content/site";

/** Aquatic park copy and day-pass labels. Prices and features live in content/site.ts. */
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
    items: site.parkFeatures.includedForGuests,
  },
  public: {
    title: "Billets à la journée",
    intro:
      "Pas besoin de dormir à l’hôtel pour profiter du parc. Envoyez une demande : l’hôtel confirme, vous payez à l’arrivée.",
    priceNote: "Tarifs par personne, confirmés par l’hôtel. Paiement à l’arrivée.",
  },
  passes: [
    { id: "adult", label: "Adulte", detail: "dès 12 ans", price: site.prices.dayPasses.adult },
    { id: "child", label: "Enfant", detail: "de 3 à 11 ans", price: site.prices.dayPasses.child },
    {
      id: "family",
      label: "Famille",
      detail: "2 adultes + 2 enfants",
      price: site.prices.dayPasses.family,
    },
  ] satisfies DayPass[],
  activities: site.parkFeatures.activities,
} as const;

export const ticketsPage = {
  meta: {
    title: "Demander des billets journée",
    description:
      "Demandez vos billets journée pour le parc aquatique de Dreamworld à Melbou. L’hôtel confirme, vous payez à l’arrivée.",
  },
  title: "Billets parc aquatique",
  intro:
    "Choisissez votre jour de visite et le nombre de personnes : l’hôtel confirme selon la capacité du parc, et vous réglez à l’arrivée. Aucun paiement en ligne.",
  back: "Retour à l’accueil",
  priceTitle: "Tarifs",
  familyNote:
    "Le tarif famille s’applique à 2 adultes + 2 enfants ; sinon, le prix est par personne.",
  form: {
    fields: {
      fullName: { label: "Nom complet", placeholder: "Prénom et nom" },
      email: { label: "E-mail", placeholder: "vous@exemple.com" },
      phone: { label: "Téléphone", placeholder: "0555 00 00 00" },
      visitDate: { label: "Date de visite" },
      adults: { label: "Adultes (dès 12 ans)" },
      children: { label: "Enfants (3 à 11 ans)" },
      message: {
        label: "Message",
        optional: "(facultatif)",
        placeholder: "Une question, un groupe, une demande particulière…",
      },
    },
    estimate: "Total estimé",
    estimateNote: "À confirmer par l’hôtel, payable à l’arrivée.",
    submit: "Envoyer ma demande",
    submitting: "Envoi en cours…",
    fixErrors: "Corrigez les champs signalés ci-dessous, puis renvoyez votre demande.",
    genericError:
      "Votre demande n’a pas pu être envoyée. Vos informations sont conservées : réessayez dans un instant ou appelez la réception.",
    rateLimited:
      "Vous avez envoyé plusieurs demandes en peu de temps. Réessayez dans une heure ou appelez la réception.",
    unavailable:
      "Le service de demande est momentanément indisponible. Appelez la réception pour réserver vos billets.",
    outOfSeason:
      "Le parc est fermé à cette date. Choisissez un jour pendant la saison d’ouverture.",
    season: (open: string, close: string) => `Le parc est ouvert du ${open} au ${close}.`,
    success: {
      title: "Demande envoyée",
      body: "Merci ! L’hôtel revient vers vous pour confirmer votre visite. Aucun paiement n’est demandé avant votre arrivée.",
      reference: "Référence",
      link: {
        title: "Votre billet",
        body: "Ce lien personnel affiche l’état de votre demande, puis votre QR code une fois confirmée. Gardez-le : il vous est aussi envoyé par e-mail.",
        open: "Voir mon billet",
        copy: "Copier le lien",
        copied: "Lien copié",
      },
      newRequest: "Faire une autre demande",
      labels: {
        name: "Nom",
        email: "E-mail",
        phone: "Téléphone",
        date: "Date de visite",
        guests: "Visiteurs",
        total: "Total estimé",
      },
    },
  },
} as const;
