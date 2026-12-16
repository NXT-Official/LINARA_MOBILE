import { describe, expect, it } from "vitest";

import { readSupportChatUrl } from "./support-chat";

describe("readSupportChatUrl", () => {
  it("keeps a Tawk direct chat link", () => {
    expect(readSupportChatUrl("https://tawk.to/chat/6745a1b2c3d4e5f6a7b8c9d0/1ie2abcd3")).toBe(
      "https://tawk.to/chat/6745a1b2c3d4e5f6a7b8c9d0/1ie2abcd3",
    );
  });

  it("trims what was pasted", () => {
    expect(readSupportChatUrl("  https://tawk.to/chat/abc123/def456\n")).toBe(
      "https://tawk.to/chat/abc123/def456",
    );
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["blank", "   "],
    ["not a URL", "tawk.to chat"],
    ["plain http", "http://tawk.to/chat/abc/def"],
    ["another site", "https://evil.example/chat/abc/def"],
    ["a look-alike host", "https://tawk.to.evil.example/chat/abc/def"],
    ["a host that only ends the same", "https://nottawk.to/chat/abc/def"],
    ["javascript", "javascript:alert(1)"],
    ["credentials in it", "https://user:pass@tawk.to/chat/abc/def"],
    ["far too long", `https://tawk.to/chat/${"a".repeat(3000)}`],
  ])("refuses %s", (_label, raw) => {
    expect(readSupportChatUrl(raw)).toBeNull();
  });

  it("accepts Tawk's own subdomains", () => {
    expect(readSupportChatUrl("https://linara.tawk.help/chat")).toBeNull();
    expect(readSupportChatUrl("https://va.tawk.to/chat/abc/def")).toBe(
      "https://va.tawk.to/chat/abc/def",
    );
  });
});
