import type { DayPassRequest, Reservation } from "@/lib/db/schema";

export type NotifyEvent =
  | {
      type:
        | "reservation.created"
        | "reservation.confirmed"
        | "reservation.declined"
        | "reservation.cancelled";
      reservation: Reservation;
    }
  | {
      type: "day_pass.created" | "day_pass.confirmed" | "day_pass.declined";
      dayPass: DayPassRequest;
    };

export type Notifier = (event: NotifyEvent) => Promise<void>;

/**
 * Notification hook. Stub for now: it only logs the event type and the
 * reference (never names, e-mails or phone numbers). Plug an e-mail / SMS /
 * WhatsApp provider in here (TODO); services call it after commit and
 * swallow its failures, so a notification outage can never lose a request.
 */
export const notify: Notifier = async (event) => {
  const reference = "reservation" in event ? event.reservation.reference : event.dayPass.reference;
  console.info(`[notify] ${event.type} ${reference}`);
};

/** Calls the notifier and never throws. */
export async function safeNotify(event: NotifyEvent, notifier: Notifier = notify): Promise<void> {
  try {
    await notifier(event);
  } catch (error) {
    console.error("notify() failed", error);
  }
}
