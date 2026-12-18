import Link from "next/link";
import { ctas, footer, legal, nav, site } from "@/content/site";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Wave } from "@/components/ui/Wave";

export function SiteFooter() {
  return (
    <footer className="on-dark bg-accent-900 text-primary-100">
      <Wave flip className="text-sand-50 -mb-px" />
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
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

        <div>
          <h2 className="font-display text-lg font-medium text-white">Suivez-nous</h2>
          <ul className="mt-4 space-y-2 text-[0.9375rem]">
            {site.social.map((social) => (
              <li key={social.label}>
                {social.href === "#" ? (
                  // TODO: replace "#" in content/site.ts with the real profile URL.
                  <span>{social.label}</span>
                ) : (
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white hover:underline"
                  >
                    {social.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </Container>
      <Container className="border-t border-white/15 py-6 text-sm">
        © {new Date().getFullYear()} {site.name}. {footer.rights}
      </Container>
    </footer>
  );
}
