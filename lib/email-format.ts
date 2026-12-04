/**
 * The one email-format rule for the sign-in screens: something, an @,
 * something, a dot, something, no spaces. Sign in and forgot password both
 * ask it, and show the same message (`forgot.invalidEmail`), so a malformed
 * address is told so at once instead of after a round trip to the server
 * (QA 2026-12-02 F-07). It is a typo check, not proof the address exists.
 */
export function isEmailFormat(address: string): boolean {
  return /^\S+@\S+\.\S+$/.test(address.trim());
}
