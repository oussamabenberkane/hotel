import Link from "next/link";
import { ctas, site } from "@/content/site";
import { getNav } from "@/lib/nav";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { HeaderFrame } from "./HeaderFrame";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

export function SiteHeader() {
  const nav = getNav();
  return (
    <HeaderFrame>
      <Container className="flex h-16 items-center justify-between gap-4 transition-[height] duration-300 xl:group-data-[scrolled=false]:h-[4.5rem]">
        <Link href="/" aria-label={`${site.name}, retour à l’accueil`} className="shrink-0">
          <Logo tone="light" />
        </Link>

        <nav aria-label="Navigation principale" className="hidden xl:block">
          <NavLinks items={nav} />
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <Button href="/reservation" variant="sun">
              {ctas.primary}
            </Button>
          </div>
          <MobileMenu nav={nav} />
        </div>
      </Container>
    </HeaderFrame>
  );
}
