import { formatHour, formatSeason, type HotelHours } from "@/lib/hours";

/** FAQ entries. TODO: confirm every answer with the hotel. */
export type FaqItem = { id: string; question: string; answer: string };

/** Times and park hours come from the settings (Réglages), so the FAQ follows what the owner saves. */
export const buildFaq = (hours: HotelHours): FaqItem[] => [
  {
    id: "checkin",
    question: "À quelle heure arriver et partir ?",
    answer: `L’arrivée se fait à partir de ${formatHour(hours.checkIn)} et le départ avant ${formatHour(hours.checkOut)}. Si vous arrivez plus tôt ou partez plus tard, dites-le dans votre demande : nous ferons notre possible, et vous pouvez laisser vos bagages à la réception.`,
  },
  {
    id: "enfants",
    question: "Les enfants sont-ils les bienvenus ?",
    answer:
      "Oui. Les enfants sont comptés dans votre demande, et la chambre familiale accueille jusqu’à 4 personnes. Le parc dispose d’un bassin dédié aux plus jeunes, toujours sous la surveillance d’un adulte.",
  },
  {
    id: "parc",
    question: "Le parc aquatique est-il inclus ?",
    answer:
      `L’accès est inclus pour tous les hôtes pendant leur séjour. Le parc est ouvert ${formatSeason(hours.parkSeason)}, de ${formatHour(hours.parkHours.open)} à ${formatHour(hours.parkHours.close)}. Les visiteurs extérieurs peuvent demander un billet adulte, enfant ou famille pour la journée : l’hôtel confirme, le paiement se fait à l’arrivée.`,
  },
  {
    id: "annulation",
    question: "Comment annuler ou modifier ma demande ?",
    answer:
      "Écrivez-nous ou appelez la réception en rappelant votre nom et vos dates. Tant que l’hôtel n’a pas confirmé, l’annulation est libre ; les conditions après confirmation vous sont précisées dans la réponse de l’hôtel.",
  },
  {
    id: "paiement",
    question: "Faut-il payer en ligne ?",
    answer:
      "Non. Vous envoyez une demande, l’hôtel vous répond pour confirmer la disponibilité et le tarif, puis vous réglez sur place à votre arrivée.",
  },
  {
    id: "acces",
    question: "Comment venir à l’hôtel ?",
    answer:
      "L’hôtel est à Melbou, sur la côte est de la wilaya de Béjaïa. Le lien « Itinéraire » de la section Contact ouvre le trajet dans votre application de cartes. Un parking est à votre disposition.",
  },
];

export const faqSection = {
  title: "Questions fréquentes",
  intro: "Une autre question ? Écrivez-nous depuis la section Contact.",
} as const;
