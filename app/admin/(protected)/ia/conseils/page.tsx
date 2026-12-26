import Link from "next/link";
import {
  CleaningAdvice,
  GuestAdvice,
  MaintenanceAdvice,
  RevenueAdvice,
} from "@/components/admin/ai/AdviceBoard";
import { DemoDay } from "@/components/admin/ai/parts";
import { PageHeader } from "@/components/admin/ui";
import { assertAiDemo } from "@/lib/ai/config";
import { requirePagePermission } from "@/lib/authz";

export const metadata = { title: "Conseils" };

const SUBJECTS = [
  { value: "revenus", label: "Prix et dépenses", View: RevenueAdvice },
  { value: "menage", label: "Ménage", View: CleaningAdvice },
  { value: "maintenance", label: "Maintenance", View: MaintenanceAdvice },
  { value: "avis", label: "Avis des clients", View: GuestAdvice },
] as const;

export default async function AdvicePage({
  searchParams,
}: {
  searchParams: Promise<{ sujet?: string | string[] }>;
}) {
  assertAiDemo();
  await requirePagePermission("ai.view");
  const { sujet } = await searchParams;
  const current = SUBJECTS.find((s) => s.value === sujet) ?? SUBJECTS[0];
  return (
    <>
      <PageHeader title="Conseils" description={<DemoDay />} />
      <nav
        aria-label="Sujets"
        className="mb-5 flex flex-wrap gap-1 border-b border-[var(--a-line)]"
      >
        {SUBJECTS.map((s) => (
          <Link
            key={s.value}
            href={`/admin/ia/conseils?sujet=${s.value}`}
            aria-current={s === current ? "page" : undefined}
            className="text-ink-muted -mb-px border-b-2 border-transparent px-3.5 py-2.5 font-semibold hover:text-[var(--a-navy)] aria-[current=page]:border-[var(--a-primary)] aria-[current=page]:text-[var(--a-navy)]"
          >
            {s.label}
          </Link>
        ))}
      </nav>
      <current.View />
    </>
  );
}
