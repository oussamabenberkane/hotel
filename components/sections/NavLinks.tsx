"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { HOTEL_HOME, type NavItem } from "@/content/site";

/**
 * Header links. On the home page the link for the section in view is marked
 * (underlined and aria-current), so the nav doubles as a "you are here" cue.
 */
export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (pathname !== HOTEL_HOME) return;
    const targets = items
      .map((item) => document.getElementById(item.href.replace("#", "")))
      .filter((node): node is HTMLElement => node !== null);
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;

    // A section counts as "current" while it crosses a band near the top third of the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(`#${entry.target.id}`);
        }
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    targets.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pathname, items]);

  const current = pathname === HOTEL_HOME ? active : null;

  return (
    <ul className="flex items-center gap-8">
      {items.map((item) => {
        const isActive = current === item.href;
        return (
          <li key={item.href}>
            <a
              href={`${HOTEL_HOME}${item.href}`}
              aria-current={isActive ? "location" : undefined}
              className={`after:bg-lime-400 relative py-2 text-[0.9375rem] font-medium transition-colors duration-300 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:transition-transform after:duration-500 after:ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-white hover:after:scale-x-100 motion-reduce:after:transition-none ${
                isActive ? "text-white after:scale-x-100" : "text-mist after:scale-x-0"
              }`}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
