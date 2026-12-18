/** Pure park rules (season, daily capacity). Season dates are recurring "MM-DD". */
export type ParkSeason = { open: string; close: string };

/**
 * True when `date` (YYYY-MM-DD) falls inside the season, both ends included.
 * A season that closes before it opens (e.g. 11-01 → 03-31) wraps over New Year.
 */
export function isInSeason(date: string, season: ParkSeason): boolean {
  const md = date.slice(5);
  if (season.open <= season.close) return md >= season.open && md <= season.close;
  return md >= season.open || md <= season.close;
}

/** Visitors already confirmed + this party must fit in the daily capacity. */
export function fitsDailyCapacity(
  alreadyConfirmed: number,
  party: number,
  capacity: number,
): boolean {
  return alreadyConfirmed + party <= capacity;
}
