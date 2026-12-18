import type { Metadata, Viewport } from "next";
import { GuestHeader } from "@/components/guest/GuestChrome";
import { ServiceWorkerRegister } from "@/components/guest/ServiceWorkerRegister";

/** The guest app: private pages (access links), never indexed, never leaking the link as a referrer. */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#04121f",
  width: "device-width",
  initialScale: 1,
};

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#contenu"
        className="text-accent-800 sr-only z-50 bg-white px-5 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Aller au contenu
      </a>
      <GuestHeader />
      <main id="contenu" className="bg-surface min-h-[calc(100svh-3.5rem)]">
        {children}
      </main>
      <ServiceWorkerRegister />
    </>
  );
}
