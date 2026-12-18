import { formatDay as formatDate } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import { site } from "@/content/site";
import type { DayPassRequest, Reservation } from "@/lib/db/schema";
import { hasEmail } from "@/lib/domain/email";
import { accessUrl } from "@/lib/domain/guest-token";
import type { NotifyEvent } from "@/lib/notify";

export type EmailMessage = { to: string; subject: string; text: string; html: string };
export type EmailConfig = {
  hotelEmail: string;
  baseUrl: string;
  /** The guest's access link. When omitted it is derived from the row's nonce (if it has one). */
  guestLink?: string | null;
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const dzd = formatDA;

type Row = [label: string, value: string];

/** One simple, table-free HTML layout shared by every message. */
function layout(
  title: string,
  intro: string,
  rows: Row[],
  outro: string,
  link?: { href: string; label: string },
) {
  const text = [
    intro,
    "",
    ...rows.map(([k, v]) => `${k} : ${v}`),
    "",
    outro,
    ...(link ? ["", `${link.label} : ${link.href}`] : []),
    "",
    `${site.name} – ${site.contact.phone}`,
  ].join("\n");
  const html = `<!doctype html><html lang="fr"><body style="font-family:Arial,Helvetica,sans-serif;color:#0b2a3a;max-width:560px;margin:0 auto;padding:16px">
<h2 style="margin:0 0 12px">${escapeHtml(title)}</h2>
<p>${escapeHtml(intro)}</p>
<ul style="padding-left:18px;line-height:1.6">${rows
    .map(([k, v]) => `<li><strong>${escapeHtml(k)} :</strong> ${escapeHtml(v)}</li>`)
    .join("")}</ul>
<p>${escapeHtml(outro)}</p>
${link ? `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>` : ""}
<p style="color:#5b7686;font-size:13px">${escapeHtml(site.name)} · ${escapeHtml(site.contact.phone)}</p>
</body></html>`;
  return { text, html };
}

function guests(adults: number, children: number): string {
  const a = `${adults} adulte${adults > 1 ? "s" : ""}`;
  return children > 0 ? `${a}, ${children} enfant${children > 1 ? "s" : ""}` : a;
}

function reservationRows(r: Reservation, roomName?: string | null): Row[] {
  const rows: Row[] = [
    ["Référence", r.reference],
    ["Arrivée", formatDate(r.checkIn)],
    ["Départ", formatDate(r.checkOut)],
    ["Voyageurs", guests(r.adults, r.children)],
  ];
  if (roomName) rows.push(["Chambre", roomName]);
  if (r.roomsCount > 1) rows.push(["Nombre de chambres", String(r.roomsCount)]);
  return rows;
}

function dayPassRows(d: DayPassRequest): Row[] {
  return [
    ["Référence", d.reference],
    ["Date de visite", formatDate(d.visitDate)],
    ["Visiteurs", guests(d.adults, d.children)],
    ["Estimation", dzd(d.estimatedTotalDzd)],
  ];
}

export function buildMessages(event: NotifyEvent, config: EmailConfig): EmailMessage[] {
  const admin = { href: `${config.baseUrl}/admin`, label: "Ouvrir l’espace réception" };
  const out: EmailMessage[] = [];
  const push = (to: string, subject: string, parts: { text: string; html: string }) =>
    out.push({ to, subject, ...parts });
  // A guest without an e-mail (phone / walk-in reservation) gets no message at all.
  const pushGuest = (to: string, subject: string, parts: { text: string; html: string }) => {
    if (hasEmail(to)) push(to.trim(), subject, parts);
  };
  const contactLine = (phone: string, email: string) =>
    [phone, email].filter((v) => hasEmail(v)).join(", ");

  if (event.type.startsWith("reservation.")) {
    const r = (event as Extract<NotifyEvent, { reservation: Reservation }>).reservation;
    const rows = reservationRows(r);
    const name = r.fullName;
    const href =
      config.guestLink !== undefined
        ? config.guestLink
        : accessUrl("reservation", r.accessNonce, config.baseUrl);
    const stayLink = href ? { href, label: "Suivre ma réservation" } : undefined;
    switch (event.type) {
      case "reservation.created":
        push(
          config.hotelEmail,
          `Nouvelle demande de réservation ${r.reference}`,
          layout(
            "Nouvelle demande de réservation",
            `${name} (${contactLine(r.phone, r.email)}) demande une réservation.`,
            [...rows, ...(r.message ? ([["Message", r.message]] as Row[]) : [])],
            "À confirmer ou refuser depuis l’espace réception.",
            admin,
          ),
        );
        if (r.source === "web") {
          pushGuest(
            r.email,
            `Demande reçue ${r.reference}`,
            layout(
              "Nous avons bien reçu votre demande",
              `Bonjour ${name}, votre demande de réservation est enregistrée. Ce n’est pas encore une confirmation.`,
              rows,
              "L’hôtel revient vers vous rapidement pour confirmer. Le paiement se fait à l’arrivée. Ce lien est personnel : il vous permet de suivre votre demande, d’écrire à l’hôtel ou d’annuler.",
              stayLink,
            ),
          );
        }
        break;
      case "reservation.confirmed":
        pushGuest(
          r.email,
          `Réservation confirmée ${r.reference}`,
          layout(
            "Votre réservation est confirmée",
            `Bonjour ${name}, bonne nouvelle : l’hôtel confirme votre séjour.`,
            [
              ...rows,
              ...(r.quotedTotalDzd != null
                ? ([["Total estimé", dzd(r.quotedTotalDzd)]] as Row[])
                : []),
            ],
            "Le paiement se fait à l’arrivée. Retrouvez vos dates, l’adresse et les horaires depuis le lien ci-dessous. À très bientôt !",
            stayLink,
          ),
        );
        break;
      case "reservation.declined":
        pushGuest(
          r.email,
          `Demande non retenue ${r.reference}`,
          layout(
            "Nous ne pouvons pas donner suite",
            `Bonjour ${name}, nous sommes désolés : nous ne pouvons pas accepter cette demande.`,
            rows,
            `Contactez-nous au ${site.contact.phone} pour trouver une autre date ou un autre type de chambre.`,
            stayLink,
          ),
        );
        break;
      case "reservation.cancelled":
        pushGuest(
          r.email,
          `Réservation annulée ${r.reference}`,
          layout(
            "Votre réservation est annulée",
            `Bonjour ${name}, votre réservation a été annulée.`,
            rows,
            `Une question ? Appelez-nous au ${site.contact.phone}.`,
            stayLink,
          ),
        );
        if ((event as { byGuest?: boolean }).byGuest) {
          push(
            config.hotelEmail,
            `Annulation par le client ${r.reference}`,
            layout(
              "Réservation annulée par le client",
              `${name} (${contactLine(r.phone, r.email)}) a annulé sa réservation depuis son lien.`,
              rows,
              "Les chambres éventuellement attribuées sont libérées.",
              {
                href: `${config.baseUrl}/admin/reservations/${r.id}`,
                label: "Ouvrir la réservation",
              },
            ),
          );
        }
        break;
      case "reservation.guest_note":
        push(
          config.hotelEmail,
          `Message du client ${r.reference}`,
          layout(
            "Nouveau message d’un client",
            `${name} (${contactLine(r.phone, r.email)}) écrit à propos de sa réservation.`,
            [...rows, ["Message", (event as { note: string }).note]],
            "Le message est aussi visible dans la fiche de la réservation.",
            {
              href: `${config.baseUrl}/admin/reservations/${r.id}`,
              label: "Ouvrir la réservation",
            },
          ),
        );
        break;
    }
  } else {
    const d = (event as Extract<NotifyEvent, { dayPass: DayPassRequest }>).dayPass;
    const rows = dayPassRows(d);
    const dpHref =
      config.guestLink !== undefined
        ? config.guestLink
        : accessUrl("day_pass", d.accessNonce, config.baseUrl);
    const ticketLink = dpHref ? { href: dpHref, label: "Voir mon billet" } : undefined;
    switch (event.type) {
      case "day_pass.created":
        push(
          config.hotelEmail,
          `Nouvelle demande de billets ${d.reference}`,
          layout(
            "Nouvelle demande de billets journée",
            `${d.fullName} (${contactLine(d.phone, d.email)}) demande des billets.`,
            [...rows, ...(d.message ? ([["Message", d.message]] as Row[]) : [])],
            "À confirmer ou refuser depuis l’espace réception.",
            admin,
          ),
        );
        pushGuest(
          d.email,
          `Demande de billets reçue ${d.reference}`,
          layout(
            "Nous avons bien reçu votre demande",
            `Bonjour ${d.fullName}, votre demande de billets est enregistrée. Ce n’est pas encore une confirmation.`,
            rows,
            "L’hôtel revient vers vous pour confirmer. Le paiement se fait sur place. Ce lien est personnel : il affiche l’état de votre demande et votre billet.",
            ticketLink,
          ),
        );
        break;
      case "day_pass.confirmed":
        pushGuest(
          d.email,
          `Billets confirmés ${d.reference}`,
          layout(
            "Vos billets sont confirmés",
            `Bonjour ${d.fullName}, l’hôtel confirme votre visite du parc.`,
            rows,
            "Présentez le code de votre billet à l’entrée (il reste accessible sans connexion une fois ouvert). Le paiement se fait sur place.",
            ticketLink,
          ),
        );
        break;
      case "day_pass.declined":
        pushGuest(
          d.email,
          `Demande de billets non retenue ${d.reference}`,
          layout(
            "Nous ne pouvons pas donner suite",
            `Bonjour ${d.fullName}, nous ne pouvons pas accepter cette demande pour cette date.`,
            rows,
            `Contactez-nous au ${site.contact.phone} pour choisir une autre date.`,
            ticketLink,
          ),
        );
        break;
      case "day_pass.cancelled":
        pushGuest(
          d.email,
          `Billets annulés ${d.reference}`,
          layout(
            "Vos billets sont annulés",
            `Bonjour ${d.fullName}, vos billets pour le parc ont été annulés.`,
            rows,
            `Une question ? Appelez-nous au ${site.contact.phone}.`,
            ticketLink,
          ),
        );
        if ((event as { byGuest?: boolean }).byGuest) {
          push(
            config.hotelEmail,
            `Annulation de billets par le client ${d.reference}`,
            layout(
              "Billets annulés par le client",
              `${d.fullName} (${contactLine(d.phone, d.email)}) a annulé ses billets depuis son lien.`,
              rows,
              "Les places sont libérées pour cette date.",
              { href: `${config.baseUrl}/admin/billets`, label: "Ouvrir les billets" },
            ),
          );
        }
        break;
    }
  }
  return out;
}
