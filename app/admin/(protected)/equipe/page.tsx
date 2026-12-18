import { PageHeader } from "@/components/admin/ui";
import { UsersPanel } from "@/components/admin/UsersPanel";
import { requirePagePermission } from "@/lib/authz";
import { listStaff } from "@/lib/queries/admin/users";

export const metadata = { title: "Équipe" };

export default async function TeamPage() {
  const user = await requirePagePermission("users.manage");
  const users = await listStaff();
  return (
    <>
      <PageHeader
        title="Équipe"
        description="Les comptes ne sont jamais supprimés : on les désactive. Il reste toujours au moins un propriétaire actif."
      />
      <UsersPanel users={users} currentUserId={user.id} />
    </>
  );
}
