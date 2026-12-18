"use client";

import { useRef, useState } from "react";

/** Copies `text` to the clipboard (with a fallback for browsers that refuse the Clipboard API). */
export function CopyButton({
  text,
  label = "Copier le lien",
  copiedLabel = "Lien copié",
  className = "",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    // A site-relative path ("/sejour/…") is copied as a full link.
    const value = text.startsWith("/") ? `${location.origin}${text}` : text;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2500);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
