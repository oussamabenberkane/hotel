import Link from "next/link";
import { ctas, footer, legal, site } from "@/content/site";
import { getNav } from "@/lib/nav";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Wave } from "@/components/ui/Wave";

export function SiteFooter() {
  const nav = getNav();
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="on-dark bg-accent-900 text-primary-100">
      <Wave flip className="text-sand-50 -mb-px" />
      <Container
        className={`grid gap-10 py-12 sm:grid-cols-2 ${social.length > 0 ? "lg:grid-cols-[1.4fr_1fr_1fr_1fr]" : "lg:grid-cols-[1.4fr_1fr_1fr]"}`}
      >
        <div>
          <Logo tone="light" />
          <p className="mt-4 max-w-xs text-[0.9375rem]">{footer.blurb}</p>
        </div>

        <nav aria-label="Pied de page">
          <h2 className="font-display text-lg font-medium text-white">Explorer</h2>
          <ul className="mt-4 space-y-2 text-[0.9375rem]">
            {nav.map((item) => (
              <li key={item.href}>
                <a href={`/${item.href}`} className="hover:text-white hover:underline">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="font-display text-lg font-medium text-white">Informations</h2>
          <ul className="mt-4 space-y-2 text-[0.9375rem]">
            <li>
              <Link href="/reservation" className="hover:text-white hover:underline">
                {ctas.primary}
              </Link>
            </li>
            <li>
              <Link href="/billets" className="hover:text-white hover:underline">
                Billets parc aquatique
              </Link>
            </li>
            <li>
              <Link href={`/${legal.mentions.slug}`} className="hover:text-white hover:underline">
                {legal.mentions.title}
              </Link>
            </li>
            <li>
              <Link href={`/${legal.privacy.slug}`} className="hover:text-white hover:underline">
                {legal.privacy.title}
              </Link>
            </li>
          </ul>
        </div>

        {social.length > 0 ? (
          <div>
            <h2 className="font-display text-lg font-medium text-white">Suivez-nous</h2>
            <ul className="mt-4 space-y-2 text-[0.9375rem]">
              {social.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white hover:underline"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Container>
      <Container className="border-t border-white/15 py-6 text-sm">
        © {new Date().getFullYear()} {site.name}. {footer.rights}
      </Container>
    </footer>
  );
}
