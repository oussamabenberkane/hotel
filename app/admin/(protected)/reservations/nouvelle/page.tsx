import { asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/admin/ui";
import { StaffReservationForm } from "@/components/admin/StaffReservationForm";
import { requirePagePermission } from "@/lib/authz";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { roomTypes } from "@/lib/db/schema";

export const metadata = { title: "Nouvelle réservation" };

export default async function NewReservationPage() {
  await requirePagePermission("reservations.handle");
  const types = await getDb()
    .select({
      id: roomTypes.id,
      name: roomTypes.name,
      maxGuests: roomTypes.maxGuests,
      basePriceDzd: roomTypes.basePriceDzd,
    })
    .from(roomTypes)
    .where(eq(roomTypes.isActive, true))
    .orderBy(asc(roomTypes.sortOrder), asc(roomTypes.name));
  return (
    <>
      <PageHeader
        title="Nouvelle réservation"
        description="Pour un appel téléphonique ou un client qui se présente à l’accueil."
      />
      <StaffReservationForm roomTypes={types} today={todayInAlgiers()} />
    </>
  );
}
