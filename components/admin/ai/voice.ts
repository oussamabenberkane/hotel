"use client";

import { ZONES } from "@/lib/ai/site-plan";
import type { Incident } from "@/lib/ai/incidents";

/** Reads alerts aloud with the browser's own French voice. Off until someone turns it on. */
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function speak(text: string) {
  if (!canSpeak()) return;
  const words = new SpeechSynthesisUtterance(text);
  words.lang = "fr-FR";
  const french = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("fr"));
  const best = french.find((v) => /natural|google|online/i.test(v.name)) ?? french[0];
  if (best) words.voice = best;
  words.rate = 1.02;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(words);
}
export function hush() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export const alertSpeech = (i: Incident) =>
  `Alerte. ${i.title}. ${ZONES[i.zoneId].name}. ${i.advice}`;
