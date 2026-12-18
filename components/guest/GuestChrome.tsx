import Link from "next/link";
import { guestCopy } from "@/content/guest";
import { HOTEL_HOME, site } from "@/content/site";
import { Logo } from "@/components/ui/Logo";
import { PhoneIcon, PinIcon } from "@/components/ui/icons";

export function GuestHeader() {
  return (
    <header className="on-dark bg-abyss-950 text-white">
      <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between gap-3 px-4">
        <Link
          href={HOTEL_HOME}
          aria-label={`${site.name}, retour à l’accueil`}
          className="shrink-0"
        >
          <Logo tone="light" />
        </Link>
        <Link
          href="/sejour"
          className="grid min-h-11 place-items-center px-1 text-[0.9375rem] font-semibold hover:text-lime-300"
        >
          {guestCopy.nav.myStay}
        </Link>
      </div>
    </header>
  );
}

/** Two thumb-sized actions pinned to the bottom of the screen: call the hotel, get directions. */
export function QuickActionsBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#cfe3e6] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(10_46_77/0.25)] backdrop-blur-sm">
      <div className="mx-auto grid max-w-xl grid-cols-2 gap-3 px-4 py-3">
        <a
          href={site.contact.phoneHref}
          className="bg-accent-800 hover:bg-accent-700 flex min-h-12 items-center justify-center gap-2 px-3 font-semibold text-white"
        >
          <PhoneIcon className="size-5" />
          {guestCopy.stay.call}
        </a>
        <a
          href={site.contact.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="border-accent-800 text-accent-800 hover:bg-primary-50 flex min-h-12 items-center justify-center gap-2 border-[1.5px] px-3 font-semibold"
        >
          <PinIcon className="size-5" />
          {guestCopy.stay.directions}
        </a>
      </div>
    </div>
  );
}
