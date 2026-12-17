import { notFound } from "next/navigation";
import { Header } from "@/components/header";
import { isLocale, type Locale } from "@/lib/i18n";
export function generateStaticParams() { return [{ locale: "fr" }]; }
export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) { const { locale } = await params; if (!isLocale(locale)) notFound(); return <div lang="fr"><Header locale={locale as Locale}/>{children}<footer className="footer"><div className="footer-inner"><span className="footer-brand">aqua<span>.</span>hotel</span><p>Conçu pour le voyage. Pensé pour le séjour.</p><div><a href={`/${locale}/explore`}>{copyText(locale, "explore")}</a><a href={`/${locale}/stay`}>{copyText(locale, "guest")}</a><a href={`/${locale}/operations`}>{copyText(locale, "hotels")}</a></div></div></footer></div>; }
function copyText(_locale: Locale, key: "explore" | "guest" | "hotels") { const translations = { explore: "Découvrir", guest: "Expérience client", hotels: "Administration" }; return translations[key]; }
