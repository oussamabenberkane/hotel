"use client";

import { setAiUi, useAiUi } from "./ui-state";
import { canSpeak, hush, speak } from "./voice";

/** Turns the spoken alerts on or off. */
export function VoiceButton() {
  const { voice } = useAiUi();
  return (
    <button
      type="button"
      className="a-btn a-btn-secondary"
      aria-pressed={voice}
      onClick={() => {
        if (voice) hush();
        // The click also gives the browser permission to speak.
        else speak(canSpeak() ? "Les alertes seront lues à voix haute." : "");
        setAiUi({ voice: !voice });
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
        {voice ? (
          <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
        ) : (
          <path d="m16 9.5 5 5m0-5-5 5" />
        )}
      </svg>
      {voice ? "Voix activée" : "Voix coupée"}
    </button>
  );
}
