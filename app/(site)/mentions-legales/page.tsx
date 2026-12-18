import type { Metadata } from "next";
import { LegalStub } from "@/components/sections/LegalStub";
import { legal } from "@/content/site";

export const metadata: Metadata = {
  title: legal.mentions.title,
  alternates: { canonical: `/${legal.mentions.slug}` },
};

export default function MentionsLegalesPage() {
  return <LegalStub title={legal.mentions.title} />;
}
