import { notFound } from "next/navigation";

/**
 * The AI centre is a scripted showcase: simulated cameras, workers and advice, with no AI model and
 * no link to the park app behind it. Every screen says so. AI_DEMO="false" hides it entirely.
 */
export function isAiDemoEnabled(): boolean {
  return process.env.AI_DEMO !== "false";
}

export function assertAiDemo(): void {
  if (!isAiDemoEnabled()) notFound();
}
