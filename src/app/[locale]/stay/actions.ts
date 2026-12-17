"use server";

import { revalidatePath } from "next/cache";
import { currentActor, signIn, signOut } from "@/lib/auth/session";
import { createGuestRequest, placeGuestOrder, sendGuestMessage, submitGuestReview, type GuestActionResult } from "@/lib/data/guest";

const denied: GuestActionResult = { ok: false, error: "Session expirée. Rechargez la page et reconnectez-vous." };

export async function loginGuest(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.DATABASE_URL) return { ok: false, error: "La connexion sera disponible après l’ouverture de l’hôtel." };
  if (!email || email.length > 254 || !password || password.length > 1024) return { ok: false, error: "Identifiants invalides." };
  try {
    const ok = await signIn(email, password);
    if (ok) revalidatePath("/fr/stay");
    return ok ? { ok: true } : { ok: false, error: "Identifiants invalides." };
  } catch { return { ok: false, error: "Connexion indisponible. Réessayez plus tard." }; }
}

export async function logoutGuest(): Promise<void> {
  await signOut();
  revalidatePath("/fr/stay");
}

async function guestActor(hotelId: string) {
  if (!process.env.DATABASE_URL) return null;
  const actor = await currentActor(hotelId);
  return actor?.role === "client" ? actor : null;
}

export async function orderAction(hotelId: string, stayId: string, key: string, items: { id: string; quantity: number }[]): Promise<GuestActionResult> {
  try { const actor = await guestActor(hotelId); if (!actor) return denied; const result = await placeGuestOrder(actor, stayId, key, items); if (result.ok) revalidatePath("/fr/stay"); return result; }
  catch { return { ok: false, error: "Commande non confirmée. Réessayez." }; }
}
export async function requestAction(hotelId: string, stayId: string, key: string, kind: string, detail: string, priority: string): Promise<GuestActionResult> {
  try { const actor = await guestActor(hotelId); if (!actor) return denied; const result = await createGuestRequest(actor, stayId, key, kind, detail, priority); if (result.ok) revalidatePath("/fr/stay"); return result; }
  catch { return { ok: false, error: "Demande non confirmée. Réessayez." }; }
}
export async function messageAction(hotelId: string, stayId: string, key: string, body: string): Promise<GuestActionResult> {
  try { const actor = await guestActor(hotelId); if (!actor) return denied; const result = await sendGuestMessage(actor, stayId, key, body); if (result.ok) revalidatePath("/fr/stay"); return result; }
  catch { return { ok: false, error: "Message non confirmé. Réessayez." }; }
}
export async function reviewAction(hotelId: string, stayId: string, rating: number, body: string): Promise<GuestActionResult> {
  try { const actor = await guestActor(hotelId); if (!actor) return denied; const result = await submitGuestReview(actor, stayId, rating, body); if (result.ok) revalidatePath("/fr/stay"); return result; }
  catch { return { ok: false, error: "Avis non confirmé. Réessayez." }; }
}
