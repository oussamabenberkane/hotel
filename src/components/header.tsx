import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { copy, type Locale } from "@/lib/i18n";
export function Header({ locale }: { locale: Locale }) {
  const t = copy[locale];
  return <header className="site-header"><Link className="brand" href={`/${locale}`} aria-label="Accueil Aqua Hotel"><span className="brand-symbol">✳</span>aqua<span className="brand-period">.</span>hotel</Link><nav className="main-nav" aria-label="Navigation principale"><Link href={`/${locale}/explore`}>{t.explore}</Link><Link href={`/${locale}/stay`}>{t.guest}</Link><Link href={`/${locale}/operations`}>{t.hotels}</Link></nav><div className="header-right"><Link className="header-cta" href={`/${locale}/explore`}>{t.find}<ArrowUpRight size={16}/></Link></div></header>;
}
