"use server";

import { and, count, eq, gt } from "drizzle-orm";
import { ticketsPage } from "@/content/park";
import { hashedClientIp, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "@/lib/client-ip";
import { getDb } from "@/lib/db";
import { dayPassRequests } from "@/lib/db/schema";
import { createDayPassRequest } from "@/lib/domain/day-passes";
import { DomainError } from "@/lib/domain/errors";
import { accessPath, deriveToken } from "@/lib/domain/guest-token";
import {
  dayPassFieldErrors,
  dayPassSchema,
  type DayPassFieldErrors,
  type DayPassInput,
} from "@/lib/validation/day-pass";

const copy = ticketsPage.form;

export type DayPassRecap = {
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  visitDate: string;
  adults: number;
  children: number;
  estimatedTotalDzd: number;
  /** Relative link to the ticket page (the guest's access link), absent for the bot trap. */
  ticketPath?: string;
};

export type DayPassResult =
  | { ok: true; recap: DayPassRecap }
  | { ok: false; message: string; fieldErrors?: DayPassFieldErrors };

export async function submitDayPassRequest(
  input: DayPassInput,
  honeypot: string,
): Promise<DayPassResult> {
  const parsed = dayPassSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: copy.fixErrors, fieldErrors: dayPassFieldErrors(parsed.error) };
  }
  const data = parsed.data;

  // Bots fill the hidden field: pretend success and store nothing.
  if (honeypot.trim() !== "") {
    return {
      ok: true,
      recap: { ...data, reference: "—", estimatedTotalDzd: 0 },
    };
  }

  try {
    const db = getDb();
    const ipHash = await hashedClientIp();
    if (ipHash) {
      const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
      const [row] = await db
        .select({ total: count() })
        .from(dayPassRequests)
        .where(and(eq(dayPassRequests.ipHash, ipHash), gt(dayPassRequests.createdAt, since)));
      if ((row?.total ?? 0) >= RATE_LIMIT_MAX) return { ok: false, message: copy.rateLimited };
    }
    const created = await createDayPassRequest(data, ipHash);
    return {
      ok: true,
      recap: {
        reference: created.reference,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        visitDate: created.visitDate,
        adults: created.adults,
        children: created.children,
        estimatedTotalDzd: created.estimatedTotalDzd,
        ticketPath: created.accessNonce
          ? accessPath("day_pass", deriveToken("day_pass", created.accessNonce))
          : undefined,
      },
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === "OUT_OF_SEASON") {
      return {
        ok: false,
        message: copy.fixErrors,
        fieldErrors: { visitDate: copy.outOfSeason },
      };
    }
    console.error("submitDayPassRequest failed", error);
    const missingDb = error instanceof Error && error.message.includes("DATABASE_URL");
    return { ok: false, message: missingDb ? copy.unavailable : copy.genericError };
  }
}
