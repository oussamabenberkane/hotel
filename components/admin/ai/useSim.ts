"use client";

import { useCallback, useSyncExternalStore } from "react";
import { sim, type Sim } from "@/lib/ai/engine";

/**
 * The live state of a simulation: the owner's day by default, or the separate one of the drills.
 * Re-renders about once a simulated second, and at once on any event. The server and the first
 * client render both show the opening state.
 */
export function useSim(source: Sim = sim) {
  const opening = useCallback(() => source.opening, [source]);
  return useSyncExternalStore(source.subscribe, source.getSnapshot, opening);
}
