import { notFound } from "next/navigation";
import Link from "next/link";
import { currentActor, currentWorkMemberships } from "@/lib/auth/session";
import { getWorkSnapshot } from "@/lib/data/operations";
import { isLocale } from "@/lib/i18n";
import { OperationsDesk } from "@/components/operations/operations-desk";
import { WorkLogin } from "@/components/operations/work-login";
import styles from "@/components/operations/operations.module.css";

export const dynamic = "force-dynamic";
export default async function Operations({ params }: { params: Promise<{locale:string}> }) {
  const {locale}=await params; if (!isLocale(locale)) notFound();
  if (!process.env.DATABASE_URL) return <main className={styles.empty}><span className={styles.mark}>✳</span><h1>Le bureau de l’hôtel ouvre bientôt.</h1><p>La connexion aux données sera disponible après la mise en service du premier établissement.</p></main>;
  let state: {kind:"login"}|{kind:"ready";hotel: {hotelId:string;hotelName:string;role:"staff"|"admin"};hotels:{hotelId:string;hotelName:string;role:"staff"|"admin"}[];snapshot:Awaited<ReturnType<typeof getWorkSnapshot>>}|{kind:"error"};
  try {
    const hotels=await currentWorkMemberships();
    if (!hotels.length) state={kind:"login"};
    else { const selected=hotels[0]; const actor=await currentActor(selected.hotelId); state=!actor||actor.role==="client"?{kind:"login"}:{kind:"ready",hotel:selected,hotels,snapshot:await getWorkSnapshot(actor)}; }
  } catch { state={kind:"error"}; }
  if (state.kind==="login") return <WorkLogin />;
  if (state.kind==="error") return <main className={styles.empty}><h1>Bureau momentanément indisponible.</h1><p>La connexion à l’hôtel a échoué. Réessayez dans quelques instants.</p><Link href="/fr/operations">Réessayer</Link></main>;
  return <OperationsDesk hotel={state.hotel} hotels={state.hotels} snapshot={state.snapshot} />;
}
