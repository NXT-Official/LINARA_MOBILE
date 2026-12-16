import { describe, expect, it } from "vitest";

import en from "../locales/en/record.json";
import es from "../locales/es/record.json";
import ja from "../locales/ja/record.json";
import tl from "../locales/tl/record.json";
import zh from "../locales/zh-CN/record.json";

// "1 payslip ·" must not wrap and leave the dot at the end of a line: the
// separator is joined to the value after it with a no-break space.
const catalogs: Record<string, Record<string, unknown>> = {
  en: en.record,
  es: es.record,
  ja: ja.record,
  tl: tl.record,
  "zh-CN": zh.record,
};

describe("record payslip summary strings", () => {
  for (const [lang, record] of Object.entries(catalogs)) {
    it(`${lang}: the dot stays with the value after it`, () => {
      const lines = Object.entries(record).filter(
        ([k]) => k === "payslip" || k.startsWith("payslip_"),
      );
      expect(lines.length).toBeGreaterThan(0);
      for (const [, text] of lines) {
        expect(text).toContain("· {v2}");
        expect(text).not.toMatch(/· /);
      }
    });
  }
});
