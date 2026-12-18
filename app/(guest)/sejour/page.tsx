import type { Metadata } from "next";
import { guestCopy } from "@/content/guest";
import { LookupForm } from "@/components/guest/GuestForms";

export const metadata: Metadata = { title: guestCopy.lookup.metaTitle };

export default function LookupPage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-8 pb-12">
      <h1 className="font-display text-accent-800 text-[2rem] leading-tight font-medium">
        {guestCopy.lookup.title}
      </h1>
      <p className="text-ink-muted mt-2">{guestCopy.lookup.intro}</p>
      <div className="shadow-float mt-6 bg-white p-5">
        <LookupForm />
      </div>
    </div>
  );
}
