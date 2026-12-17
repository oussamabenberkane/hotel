"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BedDouble, Check, ConciergeBell, MapPin, MessageCircle, Minus, Plus, ReceiptText, RefreshCw, UtensilsCrossed } from "lucide-react";
import type { GuestSnapshot } from "@/lib/data/guest";
import { logoutGuest, messageAction, orderAction, requestAction, reviewAction } from "@/app/[locale]/stay/actions";
import styles from "./guest.module.css";

type Tab = "aperçu" | "restaurant" | "demandes" | "messages" | "dépenses" | "hôtel" | "avis";
const money = (value: number) => `${new Intl.NumberFormat("fr-DZ").format(value)} DZD`;
const date = (value: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
const moment = (value: string) => new Intl.DateTimeFormat("fr-DZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Algiers" }).format(new Date(value));
const orderStatus: Record<string, string> = { new: "Reçue", accepted: "Acceptée", preparing: "En préparation", delivered: "Livrée", cancelled: "Annulée" };
const requestStatus: Record<string, string> = { new: "Envoyée", assigned: "Prise en charge", resolved: "Terminée", cancelled: "Annulée" };
const tabs: { id: Tab; label: string }[] = [{ id: "aperçu", label: "Aperçu" }, { id: "restaurant", label: "Restaurant" }, { id: "demandes", label: "Demandes" }, { id: "messages", label: "Messages" }, { id: "dépenses", label: "Dépenses" }, { id: "hôtel", label: "L’hôtel" }, { id: "avis", label: "Avis" }];

export function GuestExperience({ snapshot, actorId, hotels, selectedHotelId }: { snapshot: GuestSnapshot; actorId: string; hotels: { hotelId: string; hotelName: string }[]; selectedHotelId: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("aperçu");
  const [pending, startTransition] = useTransition();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartKey, setCartKey] = useState(() => crypto.randomUUID());
  const [feedback, setFeedback] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState("");
  const [requestKind, setRequestKind] = useState("ménage");
  const [requestPriority, setRequestPriority] = useState("normal");
  const [requestDetail, setRequestDetail] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState("");
  const [messageKey, setMessageKey] = useState(() => crypto.randomUUID());
  const [rating, setRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const stay = snapshot.stay;
  const cartItems = useMemo(() => snapshot.menu.filter((item) => (cart[item.id] ?? 0) > 0).map((item) => ({ ...item, quantity: cart[item.id] })), [cart, snapshot.menu]);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.priceDzd * item.quantity, 0);
  useEffect(() => {
    const refresh = () => { if (navigator.onLine && document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); };
  }, [router]);
  function changeQuantity(id: string, amount: number) {
    setCart((previous) => { const next = { ...previous, [id]: Math.max(0, Math.min(20, (previous[id] ?? 0) + amount)) }; return next; });
    setCartKey(crypto.randomUUID()); setConfirmedOrder(""); setFeedback("");
  }
  function submitOrder() {
    if (!stay || !cartItems.length) return;
    setFeedback("");
    startTransition(async () => {
      const result = await orderAction(stay.hotelId, stay.id, cartKey, cartItems.map((item) => ({ id: item.id, quantity: item.quantity })));
      if (result.ok) { setConfirmedOrder(result.id); setCart({}); setCartKey(crypto.randomUUID()); router.refresh(); }
      else setFeedback(result.error);
    });
  }
  function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!stay) return;
    setFeedback(""); startTransition(async () => {
      const result = await requestAction(stay.hotelId, stay.id, requestKey, requestKind, requestDetail, requestPriority);
      if (result.ok) { setFeedback("Demande enregistrée par l’hôtel."); setRequestDetail(""); setRequestKey(crypto.randomUUID()); router.refresh(); }
      else setFeedback(result.error);
    });
  }
  function submitMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!stay || !message.trim()) return;
    setFeedback(""); startTransition(async () => {
      const result = await messageAction(stay.hotelId, stay.id, messageKey, message);
      if (result.ok) { setMessage(""); setMessageKey(crypto.randomUUID()); router.refresh(); }
      else setFeedback(result.error);
    });
  }
  function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!stay) return;
    setFeedback(""); startTransition(async () => {
      const result = await reviewAction(stay.hotelId, stay.id, rating, reviewBody);
      if (result.ok) { setFeedback("Avis enregistré. Merci pour votre retour."); router.refresh(); }
      else setFeedback(result.error);
    });
  }
  return <main className={styles.shell}>
    <div className={styles.topline}><span className={styles.overline}>Aqua Hotel / Espace client</span><div className={styles.topActions}>{hotels.length > 1 && <label className={styles.hotelSelect}>Hôtel <select value={selectedHotelId} onChange={(event) => router.push(`/fr/stay?hotel=${encodeURIComponent(event.target.value)}`)}>{hotels.map((hotel) => <option key={hotel.hotelId} value={hotel.hotelId}>{hotel.hotelName}</option>)}</select></label>}<button className={styles.textButton} onClick={() => router.refresh()} aria-label="Actualiser les statuts"><RefreshCw size={16} /> Actualiser</button><button className={styles.textButton} onClick={() => startTransition(async () => { await logoutGuest(); router.refresh(); })}>Déconnexion</button></div></div>
    {!stay ? <div className={styles.empty}><span className={styles.symbol}>✳</span><h1>Aucun séjour actif.</h1><p>Votre hôtel ajoutera votre séjour à cet espace lorsqu’il sera prêt. Vous pouvez le contacter pour en savoir plus.</p><Link href="/fr/explore" className={styles.primary}>Découvrir les hôtels</Link></div> : <>
      <section className={styles.hero}><div><p className={styles.overline}>{stay.status === "active" ? "Votre séjour en cours" : "Votre séjour terminé"}</p><h1>{stay.hotelName}</h1><p className={styles.heroLocation}><MapPin size={17} /> {stay.hotelCity}</p><div className={styles.dates}><div><span>Arrivée</span><strong>{date(stay.arrivalDate)}</strong></div><div><span>Départ</span><strong>{date(stay.departureDate)}</strong></div></div></div><div className={styles.roomTile}><BedDouble size={32} strokeWidth={1.5}/><span>Votre chambre</span><strong>{stay.room ?? "À confirmer"}</strong><small>{stay.status === "active" ? "L’équipe est à votre écoute pendant le séjour." : "Merci d’avoir séjourné avec nous."}</small></div></section>
      <nav className={styles.tabs} aria-label="Rubriques du séjour">{tabs.filter((item) => stay.status === "active" || !["restaurant", "demandes"].includes(item.id)).map((item) => <button key={item.id} className={tab === item.id ? styles.tabActive : ""} aria-current={tab === item.id ? "page" : undefined} onClick={() => { setTab(item.id); setFeedback(""); }}>{item.label}</button>)}</nav>
      {feedback && <p className={feedback.includes("enregistr") ? styles.success : styles.error} role="status">{feedback}</p>}
      {tab === "aperçu" && <div className={styles.content}><div className={styles.sectionHeading}><h2>{stay.status === "active" ? "Que souhaitez-vous faire ?" : "Votre séjour en bref"}</h2><p>Les informations sont mises à jour lorsque l’hôtel traite vos demandes.</p></div><div className={styles.quickGrid}>{stay.status === "active" && <><button onClick={() => setTab("restaurant")}><UtensilsCrossed/><strong>Commander</strong><span>Choisir dans la carte du restaurant</span><ArrowRight size={18}/></button><button onClick={() => setTab("demandes")}><ConciergeBell/><strong>Demander un service</strong><span>Ménage, linge ou assistance</span><ArrowRight size={18}/></button></>}<button onClick={() => setTab("messages")}><MessageCircle/><strong>Écrire à l’équipe</strong><span>{snapshot.messages.length} message{snapshot.messages.length > 1 ? "s" : ""}</span><ArrowRight size={18}/></button><button onClick={() => setTab("dépenses")}><ReceiptText/><strong>Voir les dépenses</strong><span>Commandes liées à ce séjour</span><ArrowRight size={18}/></button></div><div className={styles.activity}><h3>À suivre</h3>{snapshot.orders.filter((order) => !["delivered", "cancelled"].includes(order.status)).map((order) => <p key={order.id}><span>Commande</span><strong>{orderStatus[order.status]}</strong></p>)}{snapshot.requests.filter((request) => !["resolved", "cancelled"].includes(request.status)).map((request) => <p key={request.id}><span>{request.kind}</span><strong>{requestStatus[request.status]}</strong></p>)}{!snapshot.orders.some((order) => !["delivered", "cancelled"].includes(order.status)) && !snapshot.requests.some((request) => !["resolved", "cancelled"].includes(request.status)) && <p>Aucune action en attente.</p>}</div></div>}
      {tab === "restaurant" && stay.status === "active" && <div className={styles.content}><div className={styles.sectionHeading}><h2>La carte du restaurant</h2><p>Les prix sont indiqués en dinars algériens. Votre commande sera ajoutée aux dépenses du séjour.</p></div>{snapshot.menu.length ? <div className={styles.menuLayout}><div className={styles.menuList}>{snapshot.menu.map((item) => <article className={styles.menuItem} key={item.id}><div><h3>{item.name}</h3><p>{item.description}</p><strong>{money(item.priceDzd)}</strong></div><div className={styles.stepper}><button aria-label={`Retirer ${item.name}`} onClick={() => changeQuantity(item.id, -1)} disabled={!cart[item.id]}><Minus size={16}/></button><output aria-label={`Quantité de ${item.name}`}>{cart[item.id] ?? 0}</output><button aria-label={`Ajouter ${item.name}`} onClick={() => changeQuantity(item.id, 1)} disabled={(cart[item.id] ?? 0) >= 20}><Plus size={16}/></button></div></article>)}</div><aside className={styles.cart}><h3>Votre panier</h3>{cartItems.length ? <>{cartItems.map((item) => <p key={item.id}><span>{item.quantity} × {item.name}</span><strong>{money(item.quantity * item.priceDzd)}</strong></p>)}<div className={styles.cartTotal}><span>Total</span><strong>{money(cartTotal)}</strong></div><button className={styles.primary} disabled={pending} onClick={submitOrder}>{pending ? "Envoi…" : "Confirmer la commande"}</button><small>La confirmation apparaît seulement après enregistrement par l’hôtel.</small></> : <p>Ajoutez un plat pour préparer votre commande.</p>}{confirmedOrder && <p className={styles.success} role="status"><Check size={17}/> Commande enregistrée. Référence {confirmedOrder.slice(0, 8)}.</p>}</aside></div> : <div className={styles.emptySmall}>La carte n’est pas encore disponible pour cet hôtel.</div>}</div>}
      {tab === "demandes" && stay.status === "active" && <div className={styles.content}><div className={styles.sectionHeading}><h2>Une demande à l’équipe</h2><p>Choisissez une priorité urgente uniquement si une intervention rapide est nécessaire.</p></div><div className={styles.twoColumns}><form className={styles.form} onSubmit={submitRequest}><label>Type de service<select value={requestKind} onChange={(event) => { setRequestKind(event.target.value); setRequestKey(crypto.randomUUID()); }}><option value="ménage">Ménage</option><option value="linge">Linge</option><option value="maintenance">Maintenance</option><option value="autre">Autre</option></select></label><label>Priorité<select value={requestPriority} onChange={(event) => { setRequestPriority(event.target.value); setRequestKey(crypto.randomUUID()); }}><option value="normal">Normale</option><option value="urgent">Urgente</option></select></label><label>Détails<textarea rows={4} maxLength={1000} value={requestDetail} onChange={(event) => { setRequestDetail(event.target.value); setRequestKey(crypto.randomUUID()); }} placeholder="Précisez votre besoin" /></label><button className={styles.primary} disabled={pending}>{pending ? "Envoi…" : "Envoyer la demande"}</button></form><div className={styles.history}><h3>Vos demandes</h3>{snapshot.requests.length ? snapshot.requests.map((request) => <article key={request.id}><div><strong>{request.kind}</strong><span className={styles.badge}>{requestStatus[request.status]}</span></div><p>{request.detail || "Aucun détail ajouté."}</p><small>{request.priority === "urgent" ? "Priorité urgente · " : ""}{moment(request.createdAt)}</small></article>) : <p>Aucune demande pour ce séjour.</p>}</div></div></div>}
      {tab === "messages" && <div className={styles.content}><div className={styles.sectionHeading}><h2>Messages avec l’équipe</h2><p>Votre conversation concerne uniquement ce séjour.</p></div><div className={styles.chat}>{snapshot.messages.length ? snapshot.messages.map((item) => <div key={item.id} className={item.senderId === actorId ? styles.myMessage : styles.staffMessage}><strong>{item.senderId === actorId ? "Vous" : "L’équipe"}</strong><p>{item.body}</p><small>{moment(item.createdAt)}</small></div>) : <p>Aucun message pour le moment.</p>}</div>{stay.status === "active" ? <form className={styles.messageForm} onSubmit={submitMessage}><label htmlFor="guest-message">Votre message</label><textarea id="guest-message" rows={3} maxLength={4000} required value={message} onChange={(event) => { setMessage(event.target.value); setMessageKey(crypto.randomUUID()); }} placeholder="Écrivez à l’équipe de l’hôtel"/><button className={styles.primary} disabled={pending || !message.trim()}>{pending ? "Envoi…" : "Envoyer le message"}</button></form> : <p className={styles.muted}>La messagerie de ce séjour est close.</p>}</div>}
      {tab === "dépenses" && <div className={styles.content}><div className={styles.sectionHeading}><h2>Dépenses du séjour</h2><p>Ce relevé présente les commandes enregistrées ici. Il ne constitue pas une facture.</p></div><div className={styles.expenses}>{snapshot.orders.length ? <><div className={styles.expenseTotal}><span>Total des commandes non annulées</span><strong>{money(snapshot.orders.filter((item) => item.status !== "cancelled").reduce((sum, item) => sum + item.totalDzd, 0))}</strong></div>{snapshot.orders.map((order) => <article key={order.id}><div><strong>Commande {order.id.slice(0, 8)}</strong><small>{moment(order.createdAt)}</small></div><span>{orderStatus[order.status]}</span><strong>{money(order.totalDzd)}</strong></article>)}</> : <p>Aucune commande enregistrée pour ce séjour.</p>}</div></div>}
      {tab === "hôtel" && <div className={styles.content}><div className={styles.sectionHeading}><h2>Votre hôtel</h2><p>Les coordonnées communiquées par l’établissement.</p></div><div className={styles.info}><h3>{stay.hotelName}</h3><p><MapPin size={18}/> {stay.address || stay.hotelCity}</p>{stay.phone && <p>Téléphone : <a href={`tel:${stay.phone}`}>{stay.phone}</a></p>}{stay.email && <p>E-mail : <a href={`mailto:${stay.email}`}>{stay.email}</a></p>}{!stay.phone && !stay.email && <p>Les coordonnées ne sont pas encore renseignées. Utilisez la messagerie pendant votre séjour.</p>}</div></div>}
      {tab === "avis" && <div className={styles.content}><div className={styles.sectionHeading}><h2>Votre avis</h2><p>Un retour peut être envoyé une fois le séjour terminé.</p></div>{snapshot.review ? <div className={styles.info}><strong>Note : {snapshot.review.rating} sur 5</strong><p>{snapshot.review.body || "Aucun commentaire ajouté."}</p><small>Envoyé le {moment(snapshot.review.createdAt)}</small></div> : stay.status === "completed" ? <form className={styles.form} onSubmit={submitReview}><label>Note<select value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5,4,3,2,1].map((value) => <option key={value} value={value}>{value} sur 5</option>)}</select></label><label>Votre commentaire<textarea rows={5} maxLength={2000} value={reviewBody} onChange={(event) => setReviewBody(event.target.value)} placeholder="Racontez votre expérience"/></label><button className={styles.primary} disabled={pending}>{pending ? "Envoi…" : "Envoyer mon avis"}</button></form> : <div className={styles.emptySmall}>Le formulaire sera disponible après la fin de votre séjour.</div>}</div>}
    </>}
  </main>;
}
