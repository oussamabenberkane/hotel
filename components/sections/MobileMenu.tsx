"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ctas, HOTEL_HOME, type NavItem } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";

/** Hamburger + drawer. Uses a native <dialog> for focus trapping and Escape. */
export function MobileMenu({ nav }: { nav: NavItem[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="text-foam grid size-11 cursor-pointer place-items-center transition-colors duration-200 hover:bg-white/10 active:scale-95 lg:hidden"
      >
        <MenuIcon className="size-6" />
      </button>

      <dialog
        ref={dialogRef}
        id="mobile-menu"
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
        className="drawer on-dark bg-accent-900 backdrop:bg-abyss-950/70 m-0 mr-0 ml-auto h-dvh max-h-none w-[min(22rem,88vw)] max-w-none border-l border-white/10 p-0 text-white backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col px-6 pt-4 pb-8">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le menu"
              className="grid size-11 place-items-center hover:bg-white/10"
            >
              <CloseIcon className="size-6" />
            </button>
          </div>
          <nav aria-label="Navigation mobile" className="mt-4">
            <ul className="divide-y divide-white/10">
              {nav.map((item, index) => (
                <li
                  key={item.href}
                  className="drawer-item"
                  style={{ "--i": index } as CSSProperties}
                >
                  <a
                    href={`${HOTEL_HOME}${item.href}`}
                    onClick={() => setOpen(false)}
                    className="font-display block py-4 text-3xl font-light transition-colors duration-200 hover:text-lime-300"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-auto grid gap-3">
            <Button
              href="/reservation"
              variant="sun"
              size="lg"
              className="w-full !px-4"
              onClick={() => setOpen(false)}
            >
              {ctas.primary}
            </Button>
            <a
              href="/billets"
              onClick={() => setOpen(false)}
              className="cursor-pointer border border-white/35 px-4 py-4 text-center font-semibold transition-all duration-200 hover:border-white hover:bg-white/10 active:scale-[0.98]"
            >
              {ctas.secondary}
            </a>
            <a
              href="/sejour"
              onClick={() => setOpen(false)}
              className="cursor-pointer px-4 py-3 text-center font-semibold text-lime-300 underline-offset-4 hover:underline"
            >
              Mon séjour
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}
