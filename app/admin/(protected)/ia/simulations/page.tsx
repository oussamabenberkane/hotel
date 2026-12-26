import { DrillCentre } from "@/components/admin/ai/DrillCentre";
import { PageHeader } from "@/components/admin/ui";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Simulations" };

export default async function DrillsPage() {
  assertAiDemo();
  await requirePagePermission("ai.view");
  return (
    <>
      <PageHeader
        title="Simulations"
        description="Jouez un danger du premier signe jusqu’à la fin, ou testez votre équipe. Rien ici ne touche la vue en direct. Durées et chiffres donnés en exemple."
      />
      <DrillCentre />
    </>
  );
}
