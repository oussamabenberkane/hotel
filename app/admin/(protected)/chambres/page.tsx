import Link from "next/link";
import { RoomBoard } from "@/components/admin/RoomBoard";
import { EmptyState, PageHeader, Panel } from "@/components/admin/ui";
import { can, requirePagePermission } from "@/lib/authz";
import { roomStatusLabel } from "@/lib/admin/labels";
import type { RoomStatus } from "@/lib/db/schema";
import { getRoomBoard } from "@/lib/queries/admin/rooms";

export const metadata = { title: "Chambres" };

export default async function RoomsPage() {
  const user = await requirePagePermission("rooms.status");
  const board = await getRoomBoard();
  const counts: Record<RoomStatus, number> = {
    available: 0,
    occupied: 0,
    cleaning: 0,
    maintenance: 0,
  };
  for (const f of board.floors) for (const r of f.rooms) counts[r.status]++;

  return (
    <>
      <PageHeader
        title="Chambres"
        description={
          board.total > 0
            ? (Object.keys(counts) as RoomStatus[])
                .map((s) => `${counts[s]} ${roomStatusLabel[s].toLowerCase()}`)
                .join(", ")
            : undefined
        }
        actions={
          can(user.role, "rooms.edit") ? (
            <Link href="/admin/types-de-chambre" className="a-btn a-btn-secondary">
              Gérer les chambres
            </Link>
          ) : null
        }
      />
      {board.total === 0 ? (
        <Panel>
          <EmptyState title="Aucune chambre active">
            Les chambres se créent depuis « Types et chambres » (réservé au propriétaire et aux
            administrateurs).
          </EmptyState>
        </Panel>
      ) : (
        <RoomBoard board={board} canChange={can(user.role, "rooms.status")} />
      )}
    </>
  );
}
