import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

/** Opens the reservation calendar with this room already chosen. */
export function RequestRoomButton({ slug, label }: { slug: string; label: string }) {
  return (
    <Link
      href={`/reservation?room=${encodeURIComponent(slug)}`}
      className={buttonClasses("secondary", "md")}
    >
      {label}
    </Link>
  );
}
