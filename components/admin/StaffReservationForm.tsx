"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  createReservationByStaffAction,
  getAvailabilityAction,
} from "@/lib/actions/admin/reservations";
import { addDays, nightsBetween } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import type { FreeRoom } from "@/lib/queries/admin/reservations";
import { AField, InlineError, Notice, Panel } from "./ui";
import { useRunner } from "./useRunner";
import { useToast } from "./Toast";

type RoomTypeOption = { id: string; name: string; maxGuests: number; basePriceDzd: number };
type Source = "phone" | "walk_in";
type Status = "pending" | "confirmed" | "checked_in";
type Availability = { freeUnits: number; pendingOverlapping: number; freeRooms: FreeRoom[] };

const PHONE_RE = /^\+?[\d\s().-]{8,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Phone booking or walk-in entered by the desk. Phone is required, e-mail is not. */
export function StaffReservationForm({
  roomTypes,
  today,
}: {
  roomTypes: RoomTypeOption[];
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const runner = useRunner();
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  const [source, setSource] = useState<Source>("phone");
  const [status, setStatus] = useState<Status>("confirmed");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [roomTypeId, setRoomTypeId] = useState("");
  const [roomsCount, setRoomsCount] = useState(1);
  const [message, setMessage] = useState("");
  const [quote, setQuote] = useState("");
  const [mode, setMode] = useState<"auto" | "choose" | "later">("auto");
  const [picked, setPicked] = useState<string[]>([]);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const requestId = useRef(0);

  const type = roomTypes.find((t) => t.id === roomTypeId);
  const nights = checkOut > checkIn ? nightsBetween(checkIn, checkOut) : 0;
  const suggested = type && nights > 0 ? type.basePriceDzd * nights * roomsCount : null;
  const holdsRooms = status !== "pending";

  // Live availability for the chosen type and dates.
  useEffect(() => {
    if (!roomTypeId || nights <= 0 || !holdsRooms) return;
    const mine = ++requestId.current;
    getAvailabilityAction({ roomTypeId, checkIn, checkOut }).then((result) => {
      if (mine !== requestId.current) return;
      if (result.ok) {
        setAvailability(result.data);
        setAvailabilityError(null);
        setPicked([]);
      } else {
        setAvailability(null);
        setAvailabilityError(result.message);
      }
    });
  }, [roomTypeId, checkIn, checkOut, nights, holdsRooms]);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (fullName.trim().length < 2) e.fullName = "Indiquez le nom du client.";
    if (!PHONE_RE.test(phone.trim()))
      e.phone = "Le téléphone est obligatoire (au moins 8 chiffres).";
    if (email.trim() && !EMAIL_RE.test(email.trim()))
      e.email = "Cette adresse e-mail n’est pas valide.";
    if (nights <= 0) e.checkOut = "Le départ doit suivre l’arrivée.";
    if (holdsRooms && !roomTypeId) e.roomTypeId = "Choisissez un type de chambre.";
    if (status === "checked_in" && mode === "later")
      e.mode = "Attribuez les chambres pour enregistrer l’arrivée.";
    if (mode === "choose" && holdsRooms && picked.length !== roomsCount) {
      e.mode = `Choisissez ${roomsCount} chambre(s).`;
    }
    const q = quote.trim();
    if (q && !/^\d+$/.test(q)) e.quote = "Entrez un montant entier en dinars.";
    return e;
  }, [
    fullName,
    phone,
    email,
    nights,
    holdsRooms,
    roomTypeId,
    status,
    mode,
    picked,
    roomsCount,
    quote,
  ]);

  const tooFew = holdsRooms && availability !== null && availability.freeUnits < roomsCount;

  function pickSource(next: Source) {
    setSource(next);
    setStatus(next === "walk_in" ? "checked_in" : "confirmed");
    if (next === "walk_in") setCheckIn(today);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    runner.run(
      () =>
        createReservationByStaffAction({
          source,
          status,
          fullName,
          phone: phone.trim(),
          email: email.trim(),
          checkIn,
          checkOut,
          adults,
          children,
          roomTypeId: roomTypeId || undefined,
          roomsCount,
          message: message.trim() || undefined,
          quotedTotalDzd: holdsRooms && quote.trim() ? Number(quote) : undefined,
          ...(holdsRooms && mode === "auto" ? { autoAssign: true } : {}),
          ...(holdsRooms && mode === "choose" ? { roomIds: picked } : {}),
        }),
      {
        refresh: false,
        onSuccess: (data) => {
          toast.success(`Réservation ${data.reference} créée.`);
          router.push(`/admin/reservations/${data.id}`);
        },
      },
    );
  }

  const show = (key: string) => (submitted ? errors[key] : undefined);

  return (
    <form onSubmit={submit} noValidate aria-busy={runner.pending} className="grid max-w-4xl gap-5">
      <Panel title="Type de réservation">
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="text-accent-800 mb-1.5 text-sm font-semibold">Origine</legend>
            <div className="flex gap-2">
              {(
                [
                  ["phone", "Téléphone"],
                  ["walk_in", "Client sans réservation"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={`flex-1 cursor-pointer rounded-[3px] border px-3 py-2 text-center text-sm font-semibold ${
                    source === value
                      ? "border-lime-500 bg-lime-300/50 text-accent-900"
                      : "text-accent-800 hover:border-primary-500 border-[#b9ccd1] bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="source"
                    value={value}
                    checked={source === value}
                    onChange={() => pickSource(value)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <AField id={id("status")} label="État de départ">
            <select
              id={id("status")}
              className="a-input"
              value={status}
              onChange={(event) => setStatus(event.target.value as Status)}
            >
              <option value="pending">En attente (à confirmer plus tard)</option>
              <option value="confirmed">Confirmée</option>
              {source === "walk_in" ? (
                <option value="checked_in">Arrivée enregistrée</option>
              ) : null}
            </select>
          </AField>
        </div>
      </Panel>

      <Panel title="Client">
        <div className="grid gap-4 sm:grid-cols-3">
          <AField id={id("name")} label="Nom complet" error={show("fullName")}>
            <input
              id={id("name")}
              className="a-input"
              value={fullName}
              autoComplete="off"
              onChange={(e) => setFullName(e.target.value)}
              aria-invalid={Boolean(show("fullName"))}
              aria-describedby={show("fullName") ? `${id("name")}-error` : undefined}
            />
          </AField>
          <AField id={id("phone")} label="Téléphone" error={show("phone")}>
            <input
              id={id("phone")}
              type="tel"
              className="a-input"
              value={phone}
              autoComplete="off"
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(show("phone"))}
              aria-describedby={show("phone") ? `${id("phone")}-error` : undefined}
            />
          </AField>
          <AField
            id={id("email")}
            label="E-mail (facultatif)"
            hint="Sans e-mail, aucun message automatique n’est envoyé."
            error={show("email")}
          >
            <input
              id={id("email")}
              type="email"
              className="a-input"
              value={email}
              autoComplete="off"
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(show("email"))}
              aria-describedby={show("email") ? `${id("email")}-error` : undefined}
            />
          </AField>
        </div>
      </Panel>

      <Panel title="Séjour">
        <div className="grid gap-4 sm:grid-cols-4">
          <AField id={id("in")} label="Arrivée">
            <input
              id={id("in")}
              type="date"
              className="a-input"
              value={checkIn}
              min={source === "walk_in" ? today : undefined}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (e.target.value >= checkOut) setCheckOut(addDays(e.target.value, 1));
              }}
            />
          </AField>
          <AField id={id("out")} label="Départ" error={show("checkOut")}>
            <input
              id={id("out")}
              type="date"
              className="a-input"
              value={checkOut}
              min={addDays(checkIn, 1)}
              onChange={(e) => setCheckOut(e.target.value)}
              aria-invalid={Boolean(show("checkOut"))}
            />
          </AField>
          <AField id={id("adults")} label="Adultes">
            <input
              id={id("adults")}
              type="number"
              min={1}
              max={10}
              className="a-input"
              value={adults}
              onChange={(e) => setAdults(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
            />
          </AField>
          <AField id={id("children")} label="Enfants">
            <input
              id={id("children")}
              type="number"
              min={0}
              max={10}
              className="a-input"
              value={children}
              onChange={(e) => setChildren(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
            />
          </AField>
          <AField
            id={id("type")}
            label={holdsRooms ? "Type de chambre" : "Type de chambre (facultatif)"}
            error={show("roomTypeId")}
            className="sm:col-span-2"
          >
            <select
              id={id("type")}
              className="a-input"
              value={roomTypeId}
              onChange={(e) => {
                setRoomTypeId(e.target.value);
                setAvailability(null);
              }}
              aria-invalid={Boolean(show("roomTypeId"))}
            >
              <option value="">Choisir…</option>
              {roomTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {formatDA(t.basePriceDzd)} / nuit
                </option>
              ))}
            </select>
          </AField>
          <AField id={id("rooms")} label="Nombre de chambres">
            <input
              id={id("rooms")}
              type="number"
              min={1}
              max={20}
              className="a-input"
              value={roomsCount}
              onChange={(e) =>
                setRoomsCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
              }
            />
          </AField>
          {holdsRooms ? (
            <AField
              id={id("quote")}
              label="Total (DA)"
              hint={
                suggested != null
                  ? `Calculé : ${formatDA(suggested)}. Laissez vide pour l’appliquer.`
                  : undefined
              }
              error={show("quote")}
            >
              <input
                id={id("quote")}
                inputMode="numeric"
                className="a-input"
                value={quote}
                onChange={(e) => setQuote(e.target.value.replace(/[^\d]/g, ""))}
              />
            </AField>
          ) : null}
        </div>

        {holdsRooms && roomTypeId && nights > 0 ? (
          <div className="mt-4 grid gap-3" aria-live="polite">
            {availabilityError ? <InlineError>{availabilityError}</InlineError> : null}
            {availability ? (
              tooFew ? (
                <InlineError>
                  Plus assez de chambres : {availability.freeUnits} libre(s) pour {roomsCount}{" "}
                  demandée(s) sur ces dates.
                </InlineError>
              ) : (
                <Notice>
                  {availability.freeUnits} chambre(s) libre(s) sur ces dates.
                  {availability.pendingOverlapping > 0
                    ? ` ${availability.pendingOverlapping} demande(s) en attente chevauchent ces dates.`
                    : ""}
                </Notice>
              )
            ) : null}
            {availability && !tooFew ? (
              <fieldset className="grid gap-2">
                <legend className="text-accent-800 mb-1 text-sm font-semibold">Chambres</legend>
                {(
                  [
                    ["auto", "Attribuer automatiquement"],
                    ["choose", "Choisir les chambres"],
                    ["later", "Attribuer plus tard"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === value}
                      onChange={() => setMode(value)}
                    />
                    {label}
                  </label>
                ))}
                {mode === "choose" ? (
                  <div
                    className="mt-1 flex flex-wrap gap-2"
                    role="group"
                    aria-label="Chambres libres"
                  >
                    {availability.freeRooms.map((room) => (
                      <label
                        key={room.id}
                        className={`cursor-pointer rounded-[3px] border px-3 py-1.5 text-sm font-semibold ${
                          picked.includes(room.id)
                            ? "text-accent-900 border-lime-500 bg-lime-400"
                            : "text-accent-800 hover:border-primary-500 border-[#b9ccd1] bg-white"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={picked.includes(room.id)}
                          onChange={() =>
                            setPicked((list) =>
                              list.includes(room.id)
                                ? list.filter((x) => x !== room.id)
                                : list.length < roomsCount
                                  ? [...list, room.id]
                                  : list,
                            )
                          }
                        />
                        {room.number}
                      </label>
                    ))}
                  </div>
                ) : null}
                {show("mode") ? (
                  <p className="text-[0.8125rem] font-medium text-[#b42318]">{show("mode")}</p>
                ) : null}
              </fieldset>
            ) : null}
          </div>
        ) : null}

        <AField id={id("message")} label="Note (facultatif)" className="mt-4">
          <textarea
            id={id("message")}
            className="a-input"
            value={message}
            maxLength={1000}
            onChange={(e) => setMessage(e.target.value)}
          />
        </AField>
      </Panel>

      {runner.error ? <InlineError>{runner.error}</InlineError> : null}
      {submitted && Object.keys(errors).length > 0 ? (
        <InlineError>Corrigez les champs signalés ci-dessus.</InlineError>
      ) : null}

      <div className="flex gap-2">
        <button type="submit" className="a-btn a-btn-primary" disabled={runner.pending || tooFew}>
          {runner.pending ? "Création…" : "Créer la réservation"}
        </button>
      </div>
    </form>
  );
}
