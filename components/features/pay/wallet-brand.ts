import type { PayoutMethod } from "@/services/api/payout-account";

/** Brand colours of the two wallets, as drawn on the pay account card. Not palette tokens. */
export const GCASH_BLUE = "#0A5BD8";
export const MAYA_GREEN = "#00A651";

/** The wallet's own name, the letter on its logo tile and the tile's colour. */
export const WALLET_BRAND: Record<PayoutMethod, { name: string; mark: string; color: string }> = {
  PH_GCASH: { name: "GCash", mark: "G", color: GCASH_BLUE },
  PH_PAYMAYA: { name: "Maya", mark: "M", color: MAYA_GREEN },
};
