import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import { notFound } from "next/navigation";
import { HotelArt } from "@/components/discovery/hotel-art";
import { InquiryForm } from "@/components/discovery/inquiry-form";
import { getHotel } from "@/lib/discovery/catalog";
import { isLocale } from "@/lib/i18n";
import styles from "@/components/discovery/discovery.module.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getHotel(slug);
  if (!data) notFound();
  return { title: `${data.name} | Aqua Hotel`, description: data.tagline };
}

export default async function HotelPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const result = await getHotel(slug);
  if (result.error) throw new Error(result.error);
  const hotel = result.data;
  if (!hotel) notFound();

  return <main className={styles.detailPage}>
    <div className={styles.container}>
      <Link className={styles.backLink} href={`/${locale}/explore`}><ArrowLeft size={17} aria-hidden="true"/> Aqua Hotel</Link>
      <div className={styles.detailHead}><div><p>{hotel.city} / {hotel.district}</p><h1>{hotel.name}</h1><span>{hotel.tagline}</span></div></div>
      {hotel.photos.length ? <div className={styles.photoGrid}>{hotel.photos.map((photo) => <figure key={photo.src}><Image src={photo.src} alt={photo.alt} width={900} height={600} unoptimized/><figcaption>{photo.isDemo ? "Photo de démonstration" : photo.alt}</figcaption></figure>)}</div> : <HotelArt category={hotel.category} large/>}
      <div className={styles.detailColumns}>
        <div className={styles.detailText}>
          <section><h2>À propos de ce lieu</h2><p>{hotel.description}</p></section>
          <section><h2>Services</h2><ul className={styles.amenities}>{hotel.amenities.map((item) => <li key={item}>{item}</li>)}</ul></section>
          <section><h2>Coordonnées</h2>{hotel.address || hotel.phone || hotel.email ? <div className={styles.contacts}>
            {hotel.address && <p><MapPin size={18} aria-hidden="true"/>{hotel.address}</p>}
            {hotel.phone && <p><Phone size={18} aria-hidden="true"/><a href={`tel:${hotel.phone.replace(/[^+\d]/g, "")}`}>{hotel.phone}</a></p>}
            {hotel.email && <p><Mail size={18} aria-hidden="true"/><a href={`mailto:${hotel.email}`}>{hotel.email}</a></p>}
          </div> : <p>Les coordonnées seront disponibles prochainement.</p>}</section>
        </div>
        <aside className={styles.inquiryPanel} id="demande"><h2>Demander un séjour</h2><p>Indiquez vos dates et vos souhaits. Aucune disponibilité ni réservation n’est garantie.</p><InquiryForm hotelId={hotel.id} hotelName={hotel.name} isDemo={hotel.isDemo}/></aside>
      </div>
    </div>
  </main>;
}
