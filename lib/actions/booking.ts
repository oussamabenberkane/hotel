"use server";

import { and, count, eq, gt } from "drizzle-orm";
import { bookingSection, reservationPage } from "@/content/booking";
import { hashedClientIp, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "@/lib/client-ip";
import { getDb } from "@/lib/db";
import { reservations, roomTypes } from "@/lib/db/schema";
import { accessPath, deriveToken } from "@/lib/domain/guest-token";
import { createReservation } from "@/lib/domain/reservations";
import { firstBlockedNight } from "@/lib/availability";
import { queryBlockedRanges } from "@/lib/data/blocked-dates";
import {
  bookingSchema,
  fieldErrorsFromZod,
  type BookingFieldErrors,
  type BookingInput,
} from "@/lib/validation/booking";

export type BookingRecap = {
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomName: string | null;
  /** Relative link to "Mon séjour" (the guest's access link), absent for the bot trap. */
  stayPath?: string;
};

export type BookingResult =
  | { ok: true; recap: BookingRecap }
  | { ok: false; message: string; fieldErrors?: BookingFieldErrors };

export async function submitBookingRequest(
  input: BookingInput,
  honeypot: string,
): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: bookingSection.fixErrors,
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const data = parsed.data;

  // Bots fill the hidden field: pretend success and store nothing.
  if (honeypot.trim() !== "") {
    return {
      ok: true,
      recap: {
        reference: "—",
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        adults: data.adults,
        children: data.children,
        roomName: null,
      },
    };
  }

  try {
    const db = getDb();
    const ipHash = await hashedClientIp();

    // Never trust the client: re-check the dates against the hotel's blocked ranges.
    const blocked = await queryBlockedRanges(data.checkIn, data.checkOut);
    if (firstBlockedNight(data.checkIn, data.checkOut, blocked)) {
      return {
        ok: false,
        message: bookingSection.fixErrors,
        fieldErrors: { checkOut: reservationPage.errors.blocked },
      };
    }

    if (ipHash) {
      const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
      const [row] = await db
        .select({ total: count() })
        .from(reservations)
        .where(and(eq(reservations.ipHash, ipHash), gt(reservations.createdAt, since)));
      if ((row?.total ?? 0) >= RATE_LIMIT_MAX) {
        return { ok: false, message: bookingSection.rateLimited };
      }
    }

    let roomTypeId: string | null = null;
    if (data.roomType) {
      const [type] = await db
        .select({ id: roomTypes.id })
        .from(roomTypes)
        .where(and(eq(roomTypes.slug, data.roomType), eq(roomTypes.isActive, true)));
      if (!type) {
        return {
          ok: false,
          message: bookingSection.fixErrors,
          fieldErrors: { roomType: "Ce type de chambre n’existe pas." },
        };
      }
      roomTypeId = type.id;
    }

    const { reservation: created, roomName } = await createReservation({
      ...data,
      roomTypeId,
      ipHash,
    });

    return {
      ok: true,
      recap: {
        reference: created.reference,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        checkIn: created.checkIn,
        checkOut: created.checkOut,
        adults: created.adults,
        children: created.children,
        roomName,
        stayPath: created.accessNonce
          ? accessPath("reservation", deriveToken("reservation", created.accessNonce))
          : undefined,
      },
    };
  } catch (error) {
    console.error("submitBookingRequest failed", error);
    const missingDb = error instanceof Error && error.message.includes("DATABASE_URL");
    return {
      ok: false,
      message: missingDb ? bookingSection.unavailable : bookingSection.genericError,
    };
  }
}
