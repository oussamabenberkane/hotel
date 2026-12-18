import { getDb } from "@/lib/db";
import { reservationEvents, type DayPassRequest, type Reservation } from "@/lib/db/schema";
import { site } from "@/content/site";
import { hasEmail } from "@/lib/domain/email";
import { ensureAccessLink } from "@/lib/domain/guest-access";
import { accessUrl } from "@/lib/domain/guest-token";
import { buildMessages } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";

export type NotifyEvent =
  | {
      type:
        | "reservation.created"
        | "reservation.confirmed"
        | "reservation.declined"
        | "reservation.cancelled";
      reservation: Reservation;
      /** Set when the guest did it themselves through their access link. */
      byGuest?: boolean;
    }
  | { type: "reservation.guest_note"; reservation: Reservation; note: string }
  | {
      type: "day_pass.created" | "day_pass.confirmed" | "day_pass.declined" | "day_pass.cancelled";
      dayPass: DayPassRequest;
      byGuest?: boolean;
    };

export type Notifier = (event: NotifyEvent) => Promise<void>;

/**
 * Sends the e-mails for an event through Resend (RESEND_API_KEY, MAIL_FROM,
 * NOTIFY_EMAIL). Every message is attempted; if any fails, one error is thrown
 * at the end. Outside production a missing key just logs and skips, so local
 * development and tests need no account. In production a missing key is an error.
 * Logs only the event type and reference, never names, e-mails or phones.
 */
export const notify: Notifier = async (event) => {
  const reference = "reservation" in event ? event.reservation.reference : event.dayPass.reference;
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY or MAIL_FROM is not set");
    }
    console.info(`[notify] ${event.type} ${reference} (e-mail disabled: no RESEND_API_KEY)`);
    return;
  }
  // Staff-created reservations may have no e-mail: no guest message is built for them (see
  // buildMessages); the filter below is a second guard so "" can never reach Resend.
  const guestEmail = "reservation" in event ? event.reservation.email : event.dayPass.email;
  const messages = buildMessages(event, {
    hotelEmail: process.env.NOTIFY_EMAIL?.trim() || site.contact.email,
    baseUrl: site.url,
    guestLink: hasEmail(guestEmail) ? await guestLinkFor(event) : null,
  });
  if (!hasEmail(guestEmail)) {
    console.info(`[notify] ${event.type} ${reference}: guest has no e-mail, message skipped`);
  }
  const deliverable = messages.filter((m) => hasEmail(m.to));
  if (deliverable.length === 0) return;
  const results = await Promise.allSettled(deliverable.map((m) => sendEmail(m, apiKey, from)));
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    throw new Error(
      `${failed.length}/${results.length} e-mail(s) failed: ${failed
        .map((r) => (r as PromiseRejectedResult).reason?.message ?? "unknown")
        .join("; ")}`,
    );
  }
  console.info(`[notify] ${event.type} ${reference} sent (${results.length})`);
};

/** The guest's access link; rows created before guest links existed get theirs created now. */
async function guestLinkFor(event: NotifyEvent): Promise<string | null> {
  try {
    if ("reservation" in event) {
      const r = event.reservation;
      return (
        accessUrl("reservation", r.accessNonce, site.url) ??
        (await ensureAccessLink("reservation", r.id)).url
      );
    }
    const d = event.dayPass;
    return (
      accessUrl("day_pass", d.accessNonce, site.url) ??
      (await ensureAccessLink("day_pass", d.id)).url
    );
  } catch (error) {
    // The e-mail still goes out, just without the link.
    console.error(
      "[notify] could not build the guest link",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/** Keeps a trace of a failed notification on the reservation's audit trail (day passes have none). */
async function recordFailure(event: NotifyEvent, error: unknown) {
  if (!("reservation" in event)) return;
  await getDb()
    .insert(reservationEvents)
    .values({
      reservationId: event.reservation.id,
      actorUserId: null,
      type: "notification_failed",
      note: `${event.type}: ${error instanceof Error ? error.message : "unknown"}`.slice(0, 500),
    });
}

/** Calls the notifier and never throws: a mail outage can not fail or lose a request. */
export async function safeNotify(event: NotifyEvent, notifier: Notifier = notify): Promise<void> {
  try {
    await notifier(event);
  } catch (error) {
    console.error(`[notify] ${event.type} failed:`, error instanceof Error ? error.message : error);
    try {
      await recordFailure(event, error);
    } catch (inner) {
      console.error("[notify] could not record notification_failed", inner);
    }
  }
}
