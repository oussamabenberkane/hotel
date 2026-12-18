import type { EmailMessage } from "./templates";

/** Sends one message through Resend's REST API. Throws on any non-2xx answer. */
export async function sendEmail(
  message: EmailMessage,
  apiKey: string,
  from: string,
): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    // Status only: the body may echo recipient addresses.
    throw new Error(`Resend answered ${response.status}`);
  }
}
