import { Logo } from "@/components/ui/Logo";

/** Sidebar / login brand lockup for the staff area. */
export function AdminBrand({ tone = "light" }: { tone?: "light" | "dark" }) {
  return <Logo tone={tone} subtitle="Gestion de l’hôtel" />;
}
