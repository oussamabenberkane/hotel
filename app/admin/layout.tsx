import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Sora } from "next/font/google";
import { site } from "@/content/site";

// The back office has its own type system: Sora for titles and figures, Plus Jakarta Sans for
// text, JetBrains Mono for references. They are scoped to `.admin` (see globals.css).
const display = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Administration", template: `%s | Administration ${site.name}` },
  robots: { index: false, follow: false },
};

/** Staff area: no site header/footer, never indexed, always rendered per request. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`admin min-h-svh ${display.variable} ${sans.variable} ${mono.variable}`}>
      {children}
    </div>
  );
}
