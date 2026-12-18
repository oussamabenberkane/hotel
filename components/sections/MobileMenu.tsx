"use client";

import { useEffect, useRef, useState } from "react";
import { ctas, type NavItem } from "@/content/site";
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
        className="text-accent-800 hover:bg-primary-100 grid size-11 cursor-pointer place-items-center transition-colors duration-200 active:scale-95 xl:hidden"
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
        className="drawer on-dark bg-accent-800 backdrop:bg-accent-900/60 m-0 mr-0 ml-auto h-dvh max-h-none w-[min(22rem,88vw)] max-w-none p-0 text-white backdrop:backdrop-blur-sm"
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
              {nav.map((item) => (
                <li key={item.href}>
                  <a
                    href={`/${item.href}`}
                    onClick={() => setOpen(false)}
                    className="font-display block py-4 text-2xl"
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
              variant="light"
              size="lg"
              className="w-full !px-4"
              onClick={() => setOpen(false)}
            >
              {ctas.primary}
            </Button>
            <a
              href="/billets"
              onClick={() => setOpen(false)}
              className="cursor-pointer border-[1.5px] border-white/40 px-4 py-4 text-center font-semibold transition-all duration-200 hover:border-white hover:bg-white/15 active:scale-[0.98]"
            >
              {ctas.secondary}
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}
