/**
 * The Tawk.to support chat's direct chat link (Tawk dashboard: Administration,
 * Chat Widget, Direct Chat Link), set as EXPO_PUBLIC_SUPPORT_CHAT_URL. Only an
 * https link on tawk.to itself is kept: the button opens it in the browser, so
 * a mistyped or swapped value must never send a member somewhere else.
 * Null hides the button.
 */
export function readSupportChatUrl(raw: string | undefined | null): string | null {
  const value = raw?.trim() ?? "";
  if (!value || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "tawk.to" && !host.endsWith(".tawk.to")) return null;
  return value;
}
