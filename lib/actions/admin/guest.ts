"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { requirePermission } from "@/lib/authz";
import { getDb } from "@/lib/db";
import { dayPassRequests } from "@/lib/db/schema";
import { transitionDayPass } from "@/lib/domain/day-passes";
import { DomainError } from "@/lib/domain/errors";
import { markGuestNotesSeen } from "@/lib/domain/guest-actions";
import {
  ensureAccessLink,
  findDayPassByToken,
  parseTicketInput,
  regenerateAccessLink,
} from "@/lib/domain/guest-access";
import { todayInAlgiers } from "@/lib/dates";
import { runAction } from "./result";

const id = z.uuid();
const kind = z.enum(["reservation", "day_pass"]);

/** Staff: the guest link of a reservation / day pass (created on first use for older rows). */
export async function ensureGuestLinkAction(input: unknown) {
  return runAction(async () => {
    const v = z.object({ kind, id }).parse(input);
    await requirePermission(v.kind === "reservation" ? "reservations.handle" : "daypasses.handle");
    const link = await ensureAccessLink(v.kind, v.id);
    return { url: link.url, expiresAt: link.expiresAt.toISOString() };
  });
}

/** Staff: invalidates the old link and returns a new one (e.g. the link was shared by mistake). */
export async function regenerateGuestLinkAction(input: unknown) {
  return runAction(async () => {
    const v = z.object({ kind, id }).parse(input);
    await requirePermission(v.kind === "reservation" ? "reservations.handle" : "daypasses.handle");
    const link = await regenerateAccessLink(v.kind, v.id);
    return { url: link.url, expiresAt: link.expiresAt.toISOString() };
  });
}

export async function markGuestNotesSeenAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("reservations.notes");
    const { reservationId } = z.object({ reservationId: id }).parse(input);
    await markGuestNotesSeen(reservationId);
  });
}

export type TicketLookup = {
  id: string;
  reference: string;
  status: "pending" | "confirmed" | "declined" | "cancelled" | "used";
  fullName: string;
  visitDate: string;
  adults: number;
  children: number;
  isToday: boolean;
};

/** Staff: finds a day pass from a typed reference, a scanned QR link or a pasted token. */
export async function lookupTicketAction(input: unknown) {
  return runAction(async (): Promise<TicketLookup> => {
    await requirePermission("daypasses.view");
    const { value } = z.object({ value: z.string().max(500) }).parse(input);
    const parsed = parseTicketInput(value);
    if (!parsed)
      throw new DomainError("INVALID_INPUT", "Référence ou lien non reconnu (ex. AQP-2026-0001).");
    let row;
    if (parsed.kind === "token") {
      // Staff are not rate-limited per IP here: they are authenticated.
      row = (await findDayPassByToken(parsed.token)).row;
    } else {
      [row] = await getDb()
        .select()
        .from(dayPassRequests)
        .where(eq(dayPassRequests.reference, parsed.reference));
    }
    if (!row) throw new DomainError("NOT_FOUND", "Aucun billet ne correspond.");
    return {
      id: row.id,
      reference: row.reference,
      status: row.status,
      fullName: row.fullName,
      visitDate: row.visitDate,
      adults: row.adults,
      children: row.children,
      isToday: row.visitDate === todayInAlgiers(),
    };
  });
}

/** Staff: marks a confirmed day pass as used (the existing state machine and capacity rules apply). */
export async function markTicketUsedAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("daypasses.handle");
    const { id: ticketId } = z.object({ id }).parse(input);
    const row = await transitionDayPass(ticketId, "used", actor);
    return { id: row.id, status: row.status };
  });
}
