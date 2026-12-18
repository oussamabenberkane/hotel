import { getReviews } from "@/content/reviews";
import { nav, type NavItem } from "@/content/site";

/** Anchor links for the header, mobile menu and footer; skips sections that render nothing. */
export function getNav(): NavItem[] {
  const hasReviews = getReviews().length > 0;
  return nav.filter((item) => item.href !== "#avis" || hasReviews);
}
