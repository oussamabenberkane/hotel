import type { Metadata } from "next";
import { LegalStub } from "@/components/sections/LegalStub";
import { legal } from "@/content/site";

export const metadata: Metadata = {
  title: legal.privacy.title,
  alternates: { canonical: `/${legal.privacy.slug}` },
};

export default function ConfidentialitePage() {
  return <LegalStub title={legal.privacy.title} />;
}
