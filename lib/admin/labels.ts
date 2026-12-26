import type {
  DayPassStatus,
  ExpenseCategory,
  PaymentMethod,
  ReservationSource,
  ReservationStatus,
  RoomStatus,
  UserRole,
} from "@/lib/db/schema";

/** French labels and badge tones for the staff area. */
export type Tone = "amber" | "teal" | "blue" | "slate" | "rose" | "green" | "violet";

export const reservationStatusLabel: Record<ReservationStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  checked_in: "En séjour",
  checked_out: "Terminée",
  declined: "Refusée",
  cancelled: "Annulée",
  no_show: "Absent",
};
export const reservationStatusTone: Record<ReservationStatus, Tone> = {
  pending: "amber",
  confirmed: "teal",
  checked_in: "blue",
  checked_out: "slate",
  declined: "rose",
  cancelled: "rose",
  no_show: "violet",
};

export const dayPassStatusLabel: Record<DayPassStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  used: "Utilisé",
  declined: "Refusé",
  cancelled: "Annulé",
};
export const dayPassStatusTone: Record<DayPassStatus, Tone> = {
  pending: "amber",
  confirmed: "teal",
  used: "slate",
  declined: "rose",
  cancelled: "rose",
};

export const roomStatusLabel: Record<RoomStatus, string> = {
  available: "Disponible",
  occupied: "Occupée",
  cleaning: "Ménage",
  maintenance: "Maintenance",
};
export const roomStatusTone: Record<RoomStatus, Tone> = {
  available: "green",
  occupied: "blue",
  cleaning: "amber",
  maintenance: "rose",
};

export const sourceLabel: Record<ReservationSource, string> = {
  web: "Site web",
  phone: "Téléphone",
  walk_in: "Sans réservation",
};

export const roleLabel: Record<UserRole, string> = {
  owner: "Propriétaire",
  admin: "Administrateur",
  receptionist: "Réceptionniste",
};

/** Verb shown on the button for each target status. */
export const reservationActionLabel: Partial<Record<ReservationStatus, string>> = {
  confirmed: "Confirmer",
  declined: "Refuser",
  cancelled: "Annuler la réservation",
  checked_in: "Enregistrer l’arrivée",
  checked_out: "Enregistrer le départ",
  no_show: "Marquer absent",
};

const EVENT_LABELS: Record<string, string> = {
  created: "Création",
  status_changed: "Changement de statut",
  rooms_assigned: "Chambres attribuées",
  rooms_released: "Chambres retirées",
  note_added: "Note interne",
  room_moved: "Changement de chambre",
  room_type_changed: "Type de chambre modifié",
  early_check_out: "Départ anticipé",
  notification_failed: "E-mail non envoyé",
  guest_note: "Message du client",
};
export function eventLabel(type: string): string {
  return EVENT_LABELS[type] ?? type;
}

export const SETTING_LABELS: Record<string, string> = {
  "park.daily_capacity": "Capacité quotidienne du parc",
  "park.season": "Saison du parc",
  "park.hours": "Horaires du parc",
  "daypass.prices": "Tarifs des billets journée",
  "hotel.check_in_time": "Heure d’arrivée",
  "hotel.check_out_time": "Heure de départ",
};

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: "Espèces",
  card: "Carte",
  transfer: "Virement",
  baridimob: "BaridiMob",
};

export const expenseCategoryLabel: Record<ExpenseCategory, string> = {
  salaries: "Salaires",
  supplies: "Approvisionnement",
  utilities: "Eau, électricité, gaz",
  maintenance: "Entretien et réparations",
  marketing: "Communication",
  taxes: "Impôts et taxes",
  other: "Autres",
};
