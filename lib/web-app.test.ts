import { describe, expect, it } from "vitest";

import { DEFAULT_WEB_APP_URL, isDashboardUrl } from "./web-app";

// app/manager.tsx writes the manager's session into every page its WebView
// opens, so only the dashboard's own address may open there.
describe("isDashboardUrl", () => {
  const BASE = "https://linara.ph";

  it.each([
    "https://linara.ph",
    "https://linara.ph/",
    "https://linara.ph/manager/pass?x=1#y",
    "https://linara.ph?mode=signup",
    "https://linara.ph#top",
  ])("keeps %s in the app", (url) => {
    expect(isDashboardUrl(url, BASE)).toBe(true);
  });

  it.each([
    "https://linara.ph.evil.example/manager/pass",
    "https://linara.photos/",
    "https://linara.phish.example",
    "https://linara.ph@evil.example/",
    "https://linara.ph:8443/",
    "https://linara.ph\\@evil.example/",
    "http://linara.ph/",
    "https://evil.example/?u=https://linara.ph/",
    "javascript:alert(1)",
    "",
  ])("sends %j outside the app", (url) => {
    expect(isDashboardUrl(url, BASE)).toBe(false);
  });

  it("works with a dev server's address and port", () => {
    expect(isDashboardUrl("http://10.0.2.2:8080/login", "http://10.0.2.2:8080")).toBe(true);
    expect(isDashboardUrl("http://10.0.2.2:80801/login", "http://10.0.2.2:8080")).toBe(false);
  });
});

it("a build without EXPO_PUBLIC_WEB_APP_URL uses the live domain", () => {
  expect(DEFAULT_WEB_APP_URL).toBe("https://linara.ph");
});
