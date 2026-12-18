"use client";

import { useSyncExternalStore } from "react";
import { todayInAlgiers } from "@/lib/validation/booking";

const subscribe = () => () => {};

/** Today's date in the hotel's time zone; "" during SSR so hydration always matches. */
export function useToday(): string {
  return useSyncExternalStore(
    subscribe,
    () => todayInAlgiers(),
    () => "",
  );
}
