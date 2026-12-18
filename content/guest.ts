import type { DayPassStatus, ReservationStatus } from "@/lib/db/schema";

/** French copy of the guest app (/sejour, /billet). */

export const stayStatus: Record<ReservationStatus, { label: string; message: string }> = {
  pending: {
    label: "Demande reçue",
    message: "L’hôtel étudie votre demande. Vous serez prévenu dès qu’elle est confirmée.",
  },
  confirmed: {
    label: "Confirmée",
    message:
      "Votre réservation est confirmée. Il ne reste qu’à venir : le paiement se fait à l’arrivée.",
  },
  checked_in: { label: "En séjour", message: "Bon séjour à Aquahotel !" },
  checked_out: { label: "Séjour terminé", message: "Merci de votre visite. À bientôt !" },
  declined: {
    label: "Non retenue",
    message:
      "L’hôtel ne peut pas donner suite à cette demande. Appelez-nous pour trouver une autre date ou un autre type de chambre.",
  },
  cancelled: { label: "Annulée", message: "Cette réservation est annulée." },
  no_show: {
    label: "Non présenté",
    message:
      "Vous ne vous êtes pas présenté à la date prévue. Appelez l’hôtel s’il s’agit d’une erreur.",
  },
};

export const ticketStatus: Record<DayPassStatus, { label: string; message: string }> = {
  pending: {
    label: "Demande reçue",
    message:
      "En attente de confirmation par l’hôtel. Le billet s’affichera ici dès qu’il est confirmé.",
  },
  confirmed: { label: "Billet confirmé", message: "Présentez ce code à l’entrée du parc." },
  used: { label: "Billet utilisé", message: "Ce billet a déjà été utilisé à l’entrée du parc." },
  declined: {
    label: "Non retenue",
    message:
      "L’hôtel ne peut pas donner suite à cette demande. Appelez-nous pour choisir une autre date.",
  },
  cancelled: { label: "Annulé", message: "Ces billets sont annulés." },
};

export const timelineLabels = {
  requested: "Demandée",
  confirmed: "Confirmée",
  checkedIn: "Arrivée",
  checkedOut: "Terminée",
  declined: "Refusée",
  cancelled: "Annulée",
  noShow: "Non présenté",
} as const;

export const guestCopy = {
  nav: { home: "Accueil", myStay: "Mon séjour" },
  lookup: {
    metaTitle: "Mon séjour",
    title: "Retrouver ma demande",
    intro:
      "Ouvrez le lien reçu par e-mail ou par SMS. Sans lui, saisissez la référence de votre demande et l’e-mail ou le téléphone donnés lors de la demande.",
    reference: "Référence",
    referencePlaceholder: "AQH-2026-0001 ou AQP-2026-0001",
    contact: "E-mail ou téléphone",
    contactPlaceholder: "vous@exemple.com ou 0555 00 00 00",
    submit: "Retrouver ma demande",
    submitting: "Recherche…",
    required: "Renseignez ce champ.",
    notFound:
      "Nous ne retrouvons aucune demande avec ces informations. Vérifiez la référence et l’e-mail ou le téléphone saisis, ou appelez l’hôtel.",
    rateLimited: "Trop de tentatives. Réessayez dans une heure ou appelez l’hôtel.",
    hint: "Votre référence figure dans l’e-mail de confirmation (elle commence par AQH ou AQP).",
  },
  invalid: {
    title: "Lien introuvable ou expiré",
    body: "Ce lien ne correspond à aucune demande, ou il n’est plus valable. Retrouvez votre demande avec sa référence, ou appelez l’hôtel.",
    cta: "Retrouver ma demande",
  },
  stay: {
    metaTitle: "Mon séjour",
    reference: "Référence",
    sectionStay: "Votre séjour",
    arrival: "Arrivée",
    departure: "Départ",
    guests: "Voyageurs",
    room: "Type de chambre",
    roomNone: "À préciser par l’hôtel",
    assigned: "Votre chambre",
    price: "Total confirmé par l’hôtel",
    priceAwaiting: "Tarif confirmé par l’hôtel avec votre réservation",
    payment: "Paiement à l’arrivée, à la réception. Aucun paiement en ligne.",
    checkInFrom: (time: string) => `à partir de ${time}`,
    checkOutBefore: (time: string) => `avant ${time}`,
    nights: (n: number) => (n === 1 ? "1 nuit" : `${n} nuits`),
    infoTitle: "Infos pratiques",
    address: "Adresse",
    directions: "Itinéraire",
    call: "Appeler l’hôtel",
    email: "E-mail",
    hoursTitle: "Horaires",
    reception: "Réception",
    checkIn: "Arrivée (check-in)",
    checkOut: "Départ (check-out)",
    park: "Parc aquatique",
    timeline: "Suivi",
    messageTitle: "Un message pour l’hôtel",
    messageHelp: "Heure d’arrivée prévue, lit bébé, demande particulière… L’hôtel le lira.",
    messageLabel: "Votre message",
    messageSend: "Envoyer le message",
    messageSending: "Envoi…",
    messageSent: "Message envoyé. L’hôtel le verra à l’ouverture de votre dossier.",
    messagesSent: "Vos messages",
    messageClosed: "Cette réservation n’accepte plus de messages. Appelez l’hôtel.",
    cancelTitle: "Annuler ma réservation",
    cancelBody:
      "Vous pouvez annuler tant que votre séjour n’a pas commencé. L’annulation est définitive.",
    cancelButton: "Annuler ma réservation",
    cancelConfirmTitle: "Annuler cette réservation ?",
    cancelConfirmBody:
      "Elle sera annulée et les chambres éventuellement réservées libérées. Cette action est définitive.",
    cancelConfirm: "Oui, annuler",
    cancelKeep: "Non, la garder",
    cancelled: "Réservation annulée.",
    cancelLocked: "Pour annuler maintenant, appelez l’hôtel.",
    updated: (when: string) => `Mis à jour le ${when}`,
  },
  ticket: {
    metaTitle: "Mon billet",
    reference: "Référence du billet",
    date: "Date de visite",
    guests: "Visiteurs",
    total: "Estimation à régler sur place",
    payment: "Paiement sur place, à l’entrée. Aucun paiement en ligne.",
    qrLabel: "QR code du billet",
    qrHelp: "Présentez ce code à l’entrée du parc.",
    offline: "Ce billet reste accessible sans connexion une fois ouvert.",
    pendingNote: "Le QR code apparaîtra ici dès que l’hôtel aura confirmé votre demande.",
    hours: "Horaires du parc",
    cancelTitle: "Annuler mes billets",
    cancelBody: "Vous pouvez annuler jusqu’à la veille de la visite. L’annulation est définitive.",
    cancelButton: "Annuler mes billets",
    cancelConfirmTitle: "Annuler ces billets ?",
    cancelConfirmBody: "Les places sont libérées pour cette date. Cette action est définitive.",
    cancelled: "Billets annulés.",
  },
  generic: "Une erreur est survenue. Réessayez dans un instant ou appelez l’hôtel.",
} as const;
