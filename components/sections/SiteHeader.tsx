import Link from "next/link";
import { ctas, HOTEL_HOME, site } from "@/content/site";
import { getNav } from "@/lib/nav";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { HeaderFrame } from "./HeaderFrame";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

const HEADER_LINKS = ["#chambres", "#parc", "#contact"];

export function SiteHeader() {
  const nav = getNav();
  // Header keeps only the essentials; the footer lists every section.
  const headerNav = nav.filter((item) => HEADER_LINKS.includes(item.href));
  return (
    <HeaderFrame>
      <Container className="flex h-12 items-center justify-between gap-4 transition-[height] duration-300 group-data-[scrolled=false]:h-16 xl:group-data-[scrolled=false]:h-[4.5rem]">
        <Link
          href={HOTEL_HOME}
          aria-label={`${site.name}, retour à l’accueil`}
          className="shrink-0"
        >
          <span className="block origin-left transition-transform duration-300 group-data-[scrolled=true]:scale-[0.85]">
            <Logo tone="light" />
          </span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden lg:block">
          <NavLinks items={headerNav} />
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/sejour"
            className="text-foam hidden min-h-11 items-center px-3 text-[0.9375rem] font-semibold transition-colors duration-200 hover:text-lime-300 lg:inline-flex"
          >
            Mon séjour
          </Link>
          <div className="hidden sm:block">
            <Button
              href="/reservation"
              variant="sun"
              className="group-data-[scrolled=true]:!min-h-9 group-data-[scrolled=true]:!py-2"
            >
              {ctas.primary}
            </Button>
          </div>
          <MobileMenu nav={nav} />
        </div>
      </Container>
    </HeaderFrame>
  );
}
