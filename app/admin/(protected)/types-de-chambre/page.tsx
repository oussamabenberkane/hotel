import { InventoryPanel } from "@/components/admin/InventoryPanel";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/authz";
import { getInventory } from "@/lib/queries/admin/rooms";

export const metadata = { title: "Types et chambres" };

export default async function InventoryPage() {
  await requirePagePermission("roomTypes.edit");
  const types = await getInventory();
  return (
    <>
      <PageHeader
        title="Types et chambres"
        description="Les prix se règlent dans « Réglages et tarifs » (propriétaire). Rien n’est supprimé : on désactive."
      />
      <InventoryPanel types={types} />
    </>
  );
}
