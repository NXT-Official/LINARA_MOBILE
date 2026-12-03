/**
 * The grey line under the wallet's name on the pay account card: the number
 * grouped 4-3-4 and the name on the account, " · " between them only when both
 * exist. A number that is not 11 digits is shown as typed (never cut up).
 */
export function payAccountLine(
  number: string | null | undefined,
  name: string | null | undefined,
): string {
  const rawNumber = (number ?? "").trim();
  const compact = rawNumber.replace(/[\s-]/g, "");
  const shownNumber = /^\d{11}$/.test(compact)
    ? `${compact.slice(0, 4)} ${compact.slice(4, 7)} ${compact.slice(7)}`
    : rawNumber;
  return [shownNumber, (name ?? "").trim()].filter((part) => part !== "").join(" · ");
}
