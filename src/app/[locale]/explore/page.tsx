import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { HotelArt } from "@/components/discovery/hotel-art";
import { listHotels } from "@/lib/discovery/catalog";
import { isLocale } from "@/lib/i18n";
import styles from "@/components/discovery/discovery.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Découvrir Aqua Hotel",
  description: "Découvrez Aqua Hotel et préparez votre demande de séjour.",
};

export default async function Explore({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const result = await listHotels();
  if (result.error) throw new Error(result.error);
  const hotel = result.data[0];
  return <main className={styles.page}>
    <section className={styles.intro}><div className={styles.introCopy}>
      <p className={styles.introNote}>Bienvenue à Aqua Hotel</p>
      <h1>Découvrez Aqua Hotel.<br/><span>Imaginez votre séjour.</span></h1>
      <p>Découvrez notre hôtel et préparez votre demande de séjour.</p>
    </div><div className={styles.introShape} aria-hidden="true"><span>✳</span><i/></div></section>
    <div className={styles.container}><div className={styles.resultsHead}><h2>Notre hôtel</h2></div>
      {hotel ? <div className={styles.hotelGrid}><Link className={styles.hotelCard} href={`/${locale}/explore/${hotel.slug}`}>
        <HotelArt category={hotel.category}/><div className={styles.cardBody}><span className={styles.cardPlace}>{hotel.city} / {hotel.district}</span><strong>{hotel.name}<ArrowUpRight size={23} aria-hidden="true"/></strong><p>{hotel.tagline}</p></div>
      </Link></div> : <div className={styles.empty}><h3>Aqua Hotel arrive bientôt</h3><p>Les informations de l’hôtel seront disponibles ici prochainement.</p></div>}
    </div>
  </main>;
}
