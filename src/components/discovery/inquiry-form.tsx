"use client";

import { useState, type FormEvent } from "react";
import type { StayInquiry } from "@/lib/discovery/contracts";
import styles from "./discovery.module.css";

export function InquiryForm({ hotelId, hotelName, isDemo }: { hotelId: string; hotelName: string; isDemo: boolean }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const inquiry: StayInquiry = {
      hotelId,
      fullName: String(fields.get("fullName") ?? "").trim(),
      email: String(fields.get("email") ?? "").trim(),
      phone: String(fields.get("phone") ?? "").trim(),
      arrivalDate: String(fields.get("arrivalDate") ?? ""),
      departureDate: String(fields.get("departureDate") ?? ""),
      guests: Number(fields.get("guests")),
      message: String(fields.get("message") ?? "").trim(),
    };
    if (inquiry.departureDate <= inquiry.arrivalDate) {
      setError("La date de départ doit suivre la date d’arrivée.");
      setDraft("");
      return;
    }
    setError("");
    setCopied(false);
    if (!isDemo) {
      setSending(true);
      try {
        const response = await fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(inquiry) });
        if (!response.ok) throw new Error("submission failed");
        setSent(true);
        setDraft("");
      } catch { setError("Envoi impossible pour le moment. Veuillez réessayer."); }
      finally { setSending(false); }
      return;
    }
    setDraft(`Demande de séjour — ${hotelName}\nNom : ${inquiry.fullName}\nE-mail : ${inquiry.email}\nTéléphone : ${inquiry.phone || "Non renseigné"}\nArrivée souhaitée : ${inquiry.arrivalDate}\nDépart souhaité : ${inquiry.departureDate}\nVoyageurs : ${inquiry.guests}\nMessage : ${inquiry.message || "Aucun détail supplémentaire"}`);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setError("Copie impossible. Sélectionnez le texte de la demande pour le copier.");
    }
  }

  return <>
    <p className={styles.inquiryNotice}>{isDemo ? "Prototype : votre demande sera préparée ici, puis vous pourrez la copier. Elle n’est pas envoyée à Aqua Hotel." : "Votre demande sera transmise à l’équipe de cet hôtel. Elle ne constitue pas une réservation."}</p>
    <form className={styles.inquiryForm} onSubmit={prepare}>
      <label>Nom complet<input name="fullName" autoComplete="name" required maxLength={100}/></label>
      <label>Adresse e-mail<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label>Téléphone <span>(facultatif)</span><input name="phone" type="tel" autoComplete="tel" maxLength={30}/></label>
      <div className={styles.dateRow}><label>Arrivée souhaitée<input name="arrivalDate" type="date" required/></label><label>Départ souhaité<input name="departureDate" type="date" required/></label></div>
      <label>Voyageurs<input name="guests" type="number" min="1" max="20" defaultValue="2" required/></label>
      <label>Votre message <span>(facultatif)</span><textarea name="message" rows={3} maxLength={1000} placeholder="Précisez vos souhaits pour ce séjour"/></label>
      {error && <p className={styles.formError} role="alert">{error}</p>}
      {sent && <p role="status">Votre demande a été reçue par l’équipe de l’hôtel.</p>}
      <button type="submit" disabled={sending}>{sending ? "Envoi en cours…" : isDemo ? "Préparer ma demande" : "Envoyer ma demande"}</button>
    </form>
    {draft && <div className={styles.draft} role="status"><h3>Votre demande est prête</h3><p>Copiez ce texte pour le conserver. Aucun message n’a été envoyé.</p><textarea readOnly aria-label="Texte de votre demande" value={draft} rows={11}/><button type="button" onClick={copy}>{copied ? "Demande copiée" : "Copier la demande"}</button></div>}
  </>;
}
