"use client";

import { useSyncExternalStore } from "react";
import { sim } from "@/lib/ai/engine";

// The server and the first client render both show the opening state of the demo.
const opening = sim.getSnapshot();
const getOpening = () => opening;

/** The live state of the simulation. Re-renders about once a second, and at once on any event. */
export function useSim() {
  return useSyncExternalStore(sim.subscribe, sim.getSnapshot, getOpening);
}
