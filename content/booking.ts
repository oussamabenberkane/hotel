/** Booking-request form copy. */
export const bookingSection = {
  title: "Demander une réservation",
  intro:
    "Dites-nous quand vous voulez venir. L’hôtel vous répond avec la disponibilité et le tarif, puis vous payez à l’arrivée. Aucun paiement en ligne.",
  fields: {
    fullName: { label: "Nom complet", placeholder: "Prénom et nom" },
    email: { label: "E-mail", placeholder: "vous@exemple.com" },
    phone: { label: "Téléphone", placeholder: "0555 00 00 00" },
    checkIn: { label: "Arrivée" },
    checkOut: { label: "Départ" },
    adults: { label: "Adultes" },
    children: { label: "Enfants" },
    roomType: { label: "Type de chambre", optional: "(facultatif)", any: "Pas de préférence" },
    message: {
      label: "Message",
      optional: "(facultatif)",
      placeholder: "Demande particulière, heure d’arrivée prévue…",
    },
  },
  submit: "Envoyer ma demande",
  submitting: "Envoi en cours…",
  genericError:
    "Votre demande n’a pas pu être envoyée. Vos informations sont conservées : réessayez dans un instant ou appelez la réception.",
  fixErrors: "Corrigez les champs signalés ci-dessous, puis renvoyez votre demande.",
  rateLimited:
    "Vous avez envoyé plusieurs demandes en peu de temps. Réessayez dans une heure ou appelez la réception.",
  unavailable:
    "Le service de réservation est momentanément indisponible. Appelez la réception pour réserver.",
  success: {
    title: "Demande envoyée",
    body: "Merci ! L’hôtel revient vers vous pour confirmer. Aucun paiement n’est demandé avant votre arrivée.",
    recap: "Récapitulatif",
    link: {
      title: "Votre lien personnel",
      body: "Il vous permet de suivre votre demande, d’écrire à l’hôtel ou d’annuler. Gardez-le : il vous est aussi envoyé par e-mail.",
      open: "Suivre ma demande",
      copy: "Copier le lien",
      copied: "Lien copié",
    },
    reference: "Référence",
    newRequest: "Faire une autre demande",
    home: "Retour à l’accueil",
    next: {
      title: "La suite",
      steps: [
        "L’hôtel étudie votre demande.",
        "Il vous répond avec la disponibilité et le tarif.",
        "Vous réglez à l’arrivée. Aucun paiement en ligne.",
      ],
    },
    labels: {
      name: "Nom",
      email: "E-mail",
      phone: "Téléphone",
      stay: "Séjour",
      guests: "Voyageurs",
      room: "Chambre",
    },
  },
} as const;

/** Copy for the /reservation page. */
export const reservationPage = {
  meta: {
    title: "Demander une réservation",
    description:
      "Choisissez vos dates dans le calendrier de Dreamworld à Melbou et envoyez votre demande. L’hôtel confirme, vous réglez à l’arrivée.",
  },
  title: "Demander une réservation",
  intro: "Choisissez vos dates : l’hôtel confirme, vous réglez à l’arrivée.",
  nights: (n: number) => (n === 1 ? "1 nuit" : `${n} nuits`),
  calendar: {
    label: "Calendrier de réservation",
    prevMonth: "Mois précédent",
    nextMonth: "Mois suivant",
    weekdays: [
      ["lun.", "lundi"],
      ["mar.", "mardi"],
      ["mer.", "mercredi"],
      ["jeu.", "jeudi"],
      ["ven.", "vendredi"],
      ["sam.", "samedi"],
      ["dim.", "dimanche"],
    ],
    legend: {
      available: "Disponible",
      unavailable: "Indisponible",
      stay: "Votre séjour",
    },
    quick: { label: "Durée du séjour", weekend: "Ce week-end" },
    help: "Flèches : changer de jour. Pages précédente et suivante : changer de mois. Entrée : choisir.",
    hints: {
      pickArrival: "Choisissez votre date d’arrivée.",
      pickDeparture: (arrival: string) =>
        `Arrivée le ${arrival}. Choisissez maintenant votre date de départ.`,
      done: (nights: string, from: string, to: string) =>
        `${nights}, du ${from} au ${to}. Cliquez sur une autre date pour recommencer.`,
    },
    status: {
      available: "disponible",
      unavailable: "indisponible",
      unavailableDeparture: "indisponible, départ possible ce jour-là",
      past: "indisponible, date passée",
      tooFar: "indisponible, trop éloigné",
      tooLong: "indisponible, séjour trop long",
      crossing: "indisponible, le séjour passerait par des dates fermées",
      arrival: "arrivée choisie",
      departure: "départ choisi",
      inStay: "dans votre séjour",
    },
    notices: {
      past: "Cette date est passée.",
      blocked: "L’hôtel est complet ou fermé à cette date : elle ne peut pas être demandée.",
      crossing: (from: string, to: string, lastDeparture: string) =>
        `Le séjour passerait par des dates indisponibles (du ${from} au ${to}). Votre départ doit avoir lieu au plus tard le ${lastDeparture}.`,
      tooFar: "Les demandes sont ouvertes jusqu’à 18 mois à l’avance.",
      tooLong: (max: number) => `Pour plus de ${max} nuits, contactez la réception.`,
    },
    degraded:
      "Les dates indisponibles n’ont pas pu être chargées. L’hôtel confirme chaque demande avant tout paiement.",
  },
  summary: {
    title: "Votre séjour",
    arrival: "Arrivée",
    departure: "Départ",
    toPick: "À choisir",
    total: "Total indicatif",
    totalFrom: "dès",
    totalNote: "Tarif confirmé par l’hôtel.",
    totalEmpty: "Choisissez vos dates pour voir une estimation.",
  },
  errors: {
    pickArrival: "Choisissez votre date d’arrivée dans le calendrier.",
    pickDeparture: "Choisissez votre date de départ dans le calendrier.",
    blocked:
      "L’hôtel n’est plus disponible sur une partie de ces dates. Choisissez d’autres dates dans le calendrier.",
  },
  mobileBar: { empty: "Choisissez vos dates", next: "Continuer" },
} as const;
