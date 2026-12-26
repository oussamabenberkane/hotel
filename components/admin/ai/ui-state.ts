"use client";

import { useSyncExternalStore } from "react";

/** What the owner is looking at in the AI centre. Kept outside React so it survives navigation. */
type State = {
  presenter: boolean;
  incidentId: string | null;
  workerId: string | null;
  /** Alerts whose pop-up or camera feed was closed. */
  dismissed: readonly string[];
  /** Alerts read aloud. */
  voice: boolean;
};
const INITIAL: State = {
  presenter: false,
  incidentId: null,
  workerId: null,
  dismissed: [],
  voice: false,
};
let state = INITIAL;
const listeners = new Set<() => void>();

export function setAiUi(change: Partial<State>) {
  state = { ...state, ...change };
  for (const l of listeners) l();
}
export function dismissAlert(id: string) {
  setAiUi({
    dismissed: [...state.dismissed, id],
    incidentId: state.incidentId === id ? null : state.incidentId,
  });
}
export function togglePresenter() {
  setAiUi({ presenter: !state.presenter });
}
export function resetAiUi() {
  setAiUi({ ...INITIAL, presenter: state.presenter, voice: state.voice });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function useAiUi(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  );
}
