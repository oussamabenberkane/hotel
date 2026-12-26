import { AssistantChat } from "@/components/admin/ai/AssistantChat";
import { DemoDay } from "@/components/admin/ai/parts";
import { PageHeader } from "@/components/admin/ui";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Assistant" };

export default async function AssistantPage() {
  assertAiDemo();
  await requirePagePermission("ai.view");
  return (
    <>
      <PageHeader title="Assistant" description={<DemoDay />} />
      <AssistantChat />
    </>
  );
}
