export type DayPassPrices = { adult: number; child: number; family: number };

/** Integer DZD for a stay: nightly rate × nights × rooms. */
export function quoteStay(nightlyDzd: number, nights: number, roomsCount: number): number {
  return nightlyDzd * nights * roomsCount;
}

/** The family tier applies to exactly 2 adults + 2 children; otherwise per person. */
export function isFamilyParty(adults: number, children: number): boolean {
  return adults === 2 && children === 2;
}

export function estimateDayPassTotal(
  prices: DayPassPrices,
  adults: number,
  children: number,
): number {
  if (isFamilyParty(adults, children)) return prices.family;
  return adults * prices.adult + children * prices.child;
}
