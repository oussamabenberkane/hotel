"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { and, count, eq, gt } from "drizzle-orm";
import { bookingSection, reservationPage } from "@/content/booking";
import { rooms } from "@/content/rooms";
import { getDb } from "@/lib/db";
import { bookingRequests } from "@/lib/db/schema";
import { firstBlockedNight } from "@/lib/availability";
import { queryBlockedRanges } from "@/lib/data/blocked-dates";
import { notify } from "@/lib/notify";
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
};

export type BookingResult =
  | { ok: true; recap: BookingRecap }
  | { ok: false; message: string; fieldErrors?: BookingFieldErrors };

/** Relaxed limit: this many requests per IP per window. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

async function hashedClientIp(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT || "aquahotel-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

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
  const roomName = rooms.find((room) => room.slug === data.roomType)?.name ?? null;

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
        roomName,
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
        .from(bookingRequests)
        .where(and(eq(bookingRequests.ipHash, ipHash), gt(bookingRequests.createdAt, since)));
      if ((row?.total ?? 0) >= RATE_LIMIT_MAX) {
        return { ok: false, message: bookingSection.rateLimited };
      }
    }

    const [created] = await db
      .insert(bookingRequests)
      .values({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        adults: data.adults,
        children: data.children,
        roomType: data.roomType ?? null,
        message: data.message ?? null,
        ipHash,
      })
      .returning();

    if (!created) throw new Error("Insert returned no row");

    try {
      await notify({ type: "booking_request.created", booking: created });
    } catch (error) {
      console.error("notify() failed", error);
    }

    return {
      ok: true,
      recap: {
        reference: created.id.slice(0, 8).toUpperCase(),
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        checkIn: created.checkIn,
        checkOut: created.checkOut,
        adults: created.adults,
        children: created.children,
        roomName,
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
