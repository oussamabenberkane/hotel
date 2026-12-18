"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  lookupTicketAction,
  markTicketUsedAction,
  type TicketLookup,
} from "@/lib/actions/admin/guest";
import { dayPassStatusLabel, dayPassStatusTone } from "@/lib/admin/labels";
import { formatLong } from "@/lib/dates";
import { InlineError, StatusBadge } from "./ui";

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (options: { formats: string[] }) => Detector;

/**
 * "Valider un billet": type a reference (AQP-2026-0001) or scan the QR code, check the ticket,
 * mark it used. Camera scanning is optional (BarcodeDetector, Chrome on Android and some desktops);
 * manual entry always works. Whether the ticket may be used is decided by the server.
 */
export function TicketValidator({ canHandle }: { canHandle: boolean }) {
  const [value, setValue] = useState("");
  const [ticket, setTicket] = useState<TicketLookup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Camera scanning needs BarcodeDetector + getUserMedia; false on the server and before hydration.
  const canScan = useSyncExternalStore(
    () => () => {},
    () => "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  const search = useCallback(async (input: string) => {
    setError(null);
    setDone(null);
    setTicket(null);
    setBusy(true);
    try {
      const result = await lookupTicketAction({ value: input });
      if (result.ok) setTicket(result.data);
      else setError(result.message);
    } catch {
      setError("Connexion perdue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }, []);

  const stopScan = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stopScan, [stopScan]);

  async function startScan() {
    setError(null);
    try {
      const Detector = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
      const detector = new Detector({ formats: ["qr_code"] });
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      setScanning(true);
      await new Promise((r) => requestAnimationFrame(r));
      const el = video.current;
      if (!el) return;
      el.srcObject = stream.current;
      await el.play();
      const tick = async () => {
        if (!stream.current) return;
        try {
          const codes = await detector.detect(el);
          const code = codes[0]?.rawValue;
          if (code) {
            stopScan();
            setValue(code);
            void search(code);
            return;
          }
        } catch {
          // Frame not ready: try the next one.
        }
        setTimeout(tick, 250);
      };
      void tick();
    } catch {
      stopScan();
      setError("Caméra indisponible. Saisissez la référence à la main.");
    }
  }

  async function use() {
    if (!ticket) return;
    setBusy(true);
    setError(null);
    try {
      const result = await markTicketUsedAction({ id: ticket.id });
      if (result.ok) {
        setDone(`${ticket.reference} validé.`);
        setTicket({ ...ticket, status: "used" });
        setValue("");
      } else {
        setError(result.message);
      }
    } catch {
      setError("Connexion perdue. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const usable = ticket?.status === "confirmed";
  const reason: Record<TicketLookup["status"], string | null> = {
    confirmed: null,
    pending: "Ce billet n’est pas encore confirmé : confirmez-le d’abord dans « Billets journée ».",
    used: "Ce billet a déjà été utilisé.",
    declined: "Cette demande a été refusée.",
    cancelled: "Ce billet est annulé.",
  };

  return (
    <div className="grid max-w-xl gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) void search(value);
        }}
        className="a-panel grid gap-3 p-5"
      >
        <label htmlFor="v-ref" className="text-accent-800 text-sm font-semibold">
          Référence du billet
        </label>
        <input
          id="v-ref"
          className="a-input a-mono"
          placeholder="AQP-2026-0001"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="a-btn a-btn-primary" disabled={busy || !value.trim()}>
            Vérifier
          </button>
          {canScan ? (
            <button
              type="button"
              className="a-btn a-btn-secondary"
              onClick={scanning ? stopScan : startScan}
            >
              {scanning ? "Arrêter la caméra" : "Scanner le QR code"}
            </button>
          ) : null}
        </div>
        {scanning ? (
          <video
            ref={video}
            muted
            playsInline
            className="aspect-square w-full max-w-sm bg-black object-cover"
          />
        ) : null}
      </form>

      {error ? <InlineError>{error}</InlineError> : null}
      {done ? (
        <p
          role="status"
          className="border-primary-300 bg-primary-50 text-primary-800 rounded-xl border px-4 py-3 font-semibold"
        >
          {done}
        </p>
      ) : null}

      {ticket ? (
        <section className="a-panel p-5" aria-label="Billet trouvé">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="a-mono text-accent-800 text-lg font-bold">{ticket.reference}</p>
            <StatusBadge tone={dayPassStatusTone[ticket.status]}>
              {dayPassStatusLabel[ticket.status]}
            </StatusBadge>
          </div>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted text-sm">Client</dt>
              <dd className="font-semibold">{ticket.fullName}</dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">Groupe</dt>
              <dd className="font-semibold">
                {ticket.adults} adulte(s)
                {ticket.children > 0 ? `, ${ticket.children} enfant(s)` : ""}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-ink-muted text-sm">Date de visite</dt>
              <dd className="font-semibold first-letter:uppercase">
                {formatLong(ticket.visitDate)}
                {ticket.isToday ? " · aujourd’hui" : ""}
              </dd>
            </div>
          </dl>
          {!ticket.isToday && usable ? (
            <p className="mt-3 rounded-xl border border-[#e8c97a] bg-[#fff8e5] px-3.5 py-2.5 text-sm font-medium text-[#6b4a00]">
              Attention : ce billet n’est pas pour aujourd’hui.
            </p>
          ) : null}
          {reason[ticket.status] ? (
            <p className="text-ink-muted mt-3 text-sm">{reason[ticket.status]}</p>
          ) : null}
          {usable && canHandle ? (
            <button
              type="button"
              className="a-btn a-btn-primary mt-4 w-full"
              onClick={use}
              disabled={busy}
            >
              {ticket.isToday ? "Marquer comme utilisé" : "Marquer utilisé malgré la date"}
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
