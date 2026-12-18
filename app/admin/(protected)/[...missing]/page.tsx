import { notFound } from "next/navigation";

/** Any unknown /admin/... URL renders the staff 404 inside the shell. */
export default function Missing() {
  notFound();
}
