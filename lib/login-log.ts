import { DEBUG_LOGS } from "./env";
import type { LoginErrorCode } from "./login-failure";

/**
 * A login problem, in the device log, in development builds only. `detail`
 * must never hold an email, a password or a token.
 */
export function logLogin(code: LoginErrorCode, detail = ""): void {
  if (DEBUG_LOGS) console.warn(`[login] ${code}${detail ? `: ${detail}` : ""}`);
}
