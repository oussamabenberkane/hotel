"use client";

import { useId, useState } from "react";
import {
  addInternalNoteAction,
  assignRoomsAction,
  moveRoomAction,
  setReservationRoomTypeAction,
  transitionReservationAction,
  unassignRoomsAction,
} from "@/lib/actions/admin/reservations";
import { reservationActionLabel } from "@/lib/admin/labels";
import { formatDA } from "@/lib/format";
import { formatDay } from "@/lib/dates";
import type { ReservationStatus } from "@/lib/db/schema";
import type { FreeRoom, TypeAvailability } from "@/lib/queries/admin/reservations";
import { ConfirmDialog } from "./Dialog";
import { AField, InlineError, Notice, Panel } from "./ui";
import { useRunner } from "./useRunner";

export type ReservationActionsProps = {
  canHandle: boolean;
  canNote: boolean;
  reservation: {
    id: string;
    status: ReservationStatus;
    roomTypeId: string | null;
    roomsCount: number;
    checkIn: string;
    checkOut: string;
    nights: number;
  };
  roomTypes: { id: string; name: string; maxGuests: number; basePriceDzd: number }[];
  availability: Record<string, TypeAvailability>;
  assigned: { roomId: string; number: string }[];
  move: { effectiveDate: string; candidates: FreeRoom[] } | null;
  allowedTransitions: readonly ReservationStatus[];
  today: string;
};

type DialogKind = "declined" | "cancelled" | "no_show" | "checked_out" | null;

const DIALOGS: Record<
  Exclude<DialogKind, null>,
  { title: string; description: string; confirm: string; noteLabel: string; danger: boolean }
> = {
  declined: {
    title: "Refuser cette demande ?",
    description:
      "Le client est prévenu par e-mail s’il en a un. Cette décision ne peut pas être annulée.",
    confirm: "Refuser la demande",
    noteLabel: "Motif (facultatif, visible dans l’historique)",
    danger: true,
  },
  cancelled: {
    title: "Annuler cette réservation ?",
    description:
      "Les chambres attribuées sont libérées tout de suite. Cette décision ne peut pas être annulée.",
    confirm: "Annuler la réservation",
    noteLabel: "Motif (facultatif, visible dans l’historique)",
    danger: true,
  },
  no_show: {
    title: "Marquer le client absent ?",
    description:
      "Le client ne s’est pas présenté. Les chambres sont libérées et ce statut est définitif.",
    confirm: "Marquer absent",
    noteLabel: "Note (facultatif)",
    danger: true,
  },
  checked_out: {
    title: "Enregistrer le départ ?",
    description:
      "La chambre passe en ménage. Si le client part avant la date prévue, les nuits restantes sont libérées.",
    confirm: "Enregistrer le départ",
    noteLabel: "Note (facultatif)",
    danger: false,
  },
};

export function ReservationActions(props: ReservationActionsProps) {
  const { canHandle, reservation, allowedTransitions } = props;
  const [dialog, setDialog] = useState<DialogKind>(null);
  const status = useRunner();
  const can = (to: ReservationStatus) => canHandle && allowedTransitions.includes(to);

  function transition(to: ReservationStatus, note?: string, extra: Record<string, unknown> = {}) {
    status.run(
      () =>
        transitionReservationAction({ id: reservation.id, to, note: note || undefined, ...extra }),
      {
        success: `${reservationActionLabel[to] ?? "Statut modifié"} : fait.`,
        onSuccess: () => setDialog(null),
      },
    );
  }

  const isFinal = allowedTransitions.length === 0;
  const assignedCount = props.assigned.length;
  const early = reservation.status === "checked_in" && props.today < reservation.checkOut;
  const dlg = dialog ? DIALOGS[dialog] : null;

  return (
    <div className="grid gap-5">
      {!canHandle ? (
        <Notice>
          Vous pouvez consulter cette réservation. Les modifications sont réservées à la réception.
        </Notice>
      ) : null}

      {canHandle && reservation.status === "pending" ? (
        <ConfirmRequest
          {...props}
          onDecline={() => setDialog("declined")}
          onCancel={() => setDialog("cancelled")}
        />
      ) : null}

      {canHandle && (reservation.status === "confirmed" || reservation.status === "checked_in") ? (
        <RoomsPanel {...props} />
      ) : null}

      {canHandle && reservation.status === "confirmed" ? (
        <Panel title="Arrivée du client">
          {assignedCount !== reservation.roomsCount ? (
            <Notice tone="warn">
              Attribuez {reservation.roomsCount} chambre(s) avant d’enregistrer l’arrivée (
              {assignedCount} attribuée(s)).
            </Notice>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="a-btn a-btn-primary"
              disabled={status.pending || assignedCount !== reservation.roomsCount}
              onClick={() => transition("checked_in")}
            >
              {reservationActionLabel.checked_in}
            </button>
            {can("no_show") ? (
              <button
                type="button"
                className="a-btn a-btn-danger"
                onClick={() => setDialog("no_show")}
              >
                {reservationActionLabel.no_show}
              </button>
            ) : null}
            {can("cancelled") ? (
              <button
                type="button"
                className="a-btn a-btn-danger"
                onClick={() => setDialog("cancelled")}
              >
                {reservationActionLabel.cancelled}
              </button>
            ) : null}
          </div>
          {status.error && !dialog ? (
            <div className="mt-3">
              <InlineError>{status.error}</InlineError>
            </div>
          ) : null}
        </Panel>
      ) : null}

      {canHandle && reservation.status === "checked_in" ? (
        <Panel title="Départ du client">
          <p className="text-ink-muted text-sm">
            Départ prévu le {formatDay(reservation.checkOut)}.
            {early ? " Un départ anticipé libère les nuits restantes." : ""}
          </p>
          <div className="mt-3">
            <button
              type="button"
              className="a-btn a-btn-primary"
              onClick={() => setDialog("checked_out")}
            >
              {early ? "Départ anticipé" : reservationActionLabel.checked_out}
            </button>
          </div>
          {status.error && !dialog ? (
            <div className="mt-3">
              <InlineError>{status.error}</InlineError>
            </div>
          ) : null}
        </Panel>
      ) : null}

      {canHandle && isFinal ? (
        <Notice>Cette réservation est terminée : aucune action n’est possible.</Notice>
      ) : null}

      {props.canNote ? <NotePanel reservationId={reservation.id} /> : null}

      <ConfirmDialog
        open={dialog !== null}
        title={dlg?.title ?? ""}
        description={dlg?.description}
        confirmLabel={dlg?.confirm ?? ""}
        danger={dlg?.danger}
        noteLabel={dlg?.noteLabel}
        pending={status.pending}
        error={status.error}
        onConfirm={(note) => dialog && transition(dialog, note)}
        onClose={() => {
          setDialog(null);
          status.setError(null);
        }}
      />
    </div>
  );
}

/** Pending request: pick the room type, see what is free, then confirm. */
function ConfirmRequest({
  reservation,
  roomTypes,
  availability,
  onDecline,
  onCancel,
}: ReservationActionsProps & { onDecline: () => void; onCancel: () => void }) {
  const runner = useRunner();
  const [typeId, setTypeId] = useState(reservation.roomTypeId ?? "");
  const [mode, setMode] = useState<"auto" | "choose" | "later">("auto");
  const [picked, setPicked] = useState<string[]>([]);
  const [quote, setQuote] = useState("");
  const typeFieldId = useId();
  const quoteFieldId = useId();

  const type = roomTypes.find((t) => t.id === typeId);
  const free = typeId ? availability[typeId] : undefined;
  const suggested = type ? type.basePriceDzd * reservation.nights * reservation.roomsCount : null;
  const enough = free ? free.freeUnits >= reservation.roomsCount : false;
  const quoteValue = quote.trim() === "" ? undefined : Number(quote);
  const quoteInvalid =
    quoteValue !== undefined && (!Number.isInteger(quoteValue) || quoteValue < 0);
  const chooseIncomplete = mode === "choose" && picked.length !== reservation.roomsCount;

  function togglePick(id: string) {
    setPicked((list) =>
      list.includes(id)
        ? list.filter((x) => x !== id)
        : list.length < reservation.roomsCount
          ? [...list, id]
          : list,
    );
  }

  function confirm() {
    runner.run(
      async () => {
        if (typeId !== reservation.roomTypeId) {
          const changed = await setReservationRoomTypeAction({
            reservationId: reservation.id,
            roomTypeId: typeId,
          });
          if (!changed.ok) return changed;
        }
        return transitionReservationAction({
          id: reservation.id,
          to: "confirmed",
          quotedTotalDzd: quoteValue,
          ...(mode === "auto" ? { autoAssign: true } : {}),
          ...(mode === "choose" ? { roomIds: picked } : {}),
        });
      },
      { success: "Réservation confirmée. Le client est prévenu s’il a laissé un e-mail." },
    );
  }

  return (
    <Panel
      title="Répondre à la demande"
      description="Choisissez la chambre à proposer, puis confirmez."
    >
      <div className="grid gap-4">
        <AField id={typeFieldId} label="Type de chambre">
          <select
            id={typeFieldId}
            className="a-input"
            value={typeId}
            onChange={(event) => {
              setTypeId(event.target.value);
              setPicked([]);
            }}
          >
            <option value="">Choisir un type…</option>
            {roomTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({availability[t.id]?.freeUnits ?? 0} libre(s))
              </option>
            ))}
          </select>
        </AField>

        {!typeId ? (
          <Notice tone="warn">Choisissez un type de chambre pour voir les disponibilités.</Notice>
        ) : free ? (
          <div
            className={`rounded-[3px] border px-3.5 py-2.5 text-sm ${
              enough
                ? "border-primary-200 bg-primary-50 text-primary-800"
                : "border-[#e3a1b0] bg-[#fff5f7] text-[#8a1d3a]"
            }`}
            role="status"
          >
            <p className="font-semibold">
              {enough
                ? `${free.freeUnits} chambre(s) libre(s) sur ces dates, ${reservation.roomsCount} demandée(s).`
                : `Plus assez de chambres : ${free.freeUnits} libre(s) pour ${reservation.roomsCount} demandée(s).`}
            </p>
            {free.pendingOverlapping > 0 ? (
              <p className="mt-0.5">
                {free.pendingOverlapping} autre(s) demande(s) en attente chevauchent ces dates.
              </p>
            ) : null}
          </div>
        ) : null}

        {typeId && enough ? (
          <fieldset className="grid gap-2">
            <legend className="text-accent-800 mb-1 text-sm font-semibold">Chambres</legend>
            {(
              [
                ["auto", "Attribuer automatiquement (numéros les plus bas)"],
                ["choose", "Choisir les chambres"],
                ["later", "Attribuer plus tard"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="assign-mode"
                  checked={mode === value}
                  onChange={() => setMode(value)}
                />
                {label}
              </label>
            ))}
            {mode === "choose" ? (
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Chambres libres">
                {free?.freeRooms.map((room) => (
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
                      onChange={() => togglePick(room.id)}
                    />
                    {room.number}
                  </label>
                ))}
              </div>
            ) : null}
          </fieldset>
        ) : null}

        <AField
          id={quoteFieldId}
          label="Total proposé (DA)"
          hint={
            suggested != null
              ? `Calculé : ${formatDA(suggested)} (${reservation.nights} nuit(s) × ${reservation.roomsCount} chambre(s)). Laissez vide pour l’appliquer.`
              : "Choisissez un type pour voir le total calculé."
          }
          error={quoteInvalid ? "Entrez un montant entier en dinars." : undefined}
        >
          <input
            id={quoteFieldId}
            inputMode="numeric"
            className="a-input"
            value={quote}
            onChange={(event) => setQuote(event.target.value.replace(/[^\d]/g, ""))}
            aria-invalid={quoteInvalid}
          />
        </AField>

        {runner.error ? <InlineError>{runner.error}</InlineError> : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="a-btn a-btn-primary"
            disabled={runner.pending || !typeId || !enough || quoteInvalid || chooseIncomplete}
            onClick={confirm}
          >
            {runner.pending ? "Confirmation…" : reservationActionLabel.confirmed}
          </button>
          <button type="button" className="a-btn a-btn-danger" onClick={onDecline}>
            {reservationActionLabel.declined}
          </button>
          <button type="button" className="a-btn a-btn-quiet" onClick={onCancel}>
            Annuler la demande
          </button>
        </div>
      </div>
    </Panel>
  );
}

/** Rooms of a confirmed or in-house reservation: assign, release, move, change type. */
function RoomsPanel({
  reservation,
  roomTypes,
  availability,
  assigned,
  move,
}: ReservationActionsProps) {
  const runner = useRunner();
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState(assigned[0]?.roomId ?? "");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [typeId, setTypeId] = useState(reservation.roomTypeId ?? "");
  const fromId = useId();
  const toId = useId();
  const reasonId = useId();
  const typeFieldId = useId();

  const typeFree = reservation.roomTypeId ? availability[reservation.roomTypeId] : undefined;
  const remaining = reservation.roomsCount - assigned.length;
  const assignable = (typeFree?.freeRooms ?? []).filter(
    (r) => !assigned.some((a) => a.roomId === r.id),
  );
  const canChangeType = reservation.status === "confirmed" && assigned.length === 0;
  const candidates = (move?.candidates ?? []).filter((r) => r.id !== from);

  return (
    <Panel
      title="Chambres"
      description={`${assigned.length} attribuée(s) sur ${reservation.roomsCount}.`}
    >
      <div className="grid gap-5">
        {assigned.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {assigned.map((room) => (
              <li
                key={room.roomId}
                className="border-primary-300 bg-primary-50 text-primary-800 flex items-center gap-2 rounded-[3px] border py-1 pr-1 pl-3 font-semibold"
              >
                Chambre {room.number}
                {reservation.status === "confirmed" ? (
                  <button
                    type="button"
                    className="a-btn a-btn-quiet a-btn-sm"
                    disabled={runner.pending}
                    onClick={() =>
                      runner.run(
                        () =>
                          unassignRoomsAction({
                            reservationId: reservation.id,
                            roomIds: [room.roomId],
                          }),
                        { success: `Chambre ${room.number} retirée.` },
                      )
                    }
                    aria-label={`Retirer la chambre ${room.number}`}
                  >
                    Retirer
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {canChangeType ? (
          <div className="flex flex-wrap items-end gap-2">
            <AField id={typeFieldId} label="Type de chambre" className="min-w-56 flex-1">
              <select
                id={typeFieldId}
                className="a-input"
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
              >
                {roomTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({availability[t.id]?.freeUnits ?? 0} libre(s))
                  </option>
                ))}
              </select>
            </AField>
            <button
              type="button"
              className="a-btn a-btn-secondary"
              disabled={runner.pending || !typeId || typeId === reservation.roomTypeId}
              onClick={() =>
                runner.run(
                  () =>
                    setReservationRoomTypeAction({
                      reservationId: reservation.id,
                      roomTypeId: typeId,
                    }),
                  {
                    success: "Type de chambre modifié.",
                  },
                )
              }
            >
              Changer le type
            </button>
          </div>
        ) : null}

        {remaining > 0 && reservation.status === "confirmed" ? (
          <div>
            <p className="text-accent-800 mb-1.5 text-sm font-semibold">
              Attribuer {remaining} chambre(s) parmi les {assignable.length} libre(s)
            </p>
            {assignable.length === 0 ? (
              <p className="text-ink-muted text-sm">
                Aucune chambre libre de ce type sur ces dates.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chambres libres">
                {assignable.map((room) => (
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
                            : list.length < remaining
                              ? [...list, room.id]
                              : list,
                        )
                      }
                    />
                    {room.number}
                  </label>
                ))}
              </div>
            )}
            <button
              type="button"
              className="a-btn a-btn-primary mt-3"
              disabled={runner.pending || picked.length === 0}
              onClick={() =>
                runner.run(
                  () => assignRoomsAction({ reservationId: reservation.id, roomIds: picked }),
                  {
                    success: "Chambres attribuées.",
                    onSuccess: () => setPicked([]),
                  },
                )
              }
            >
              Attribuer
            </button>
          </div>
        ) : null}

        {assigned.length > 0 && move ? (
          <form
            className="border-t border-[var(--a-line-soft)] pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              runner.run(
                () =>
                  moveRoomAction({
                    reservationId: reservation.id,
                    fromRoomId: from,
                    toRoomId: to,
                    effectiveDate: move.effectiveDate,
                    reason,
                  }),
                {
                  success: "Chambre changée.",
                  onSuccess: () => {
                    setTo("");
                    setReason("");
                  },
                },
              );
            }}
          >
            <p className="text-accent-800 mb-2 text-sm font-semibold">
              Changer de chambre (même type)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField id={fromId} label="Chambre actuelle">
                <select
                  id={fromId}
                  className="a-input"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                >
                  {assigned.map((a) => (
                    <option key={a.roomId} value={a.roomId}>
                      {a.number}
                    </option>
                  ))}
                </select>
              </AField>
              <AField
                id={toId}
                label="Nouvelle chambre"
                hint={`Libres dès le ${formatDay(move.effectiveDate)}.`}
              >
                <select
                  id={toId}
                  className="a-input"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                >
                  <option value="">Choisir…</option>
                  {candidates.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.number} (étage {r.floor})
                    </option>
                  ))}
                </select>
              </AField>
              <AField id={reasonId} label="Motif" className="sm:col-span-2">
                <input
                  id={reasonId}
                  className="a-input"
                  value={reason}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex. : climatisation en panne"
                />
              </AField>
            </div>
            <button
              type="submit"
              className="a-btn a-btn-secondary mt-3"
              disabled={runner.pending || !from || !to || reason.trim() === ""}
            >
              Changer de chambre
            </button>
          </form>
        ) : null}

        {runner.error ? <InlineError>{runner.error}</InlineError> : null}
      </div>
    </Panel>
  );
}

function NotePanel({ reservationId }: { reservationId: string }) {
  const runner = useRunner();
  const [note, setNote] = useState("");
  const id = useId();
  return (
    <Panel title="Note interne" description="Visible par l’équipe seulement, jamais par le client.">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          runner.run(() => addInternalNoteAction({ reservationId, note }), {
            success: "Note ajoutée.",
            onSuccess: () => setNote(""),
          });
        }}
        className="grid gap-3"
      >
        <label htmlFor={id} className="sr-only">
          Note
        </label>
        <textarea
          id={id}
          className="a-input"
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
        />
        {runner.error ? <InlineError>{runner.error}</InlineError> : null}
        <div>
          <button
            type="submit"
            className="a-btn a-btn-secondary"
            disabled={runner.pending || note.trim() === ""}
          >
            Ajouter la note
          </button>
        </div>
      </form>
    </Panel>
  );
}
