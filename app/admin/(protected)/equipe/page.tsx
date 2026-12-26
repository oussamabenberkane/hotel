import { DemoDay } from "@/components/admin/ai/parts";
import { TeamBoard } from "@/components/admin/ai/TeamBoard";
import { PageHeader } from "@/components/admin/ui";
import { UsersPanel } from "@/components/admin/UsersPanel";
import { isAiDemoEnabled } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";
import { listStaff } from "@/lib/queries/admin/users";

export const metadata = { title: "Équipe" };

export default async function TeamPage() {
  const user = await requirePagePermission("users.manage");
  const users = await listStaff();
  const ai = isAiDemoEnabled();
  return (
    <>
      <PageHeader title="Équipe" description={ai ? <DemoDay /> : undefined} />
      {ai ? <TeamBoard /> : null}
      <UsersPanel users={users} currentUserId={user.id} />
    </>
  );
}
