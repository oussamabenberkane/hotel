import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Bell, MapPin, MessageCircle, Search, Sparkles, Star, Utensils } from "lucide-react";
import { notFound } from "next/navigation";
import { copy, isLocale } from "@/lib/i18n";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = copy[locale];
  return <main>
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-index"><span><i className="pulse"/>{t.eyebrow}</span><span>{t.place}</span></div>
        <h1>{t.title1}<br/><span>{t.title2}</span></h1>
        <p className="hero-description">{t.intro}</p>
        <form action={`/${locale}/explore`} className="hero-search"><Search size={22}/><input name="q" aria-label={t.search} placeholder={t.search}/><button type="submit">{t.browse}<ArrowUpRight size={18}/></button></form>
        <div className="hero-foot"><span>{t.first}</span><ArrowDown size={18}/></div>
      </div>
      <div className="hero-scene" aria-hidden="true"><div className="scene-orbit orbit-one"/><div className="scene-orbit orbit-two"/><div className="scene-sun"/><div className="scene-building"><div className="scene-top"/><div className="scene-windows">{Array.from({length: 15}, (_, i) => <i key={i}/>)}</div><div className="scene-door"/></div><div className="scene-palm left">✳</div><div className="scene-palm right">✳</div><div className="scene-ground"/><div className="scene-caption">01 / Alger</div><div className="scene-tag"><MapPin size={15}/> Alger, Algérie</div></div>
    </section>
    <div className="marquee"><span>Alger</span><b>✳</b><span>Oran</span><b>✳</b><span>Constantine</span><b>✳</b><span>Ghardaïa</span><b>✳</b><span>Tlemcen</span></div>
    <section className="section stays-section">
      <div className="section-intro"><div><p className="section-kicker">{t.places}</p><h2>{t.stories}</h2></div><div><p>{t.placesText}</p><Link className="text-link" href={`/${locale}/explore`}>{t.all}<ArrowUpRight size={18}/></Link></div></div>
      <div className="place-grid"><Place city="Alger / Sidi Fredj" name="Maison de la Baie" description="L’air marin et les matins tranquilles" mood="coast" locale={locale}/><Place city="Alger / La Casbah" name="Dar Azur" description="Un patio hors du temps" mood="casbah" locale={locale}/><Place city="Ghardaïa / Vallée du M’Zab" name="Les Dunes" description="Sous un ciel immense" mood="desert" locale={locale}/></div>
    </section>
    <section className="experience-section"><div className="experience-copy"><p className="section-kicker">{t.arrival}</p><h2>{t.pocket}</h2><p>{t.pocketText}</p><Link className="pill-link" href={`/${locale}/stay`}>{t.seeGuest}<ArrowRight size={18}/></Link></div><div className="experience-preview"><div className="phone-top"><span>aqua.hotel</span><span>Chambre 204 ◉</span></div><div className="phone-greeting">Bonsoir,<br/><strong>Amine.</strong></div><p>Faites comme chez vous.</p><div className="phone-feature"><Sparkles size={21}/><span>{t.preview}</span><ArrowUpRight size={18}/></div><div className="phone-actions"><span><Utensils size={24}/>Restaurant</span><span><Bell size={24}/>Demandes</span><span><MessageCircle size={24}/>Messages</span></div><div className="phone-note">Votre commande arrive <span>↗</span></div></div></section>
    <section className="hotel-cta"><div><p className="section-kicker">{t.team}</p><h2>{t.handled}</h2></div><div><p>{t.teamText}</p><Link href={`/${locale}/operations`}>{t.tools}<ArrowUpRight size={18}/></Link></div></section>
  </main>;
}

function Place({ city, name, description, mood, locale }: { city: string; name: string; description: string; mood: string; locale: string }) {
  return <Link href={`/${locale}/explore`} className={`place-card ${mood}`}><div className="place-art"><div className="art-sun"/><div className="art-building"><i/><i/><i/><i/><i/><i/></div><div className="art-ground"/></div><div className="place-info"><span>{city}<Star size={14} fill="currentColor"/> 4,8</span><strong>{name}<ArrowUpRight size={22}/></strong><small>{description}</small></div></Link>;
}
