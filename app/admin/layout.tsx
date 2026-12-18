import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s | Administration Aquahotel" },
  robots: { index: false, follow: false },
};

/** Staff area: no site header/footer, never indexed, always rendered per request. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="bg-surface min-h-svh">{children}</div>;
}
