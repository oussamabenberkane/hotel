const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0, useGrouping: "always" });

/** Formats an amount in Algerian dinars, e.g. "12 000 DA". */
export function formatDA(amount: number): string {
  return `${number.format(amount)}\u00a0DA`;
}
