import { AccountForm } from "@/components/admin/AccountForm";
import { PageHeader, Panel } from "@/components/admin/ui";
import { roleLabel } from "@/lib/admin/labels";
import { requireRole } from "@/lib/authz";

export const metadata = { title: "Mon compte" };

export default async function AccountPage() {
  const user = await requireRole("owner", "receptionist");
  return (
    <>
      <PageHeader
        title="Mon compte"
        description={`${user.name}, ${user.email}, ${roleLabel[user.role]}`}
      />
      <Panel
        title="Changer mon mot de passe"
        description="Vos autres sessions ouvertes seront fermées."
      >
        <AccountForm />
      </Panel>
    </>
  );
}
