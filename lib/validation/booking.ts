import { z } from "zod";
import { rooms } from "@/content/rooms";

/** Today's date (YYYY-MM-DD) in the hotel's time zone. */
export function todayInAlgiers(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const MAX_NIGHTS = 60;
const ROOM_SLUGS: string[] = rooms.map((room) => room.slug);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date valide.");

function nightsBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export const bookingSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Indiquez votre nom complet.")
      .max(120, "Ce nom est trop long."),
    email: z
      .string()
      .trim()
      .max(254, "Cette adresse est trop longue.")
      .email("Saisissez une adresse e-mail valide."),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s().-]{8,20}$/, "Saisissez un numéro de téléphone valide."),
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z
      .number({ error: "Indiquez le nombre d’adultes." })
      .int("Indiquez un nombre entier.")
      .min(1, "Il faut au moins 1 adulte.")
      .max(10, "Pour plus de 10 adultes, contactez la réception."),
    children: z
      .number({ error: "Indiquez le nombre d’enfants." })
      .int("Indiquez un nombre entier.")
      .min(0, "Le nombre d’enfants ne peut pas être négatif.")
      .max(10, "Pour plus de 10 enfants, contactez la réception."),
    roomType: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : undefined))
      .refine((value) => value === undefined || ROOM_SLUGS.includes(value), {
        message: "Ce type de chambre n’existe pas.",
      }),
    message: z
      .string()
      .trim()
      .max(1000, "Votre message est trop long (1 000 caractères maximum).")
      .optional()
      .transform((value) => (value ? value : undefined)),
  })
  .superRefine((value, ctx) => {
    const today = todayInAlgiers();
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.checkIn) && value.checkIn < today) {
      ctx.addIssue({
        code: "custom",
        path: ["checkIn"],
        message: "La date d’arrivée ne peut pas être dans le passé.",
      });
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.checkIn) && /^\d{4}-\d{2}-\d{2}$/.test(value.checkOut)) {
      if (value.checkOut <= value.checkIn) {
        ctx.addIssue({
          code: "custom",
          path: ["checkOut"],
          message: "Le départ doit être après l’arrivée.",
        });
      } else if (nightsBetween(value.checkIn, value.checkOut) > MAX_NIGHTS) {
        ctx.addIssue({
          code: "custom",
          path: ["checkOut"],
          message: `Pour plus de ${MAX_NIGHTS} nuits, contactez la réception.`,
        });
      }
    }
  });

/** Shape of the form state on the client (before validation). */
export type BookingInput = z.input<typeof bookingSchema>;
/** Shape after validation (optional fields normalized to undefined). */
export type BookingData = z.output<typeof bookingSchema>;

export type BookingFieldErrors = Partial<Record<keyof BookingInput, string>>;

/** First error message per top-level field. */
export function fieldErrorsFromZod(error: z.ZodError): BookingFieldErrors {
  const result: BookingFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in result)) {
      result[key as keyof BookingInput] = issue.message;
    }
  }
  return result;
}

export { nightsBetween };
