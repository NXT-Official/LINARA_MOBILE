/** The live web app: the dashboard, the legal pages and where emailed links land. */
export const DEFAULT_WEB_APP_URL = "https://linara.ph";

/**
 * Whether a page belongs to the dashboard at `base` (no trailing slash).
 * A plain startsWith isn't enough: "https://linara.ph.evil.example" starts
 * with "https://linara.ph", and app/manager.tsx gives every page it opens the
 * manager's session.
 */
export function isDashboardUrl(url: string, base: string): boolean {
  if (!url.startsWith(base)) return false;
  const next = url.charAt(base.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}
