import { asc } from "drizzle-orm";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { SettingsForms } from "@/components/admin/SettingsForms";
import { SETTING_LABELS } from "@/lib/admin/labels";
import { can, requirePagePermission } from "@/lib/authz";
import { formatDA } from "@/lib/format";
import { getDb } from "@/lib/db";
import { roomTypes } from "@/lib/db/schema";
import { getSettingsScreen } from "@/lib/queries/admin/settings";

export const metadata = { title: "Réglages et tarifs" };

function describe(key: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (key.startsWith("room_type.price")) return `${formatDA(Number(value))} / nuit`;
  if (key === "daypass.prices") {
    const v = value as { adult: number; child: number; family: number };
    return `adulte ${formatDA(v.adult)}, enfant ${formatDA(v.child)}, famille ${formatDA(v.family)}`;
  }
  if (key === "park.season" || key === "park.hours") {
    const v = value as { open: string; close: string };
    return `${v.open} → ${v.close}`;
  }
  return String(value);
}

function auditLabel(key: string): string {
  if (key.startsWith("room_type.price:")) return `Prix de la chambre « ${key.split(":")[1]} »`;
  return SETTING_LABELS[key] ?? key;
}

export default async function SettingsPage() {
  const user = await requirePagePermission("settings.edit");
  const [{ settings, audit }, types] = await Promise.all([
    getSettingsScreen(),
    getDb()
      .select({ id: roomTypes.id, name: roomTypes.name, basePriceDzd: roomTypes.basePriceDzd })
      .from(roomTypes)
      .orderBy(asc(roomTypes.sortOrder), asc(roomTypes.name)),
  ]);

  return (
    <>
      <PageHeader
        title="Réglages et tarifs"
        description="Les prix modifiés ici apparaissent sur le site public dans les minutes qui suivent. Chaque changement est enregistré."
      />
      <SettingsForms
        values={{
          capacity: settings["park.daily_capacity"],
          season: settings["park.season"],
          hours: settings["park.hours"],
          checkIn: settings["hotel.check_in_time"],
          checkOut: settings["hotel.check_out_time"],
          passPrices: settings["daypass.prices"],
        }}
        roomTypes={types}
        canEditPrices={can(user.role, "prices.edit")}
      />
      <Panel title="Derniers changements" className="mt-5" flush>
        {audit.length === 0 ? (
          <EmptyState title="Aucun changement enregistré">
            Les modifications de réglages et de prix apparaîtront ici.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Quand</th>
                  <th scope="col">Réglage</th>
                  <th scope="col">Avant</th>
                  <th scope="col">Après</th>
                  <th scope="col">Par</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap">
                      {new Intl.DateTimeFormat("fr-FR", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Africa/Algiers",
                      }).format(a.createdAt)}
                    </td>
                    <td className="text-accent-800 font-semibold">{auditLabel(a.key)}</td>
                    <td className="text-ink-muted">{describe(a.key, a.oldValue)}</td>
                    <td>{describe(a.key, a.newValue)}</td>
                    <td>{a.actorName ?? "Système"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
