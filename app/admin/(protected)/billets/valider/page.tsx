import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { TicketValidator } from "@/components/admin/TicketValidator";
import { can, requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Valider un billet" };

export default async function ValidateTicketPage() {
  const user = await requirePagePermission("daypasses.view");
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/billets" className="text-primary-700 font-semibold hover:underline">
          ← Billets journée
        </Link>
      </p>
      <PageHeader
        title="Valider un billet"
        description="Saisissez la référence ou scannez le QR code du client, puis marquez le billet comme utilisé à l’entrée du parc."
      />
      <TicketValidator canHandle={can(user.role, "daypasses.handle")} />
    </>
  );
}
