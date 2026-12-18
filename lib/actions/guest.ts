"use server";

import { redirect } from "next/navigation";
import { guestCopy } from "@/content/guest";
import { hashedClientIp } from "@/lib/client-ip";
import { DomainError } from "@/lib/domain/errors";
import {
  addGuestNote,
  cancelDayPassAsGuest,
  cancelReservationAsGuest,
} from "@/lib/domain/guest-actions";
import {
  findDayPassByToken,
  findReservationByToken,
  lookupGuestAccess,
} from "@/lib/domain/guest-access";
import { accessPath } from "@/lib/domain/guest-token";

/**
 * Server actions of the guest app. Every action re-verifies the access token (the page that
 * rendered the button proves nothing) and then calls the same domain functions as staff, with a
 * restricted guest actor. French messages only; internals are never exposed.
 */

export type GuestResult = { ok: true; message: string } | { ok: false; message: string };

export type LookupState = {
  error?: string;
  fieldErrors?: { reference?: string; contact?: string };
};

export async function lookupAction(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const reference = String(formData.get("reference") ?? "");
  const contact = String(formData.get("contact") ?? "");
  const fieldErrors: LookupState["fieldErrors"] = {};
  if (!reference.trim()) fieldErrors.reference = guestCopy.lookup.required;
  if (!contact.trim()) fieldErrors.contact = guestCopy.lookup.required;
  if (fieldErrors.reference || fieldErrors.contact) return { fieldErrors };

  let target: string;
  try {
    const result = await lookupGuestAccess({
      reference: reference.slice(0, 40),
      contact: contact.slice(0, 254),
      ipHash: await hashedClientIp(),
    });
    if (!result.ok) {
      return {
        error:
          result.reason === "rate_limited"
            ? guestCopy.lookup.rateLimited
            : guestCopy.lookup.notFound,
      };
    }
    target = accessPath(result.kind, result.token);
  } catch (error) {
    console.error("lookupAction failed", error instanceof Error ? error.message : error);
    return { error: guestCopy.generic };
  }
  redirect(target);
}

function failure(error: unknown): GuestResult {
  if (error instanceof DomainError) return { ok: false, message: error.message };
  console.error("guest action failed", error instanceof Error ? error.message : error);
  return { ok: false, message: guestCopy.generic };
}

export async function cancelStayAction(token: string): Promise<GuestResult> {
  try {
    const ipHash = await hashedClientIp();
    const { row } = await findReservationByToken(token, { ipHash });
    if (!row) return { ok: false, message: guestCopy.invalid.title };
    await cancelReservationAsGuest(row, { ipHash });
    return { ok: true, message: guestCopy.stay.cancelled };
  } catch (error) {
    return failure(error);
  }
}

export async function cancelTicketAction(token: string): Promise<GuestResult> {
  try {
    const ipHash = await hashedClientIp();
    const { row } = await findDayPassByToken(token, { ipHash });
    if (!row) return { ok: false, message: guestCopy.invalid.title };
    await cancelDayPassAsGuest(row, { ipHash });
    return { ok: true, message: guestCopy.ticket.cancelled };
  } catch (error) {
    return failure(error);
  }
}

export async function sendNoteAction(token: string, text: string): Promise<GuestResult> {
  try {
    const ipHash = await hashedClientIp();
    const { row } = await findReservationByToken(token, { ipHash });
    if (!row) return { ok: false, message: guestCopy.invalid.title };
    await addGuestNote(row, String(text ?? ""), { ipHash });
    return { ok: true, message: guestCopy.stay.messageSent };
  } catch (error) {
    return failure(error);
  }
}
