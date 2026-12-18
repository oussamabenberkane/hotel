import { z } from "zod";
import { addMonths, endOfMonth, todayInAlgiers } from "@/lib/dates";
import { isoDate } from "./booking";

export const DAY_PASS_MAX_PARTY = 30;
/** Same horizon as stays: the end of the month, 18 months out. */
export function dayPassHorizon(today: string): string {
  return endOfMonth(addMonths(today, 18));
}

export const dayPassSchema = z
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
    visitDate: isoDate,
    adults: z
      .number({ error: "Indiquez le nombre d’adultes." })
      .int("Indiquez un nombre entier.")
      .min(1, "Il faut au moins 1 adulte.")
      .max(DAY_PASS_MAX_PARTY, "Pour un grand groupe, contactez la réception."),
    children: z
      .number({ error: "Indiquez le nombre d’enfants." })
      .int("Indiquez un nombre entier.")
      .min(0, "Le nombre d’enfants ne peut pas être négatif.")
      .max(DAY_PASS_MAX_PARTY, "Pour un grand groupe, contactez la réception."),
    message: z
      .string()
      .trim()
      .max(1000, "Votre message est trop long (1 000 caractères maximum).")
      .optional()
      .transform((value) => (value ? value : undefined)),
  })
  .superRefine((value, ctx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value.visitDate)) return;
    const today = todayInAlgiers();
    if (value.visitDate < today) {
      ctx.addIssue({
        code: "custom",
        path: ["visitDate"],
        message: "La date de visite ne peut pas être dans le passé.",
      });
    } else if (value.visitDate > dayPassHorizon(today)) {
      ctx.addIssue({
        code: "custom",
        path: ["visitDate"],
        message: "Les demandes sont ouvertes jusqu’à 18 mois à l’avance.",
      });
    }
    if (value.adults + value.children > DAY_PASS_MAX_PARTY) {
      ctx.addIssue({
        code: "custom",
        path: ["children"],
        message: "Pour un grand groupe, contactez la réception.",
      });
    }
  });

export type DayPassInput = z.input<typeof dayPassSchema>;
export type DayPassData = z.output<typeof dayPassSchema>;
export type DayPassFieldErrors = Partial<Record<keyof DayPassInput, string>>;

export function dayPassFieldErrors(error: z.ZodError): DayPassFieldErrors {
  const result: DayPassFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in result)) {
      result[key as keyof DayPassInput] = issue.message;
    }
  }
  return result;
}
