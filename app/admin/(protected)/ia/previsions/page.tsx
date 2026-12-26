import { ForecastBoard } from "@/components/admin/ai/ForecastBoard";
import { DemoDay } from "@/components/admin/ai/parts";
import { PageHeader } from "@/components/admin/ui";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Prévisions" };

export default async function ForecastPage() {
  assertAiDemo();
  await requirePagePermission("ai.view");
  return (
    <>
      <PageHeader title="Prévisions" description={<DemoDay />} />
      <ForecastBoard />
    </>
  );
}
