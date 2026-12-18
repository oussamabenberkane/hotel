"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { markGuestNotesSeenAction } from "@/lib/actions/admin/guest";

/** Opening the reservation counts as reading the guest's notes: clears the inbox flag. */
export function MarkNotesSeen({
  reservationId,
  unread,
}: {
  reservationId: string;
  unread: boolean;
}) {
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (!unread || done.current) return;
    done.current = true;
    markGuestNotesSeenAction({ reservationId }).then((result) => {
      if (result.ok) router.refresh();
    });
  }, [unread, reservationId, router]);
  return null;
}
