"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions/admin/result";
import { useToast } from "./Toast";

export type RunOptions<T> = {
  /** Toast shown on success. */
  success?: string | ((data: T) => string);
  /** Called after a successful action (before the page refreshes). */
  onSuccess?: (data: T) => void;
  /** Re-render the server components after success. Defaults to true. */
  refresh?: boolean;
};

/**
 * Runs a server action, keeps its pending state and its French error message
 * (domain conflicts stay on screen next to the action), and refreshes the page on success.
 */
export function useRunner() {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    <T>(action: () => Promise<ActionResult<T>>, options: RunOptions<T> = {}) => {
      setError(null);
      startTransition(async () => {
        let result: ActionResult<T>;
        try {
          result = await action();
        } catch {
          setError("Connexion perdue. Vérifiez votre réseau puis réessayez.");
          return;
        }
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (options.success) {
          toast.success(
            typeof options.success === "function" ? options.success(result.data) : options.success,
          );
        }
        options.onSuccess?.(result.data);
        if (options.refresh !== false) router.refresh();
      });
    },
    [router, toast],
  );

  return { run, pending, error, setError };
}
