"use client";

import { useState } from "react";
import { transitionDayPassAction } from "@/lib/actions/admin/day-passes";
import type { DayPassStatus } from "@/lib/db/schema";
import { ConfirmDialog } from "./Dialog";
import { InlineError } from "./ui";
import { useRunner } from "./useRunner";

type Target = "declined" | "cancelled";

const COPY: Record<Target, { title: string; description: string; confirm: string }> = {
  declined: {
    title: "Refuser ces billets ?",
    description: "Le client est prévenu par e-mail. Cette décision ne peut pas être annulée.",
    confirm: "Refuser la demande",
  },
  cancelled: {
    title: "Annuler ces billets ?",
    description:
      "Les places sont libérées pour cette date. Cette décision ne peut pas être annulée.",
    confirm: "Annuler les billets",
  },
};

/** Actions of one day-pass row. Confirming is blocked when the party no longer fits the day. */
export function DayPassActions({
  id,
  status,
  party,
  remaining,
  inSeason,
  canHandle,
}: {
  id: string;
  status: DayPassStatus;
  party: number;
  remaining: number;
  inSeason: boolean;
  canHandle: boolean;
}) {
  const runner = useRunner();
  const [dialog, setDialog] = useState<Target | null>(null);

  if (!canHandle || (status !== "pending" && status !== "confirmed")) {
    return (
      <span className="text-ink-muted text-sm">
        {canHandle ? "Aucune action" : "Lecture seule"}
      </span>
    );
  }

  const blocked = !inSeason
    ? "Hors saison"
    : party > remaining
      ? `Il reste ${remaining} place(s)`
      : null;

  function go(to: DayPassStatus, success: string, after?: () => void) {
    runner.run(() => transitionDayPassAction({ id, to }), { success, onSuccess: after });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        {status === "pending" ? (
          <>
            <button
              type="button"
              className="a-btn a-btn-primary a-btn-sm"
              disabled={runner.pending || blocked !== null}
              onClick={() => go("confirmed", "Billets confirmés.")}
            >
              Confirmer
            </button>
            <button
              type="button"
              className="a-btn a-btn-danger a-btn-sm"
              onClick={() => setDialog("declined")}
            >
              Refuser
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="a-btn a-btn-secondary a-btn-sm"
              disabled={runner.pending}
              onClick={() => go("used", "Billets marqués comme utilisés.")}
            >
              Marquer utilisé
            </button>
            <button
              type="button"
              className="a-btn a-btn-danger a-btn-sm"
              onClick={() => setDialog("cancelled")}
            >
              Annuler
            </button>
          </>
        )}
      </div>
      {status === "pending" && blocked ? (
        <p className="text-[0.8125rem] font-medium text-[#8a1d3a]">
          {blocked} : confirmation impossible.
        </p>
      ) : null}
      {runner.error && !dialog ? <InlineError>{runner.error}</InlineError> : null}
      <ConfirmDialog
        open={dialog !== null}
        title={dialog ? COPY[dialog].title : ""}
        description={dialog ? COPY[dialog].description : undefined}
        confirmLabel={dialog ? COPY[dialog].confirm : ""}
        danger
        pending={runner.pending}
        error={runner.error}
        onConfirm={() =>
          dialog &&
          go(dialog, dialog === "declined" ? "Demande refusée." : "Billets annulés.", () =>
            setDialog(null),
          )
        }
        onClose={() => {
          setDialog(null);
          runner.setError(null);
        }}
      />
    </div>
  );
}
