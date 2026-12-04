import { describe, expect, it } from "vitest";

import { cleanNoticeText, noticeHasReason } from "./notice-reason";

describe("noticeHasReason", () => {
  it("refuses nothing chosen and nothing typed", () => {
    expect(noticeHasReason(null, "")).toBe(false);
    expect(noticeHasReason(undefined, "")).toBe(false);
    expect(noticeHasReason("", "")).toBe(false);
  });

  it("refuses spaces, tabs and newlines only", () => {
    expect(noticeHasReason(null, "   ")).toBe(false);
    expect(noticeHasReason(null, "\t\n \r\n")).toBe(false);
    expect(noticeHasReason(null, "  　")).toBe(false);
  });

  it("refuses zero-width and invisible characters only", () => {
    expect(noticeHasReason(null, "​")).toBe(false);
    expect(noticeHasReason(null, "​‌‍⁠﻿")).toBe(false);
    expect(noticeHasReason(null, " ​ ­ ᠎ ")).toBe(false);
    expect(noticeHasReason(null, "‮‏")).toBe(false);
  });

  it("accepts a chosen option with no text", () => {
    expect(noticeHasReason("wage", "")).toBe(true);
    expect(noticeHasReason("other", "  ​ ")).toBe(true);
  });

  it("accepts typed text with no option", () => {
    expect(noticeHasReason(null, "Mali ang sahod")).toBe(true);
    expect(noticeHasReason(null, "  a  ")).toBe(true);
  });

  it("counts an emoji as text", () => {
    expect(noticeHasReason(null, "😡")).toBe(true);
    expect(noticeHasReason(null, "​👨‍👩‍👧​")).toBe(true);
  });

  it("counts text in other scripts and a lone digit or symbol", () => {
    expect(noticeHasReason(null, "工资不对")).toBe(true);
    expect(noticeHasReason(null, "0")).toBe(true);
    expect(noticeHasReason(null, "?")).toBe(true);
  });

  it("accepts a very long note", () => {
    expect(noticeHasReason(null, "x".repeat(100_000))).toBe(true);
  });
});

describe("cleanNoticeText", () => {
  it("trims and strips invisible characters inside the words", () => {
    expect(cleanNoticeText("  ma​li  ")).toBe("mali");
    expect(cleanNoticeText("﻿​")).toBe("");
  });

  it("keeps emoji and inner spacing", () => {
    expect(cleanNoticeText(" mali 😡 ang sahod ")).toBe("mali 😡 ang sahod");
  });
});
