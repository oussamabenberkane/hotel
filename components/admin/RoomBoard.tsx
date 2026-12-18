"use client";

import Link from "next/link";
import { setRoomStatusAction } from "@/lib/actions/admin/inventory";
import { formatShort } from "@/lib/dates";
import { roomStatusLabel, roomStatusTone } from "@/lib/admin/labels";
import type { RoomStatus } from "@/lib/db/schema";
import type { RoomBoard as Board, BoardRoom } from "@/lib/queries/admin/rooms";
import { InlineError, StatusBadge } from "./ui";
import { useRunner } from "./useRunner";

const STATUSES: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];
const STRIPE: Record<RoomStatus, string> = {
  available: "bg-[#2f9e5b]",
  occupied: "bg-[#2f6fb8]",
  cleaning: "bg-[#d98e04]",
  maintenance: "bg-[#e0486b]",
};

function floorLabel(floor: number) {
  if (floor === 0) return "Rez-de-chaussée";
  if (floor < 0) return `Sous-sol ${Math.abs(floor)}`;
  return floor === 1 ? "1er étage" : `${floor}e étage`;
}

function RoomTile({ room, canChange }: { room: BoardRoom; canChange: boolean }) {
  const runner = useRunner();
  // A room with a checked-in guest cannot be freed by hand: the guest is checked out first.
  const locked = room.guest !== null;
  return (
    <li className="a-panel relative flex flex-col overflow-hidden">
      <span
        className={`absolute inset-y-0 left-0 w-1.5 ${STRIPE[room.status]}`}
        aria-hidden="true"
      />
      <div className="flex flex-1 flex-col gap-2 py-3 pr-3.5 pl-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-accent-800 text-2xl leading-none font-medium">
              {room.number}
            </p>
            <p className="text-ink-muted mt-1 text-[0.8125rem]">{room.roomTypeName}</p>
          </div>
          <StatusBadge tone={roomStatusTone[room.status]}>
            {roomStatusLabel[room.status]}
          </StatusBadge>
        </div>
        {room.guest ? (
          <p className="text-sm">
            <Link
              href={`/admin/reservations/${room.guest.reservationId}`}
              className="text-primary-700 font-semibold hover:underline"
            >
              {room.guest.fullName}
            </Link>
            <span className="text-ink-muted block">départ {formatShort(room.guest.checkOut)}</span>
          </p>
        ) : null}
        {canChange ? (
          <div className="mt-auto pt-1">
            <label htmlFor={`status-${room.id}`} className="sr-only">
              Statut de la chambre {room.number}
            </label>
            <select
              id={`status-${room.id}`}
              className="a-input min-h-9 py-1 text-sm"
              value={room.status}
              disabled={runner.pending}
              onChange={(event) =>
                runner.run(
                  () => setRoomStatusAction({ roomId: room.id, status: event.target.value }),
                  {
                    success: `Chambre ${room.number} : ${roomStatusLabel[event.target.value as RoomStatus].toLowerCase()}.`,
                  },
                )
              }
            >
              {STATUSES.map((s) => (
                <option key={s} value={s} disabled={s === "available" && locked}>
                  {roomStatusLabel[s]}
                  {s === "available" && locked ? " (client en séjour)" : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {runner.error ? <InlineError>{runner.error}</InlineError> : null}
      </div>
    </li>
  );
}

/** Rooms grouped by floor, like the key rack at the front desk. */
export function RoomBoard({ board, canChange }: { board: Board; canChange: boolean }) {
  return (
    <div className="grid gap-7">
      {board.floors.map(({ floor, rooms }) => (
        <section key={floor} aria-labelledby={`floor-${floor}`}>
          <h2 id={`floor-${floor}`} className="text-accent-800 mb-3 text-base font-semibold">
            {floorLabel(floor)}
            <span className="text-ink-muted ml-2 font-normal">{rooms.length} chambre(s)</span>
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-3">
            {rooms.map((room) => (
              <RoomTile key={room.id} room={room} canChange={canChange} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
