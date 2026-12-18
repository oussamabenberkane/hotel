import type { Metadata } from "next";
import { DestinationChooser } from "@/components/gate/DestinationChooser";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: { absolute: `${site.name} – Hôtel ou parc aquatique à Melbou` },
  alternates: { canonical: "/" },
};

export default function GatePage() {
  return <DestinationChooser />;
}
