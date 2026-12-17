import { notFound } from "next/navigation";
import Link from "next/link";
import { currentActor, currentClientMemberships } from "@/lib/auth/session";
import { getGuestSnapshot } from "@/lib/data/guest";
import { isLocale } from "@/lib/i18n";
import { GuestExperience } from "@/components/guest/guest-experience";
import { GuestLogin } from "@/components/guest/guest-login";
import styles from "@/components/guest/guest.module.css";

export const dynamic = "force-dynamic";

export default async function Stay({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!process.env.DATABASE_URL) return <main className={styles.shell}><div className={styles.empty}><span className={styles.symbol}>✳</span><h1>Votre séjour, bientôt ici.</h1><p>L’espace client ouvrira lorsque la connexion à Aqua Hotel sera disponible.</p><Link href="/fr/explore" className={styles.primary}>Découvrir Aqua Hotel</Link></div></main>;
  let state: { kind: "login" } | { kind: "ready"; snapshot: Awaited<ReturnType<typeof getGuestSnapshot>>; actorId: string; hotels: Awaited<ReturnType<typeof currentClientMemberships>>; selectedHotelId: string } | { kind: "error" };
  try {
    const memberships = await currentClientMemberships();
    if (!memberships.length) state = { kind: "login" };
    else {
      const selected = memberships[0];
      const actor = await currentActor(selected.hotelId);
      state = actor?.role === "client" ? { kind: "ready", snapshot: await getGuestSnapshot(actor), actorId: actor.userId, hotels: memberships, selectedHotelId: selected.hotelId } : { kind: "login" };
    }
  } catch { state = { kind: "error" }; }
  if (state.kind === "login") return <GuestLogin />;
  if (state.kind === "error") return <main className={styles.shell}><div className={styles.empty}><h1>Impossible de charger votre séjour.</h1><p>La connexion à l’hôtel est momentanément indisponible. Réessayez dans quelques instants.</p><Link className={styles.primary} href="/fr/stay">Réessayer</Link></div></main>;
  return <GuestExperience snapshot={state.snapshot} actorId={state.actorId} hotels={state.hotels} selectedHotelId={state.selectedHotelId} />;
}
