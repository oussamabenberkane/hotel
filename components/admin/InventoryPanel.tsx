"use client";

import { useId, useState } from "react";
import {
  createRoomAction,
  updateRoomAction,
  updateRoomTypeAction,
} from "@/lib/actions/admin/inventory";
import { roomStatusLabel, roomStatusTone } from "@/lib/admin/labels";
import type { InventoryRoomType } from "@/lib/queries/admin/rooms";
import { ConfirmDialog } from "./Dialog";
import { AField, InlineError, Panel, StatusBadge } from "./ui";
import { useRunner } from "./useRunner";

type RoomRow = InventoryRoomType["rooms"][number];

function TypeCard({ type }: { type: InventoryRoomType }) {
  const edit = useRunner();
  const add = useRunner();
  const toggle = useRunner();
  const uid = useId();
  const [name, setName] = useState(type.name);
  const [maxGuests, setMaxGuests] = useState(String(type.maxGuests));
  const [description, setDescription] = useState(type.description);
  const [number, setNumber] = useState("");
  const [floor, setFloor] = useState("1");
  const [confirm, setConfirm] = useState<{ kind: "type" } | { kind: "room"; room: RoomRow } | null>(
    null,
  );

  const guests = Number(maxGuests);
  const dirty =
    name !== type.name || maxGuests !== String(type.maxGuests) || description !== type.description;
  const invalid = name.trim().length < 2 || !Number.isInteger(guests) || guests < 1 || guests > 20;

  const target = confirm?.kind === "room" ? confirm.room : null;
  const deactivating = confirm?.kind === "type" ? type.isActive : target ? target.isActive : false;

  return (
    <Panel
      title={type.name}
      description={`${type.rooms.filter((r) => r.isActive).length} chambre(s) active(s)`}
      actions={
        <div className="flex items-center gap-2">
          {!type.isActive ? <StatusBadge tone="slate">Désactivé</StatusBadge> : null}
          <button
            type="button"
            className={`a-btn a-btn-sm ${type.isActive ? "a-btn-danger" : "a-btn-secondary"}`}
            onClick={() => setConfirm({ kind: "type" })}
          >
            {type.isActive ? "Désactiver le type" : "Réactiver le type"}
          </button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          noValidate
          className="grid content-start gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (invalid || !dirty) return;
            edit.run(
              () =>
                updateRoomTypeAction({
                  id: type.id,
                  patch: { name: name.trim(), maxGuests: guests, description: description.trim() },
                }),
              { success: "Type de chambre enregistré." },
            );
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <AField id={`${uid}-n`} label="Nom">
              <input
                id={`${uid}-n`}
                className="a-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </AField>
            <AField id={`${uid}-g`} label="Capacité (pers.)">
              <input
                id={`${uid}-g`}
                inputMode="numeric"
                className="a-input"
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value.replace(/[^\d]/g, ""))}
              />
            </AField>
          </div>
          <AField id={`${uid}-d`} label="Description" hint="Affichée sur le site public.">
            <textarea
              id={`${uid}-d`}
              className="a-input"
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
            />
          </AField>
          {edit.error ? <InlineError>{edit.error}</InlineError> : null}
          <div>
            <button
              type="submit"
              className="a-btn a-btn-primary"
              disabled={edit.pending || !dirty || invalid}
            >
              Enregistrer
            </button>
          </div>
        </form>

        <div>
          <p className="text-accent-800 mb-2 text-sm font-semibold">Chambres</p>
          {type.rooms.length === 0 ? (
            <p className="text-ink-muted text-sm">Aucune chambre pour ce type.</p>
          ) : (
            <ul className="divide-y divide-[var(--a-line-soft)] rounded-[3px] border border-[var(--a-line)]">
              {type.rooms.map((room) => (
                <li key={room.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className={room.isActive ? "" : "text-ink-muted"}>
                    <span className="text-accent-800 font-semibold">{room.number}</span>
                    <span className="text-ink-muted text-sm"> · étage {room.floor}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {room.isActive ? (
                      <StatusBadge tone={roomStatusTone[room.status]}>
                        {roomStatusLabel[room.status]}
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="slate">Désactivée</StatusBadge>
                    )}
                    <button
                      type="button"
                      className={`a-btn a-btn-sm ${room.isActive ? "a-btn-quiet" : "a-btn-secondary"}`}
                      onClick={() => setConfirm({ kind: "room", room })}
                    >
                      {room.isActive ? "Désactiver" : "Réactiver"}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form
            noValidate
            className="mt-4 flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              add.run(
                () =>
                  createRoomAction({
                    roomTypeId: type.id,
                    number: number.trim(),
                    floor: Number(floor),
                  }),
                {
                  success: `Chambre ${number.trim()} ajoutée.`,
                  onSuccess: () => setNumber(""),
                },
              );
            }}
          >
            <AField id={`${uid}-rn`} label="Nouveau numéro" className="w-32">
              <input
                id={`${uid}-rn`}
                className="a-input"
                value={number}
                maxLength={10}
                onChange={(e) => setNumber(e.target.value)}
              />
            </AField>
            <AField id={`${uid}-rf`} label="Étage" className="w-24">
              <input
                id={`${uid}-rf`}
                inputMode="numeric"
                className="a-input"
                value={floor}
                onChange={(e) => setFloor(e.target.value.replace(/[^\d-]/g, ""))}
              />
            </AField>
            <button
              type="submit"
              className="a-btn a-btn-secondary"
              disabled={add.pending || number.trim() === "" || !Number.isInteger(Number(floor))}
            >
              Ajouter la chambre
            </button>
          </form>
          {add.error ? (
            <div className="mt-2">
              <InlineError>{add.error}</InlineError>
            </div>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === "type"
            ? deactivating
              ? "Désactiver ce type de chambre ?"
              : "Réactiver ce type de chambre ?"
            : deactivating
              ? `Désactiver la chambre ${target?.number} ?`
              : `Réactiver la chambre ${target?.number} ?`
        }
        description={
          deactivating
            ? "Il n’apparaît plus sur le site et ne peut plus être réservé. Les réservations existantes ne changent pas. Rien n’est supprimé."
            : "Il redevient disponible à la réservation."
        }
        confirmLabel={deactivating ? "Désactiver" : "Réactiver"}
        danger={deactivating}
        pending={toggle.pending}
        error={toggle.error}
        onConfirm={() => {
          if (!confirm) return;
          const run =
            confirm.kind === "type"
              ? () => updateRoomTypeAction({ id: type.id, patch: { isActive: !type.isActive } })
              : () =>
                  updateRoomAction({
                    id: confirm.room.id,
                    patch: { isActive: !confirm.room.isActive },
                  });
          toggle.run(run, {
            success: "Modification enregistrée.",
            onSuccess: () => setConfirm(null),
          });
        }}
        onClose={() => {
          setConfirm(null);
          toggle.setError(null);
        }}
      />
    </Panel>
  );
}

export function InventoryPanel({ types }: { types: InventoryRoomType[] }) {
  return (
    <div className="grid gap-5">
      {types.map((type) => (
        <TypeCard key={type.id} type={type} />
      ))}
    </div>
  );
}
