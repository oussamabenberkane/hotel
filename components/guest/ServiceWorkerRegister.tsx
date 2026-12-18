"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js (guest pages only) and hands it the current page plus the assets it loaded,
 * so a ticket opened once still opens without a connection. Production builds only.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const registration = await navigator.serviceWorker.ready;
        if (cancelled || !registration.active) return;
        const assets = performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((url) => {
            try {
              const u = new URL(url);
              return (
                u.origin === location.origin && /^\/(_next\/|brand\/|icons\/)/.test(u.pathname)
              );
            } catch {
              return false;
            }
          });
        registration.active.postMessage({ type: "precache", page: location.href, assets });
      } catch {
        // Offline support is a bonus: the page works without it.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
