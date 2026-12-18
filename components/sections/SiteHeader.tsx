import Link from "next/link";
import { ctas, site } from "@/content/site";
import { getNav } from "@/lib/nav";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { MobileMenu } from "./MobileMenu";

export function SiteHeader() {
  const nav = getNav();
  return (
    <header className="border-primary-100 sticky top-0 z-40 border-b bg-white/95">
      <Container className="flex h-16 items-center justify-between gap-4 xl:h-[4.5rem]">
        <Link href="/" aria-label={`${site.name}, retour à l’accueil`} className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Navigation principale" className="hidden xl:block">
          <ul className="flex items-center gap-7">
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={`/${item.href}`}
                  className="text-accent-800 hover:decoration-primary-400 text-[0.9375rem] font-medium underline-offset-8 hover:underline hover:decoration-2"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <Button href="/reservation">{ctas.primary}</Button>
          </div>
          <MobileMenu nav={nav} />
        </div>
      </Container>
    </header>
  );
}
