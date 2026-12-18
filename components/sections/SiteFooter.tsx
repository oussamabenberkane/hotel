import Link from "next/link";
import { ctas, footer, HOTEL_HOME, legal, site } from "@/content/site";
import { getNav } from "@/lib/nav";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Wave } from "@/components/ui/Wave";

export function SiteFooter() {
  const nav = getNav();
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="on-dark text-mist relative">
      <Wave className="text-abyss-950" />
      <div className="bg-abyss-950">
        <Container
          className={`grid gap-8 pt-6 pb-10 sm:grid-cols-2 ${social.length > 0 ? "lg:grid-cols-[1.4fr_1fr_1fr_1fr]" : "lg:grid-cols-[1.4fr_1fr_1fr]"}`}
        >
          <div>
            <Logo tone="light" />
            <p className="mt-4 max-w-xs text-[0.9375rem]">{footer.blurb}</p>
          </div>

          <nav aria-label="Pied de page">
            <h2 className="font-display text-xl font-light text-white">Explorer</h2>
            <ul className="mt-4 space-y-2 text-[0.9375rem]">
              {nav.map((item) => (
                <li key={item.href}>
                  <a
                    href={`${HOTEL_HOME}${item.href}`}
                    className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="font-display text-xl font-light text-white">Informations</h2>
            <ul className="mt-4 space-y-2 text-[0.9375rem]">
              <li>
                <Link
                  href="/reservation"
                  className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                >
                  {ctas.primary}
                </Link>
              </li>
              <li>
                <Link
                  href="/sejour"
                  className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                >
                  Mon séjour
                </Link>
              </li>
              <li>
                <Link
                  href="/billets"
                  className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                >
                  Billets parc aquatique
                </Link>
              </li>
              <li>
                <Link
                  href={`/${legal.mentions.slug}`}
                  className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                >
                  {legal.mentions.title}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${legal.privacy.slug}`}
                  className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                >
                  {legal.privacy.title}
                </Link>
              </li>
            </ul>
          </div>

          {social.length > 0 ? (
            <div>
              <h2 className="font-display text-xl font-light text-white">Suivez-nous</h2>
              <ul className="mt-4 space-y-2 text-[0.9375rem]">
                {social.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors duration-200 hover:text-white hover:underline hover:underline-offset-4"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Container>
        <Container className="border-t border-white/10 py-6 text-sm">
          © {new Date().getFullYear()} {site.name}. {footer.rights}
        </Container>
      </div>
    </footer>
  );
}
