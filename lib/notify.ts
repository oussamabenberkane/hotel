import type { BookingRequest } from "@/lib/db/schema";

export type NotifyEvent = { type: "booking_request.created"; booking: BookingRequest };

/**
 * Hotel notification hook. Intentionally a no-op for now (emails are out of
 * scope for v1). Plug an email/SMS/WhatsApp provider in here next; callers
 * already await it and swallow its failures so a notification outage can
 * never lose a booking request.
 */
export async function notify(event: NotifyEvent): Promise<void> {
  // TODO: send the hotel a notification for `event`.
  void event;
}
