import { parseAmount } from "./money";

/**
 * The most a vale (cash advance) can ask for, in pesos. The database refuses
 * anything outside `amount > 0 AND amount <= 100000` (constraint
 * `vales_amount_range`, ../LINARA/supabase/fix-vale-integrity.sql).
 */
export const VALE_MAX = 100000;

/** The smallest amount the database keeps: one centavo. */
const VALE_MIN = 0.01;

export type ValeAmountCheck = "empty" | "not_a_number" | "too_small" | "too_large" | "ok";

/** Why the text a helper typed can or cannot be sent as a vale amount. */
export function validateValeAmount(text: string): ValeAmountCheck {
  if (text.trim() === "") return "empty";
  const amount = parseAmount(text);
  if (amount === null || Number.isNaN(amount)) return "not_a_number";
  if (amount < VALE_MIN) return "too_small";
  if (amount > VALE_MAX) return "too_large";
  return "ok";
}
