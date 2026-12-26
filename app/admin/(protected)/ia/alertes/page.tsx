import { AlertsBoard } from "@/components/admin/ai/AlertsBoard";
import { DemoDay } from "@/components/admin/ai/parts";
import { PageHeader } from "@/components/admin/ui";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Alertes" };

export default async function AlertsPage() {
  assertAiDemo();
  await requirePagePermission("ai.view");
  return (
    <>
      <PageHeader title="Alertes" description={<DemoDay />} />
      <AlertsBoard />
    </>
  );
}
