import { LiveCentre } from "@/components/admin/ai/LiveCentre";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "En direct" };

export default async function LivePage() {
  assertAiDemo();
  await requirePagePermission("ai.view");
  return <LiveCentre />;
}
