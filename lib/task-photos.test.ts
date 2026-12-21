import { describe, expect, it } from "vitest";

import {
  TASK_PHOTO_DAYS,
  TASK_PHOTO_LIMIT,
  addBlockReason,
  canAddPhoto,
  countdownKey,
  daysLeft,
  isPhotosTableMissing,
  photoPath,
  photoRefusal,
  photoRule,
  photoSuffix,
  sortPhotos,
  thumbPath,
} from "./task-photos";

const DAY = 24 * 60 * 60 * 1000;
const CREATED = "2026-12-03T08:00:00.000Z";
const created = Date.parse(CREATED);

describe("constants", () => {
  it("are the contract's numbers", () => {
    expect(TASK_PHOTO_DAYS).toBe(7);
    expect(TASK_PHOTO_LIMIT).toBe(5);
  });
});

describe("daysLeft", () => {
  it("is 7 the instant it is uploaded", () => {
    expect(daysLeft(CREATED, created)).toBe(7);
  });
  it("is still 7 for the first day, then 6 one millisecond later", () => {
    expect(daysLeft(CREATED, created + 1)).toBe(7);
    expect(daysLeft(CREATED, created + DAY)).toBe(6);
    expect(daysLeft(CREATED, created + DAY + 1)).toBe(6);
  });
  it("rounds a part day up (ceil), so 1h20m left still says 1 day", () => {
    const expiry = created + TASK_PHOTO_DAYS * DAY;
    expect(daysLeft(CREATED, expiry - (60 + 20) * 60 * 1000)).toBe(1);
    expect(daysLeft(CREATED, expiry - DAY)).toBe(1);
    expect(daysLeft(CREATED, expiry - DAY - 1)).toBe(2);
  });
  it("is 0 at exactly 7 days and floors there forever after", () => {
    const expiry = created + TASK_PHOTO_DAYS * DAY;
    expect(daysLeft(CREATED, expiry - 1)).toBe(1);
    expect(daysLeft(CREATED, expiry)).toBe(0);
    expect(daysLeft(CREATED, expiry + 1)).toBe(0);
    expect(daysLeft(CREATED, expiry + 400 * DAY)).toBe(0);
  });
  it("accepts a Postgres timestamp with an offset and microseconds", () => {
    expect(daysLeft("2026-12-03T16:00:00.123456+08:00", created)).toBe(7);
  });
  it("never reads as more than 7 when the phone clock is behind the server", () => {
    expect(daysLeft(CREATED, created - 3 * DAY)).toBe(TASK_PHOTO_DAYS);
    expect(daysLeft(CREATED, created - 3650 * DAY)).toBe(TASK_PHOTO_DAYS);
  });
  it("treats a blank, junk or missing date as already due: tell her to save it", () => {
    for (const bad of ["", "   ", "not a date", "2026-13-45", null, undefined]) {
      expect(daysLeft(bad as string, created)).toBe(0);
    }
  });
  it("treats a junk 'now' as due too, never NaN", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(daysLeft(CREATED, bad)).toBe(0);
    }
  });
  it("is pure ms: no daylight-saving drift across a clock change", () => {
    // US spring-forward 2026-03-08: 7 x 24h later is not 7 'calendar days' of wall clock.
    const start = "2026-03-04T12:00:00.000Z";
    const t0 = Date.parse(start);
    expect(daysLeft(start, t0 + 3 * DAY)).toBe(4);
    expect(daysLeft(start, t0 + 7 * DAY)).toBe(0);
  });
  it("always returns a whole number 0..7", () => {
    for (let ms = -2 * DAY; ms <= 9 * DAY; ms += 3_333_333) {
      const n = daysLeft(CREATED, created + ms);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(7);
    }
  });
});

describe("by plan", () => {
  const plus = (days: number) => new Date(created + days * DAY).toISOString();
  it("counts down from the photo's own date: 30 on Premium", () => {
    expect(daysLeft(CREATED, created, plus(30))).toBe(30);
    expect(daysLeft(CREATED, created + 8 * DAY, plus(30))).toBe(22);
    expect(daysLeft(CREATED, created + 30 * DAY, plus(30))).toBe(0);
    expect(daysLeft(CREATED, created - 9 * DAY, plus(30))).toBe(30);
  });
  it("a missing, junk or impossible date is 7 days", () => {
    for (const bad of [null, undefined, "", "soon", plus(-1), CREATED]) {
      expect(daysLeft(CREATED, created, bad)).toBe(7);
    }
  });
  it("adds up to the plan's number, and never on a plan with none", () => {
    const at = { online: true, busy: false };
    expect(addBlockReason({ ...at, addedCount: 14, max: 15 })).toBeNull();
    expect(addBlockReason({ ...at, addedCount: 15, max: 15 })).toBe("limit");
    expect(addBlockReason({ ...at, addedCount: 0, max: 0 })).toBe("limit");
    expect(addBlockReason({ ...at, addedCount: 0, max: Number.NaN })).toBe("limit");
  });
  it("reads the server's rule and refuses junk", () => {
    expect(photoRule({ perTask: 0, keepDays: 7 })).toEqual({ perTask: 0, keepDays: 7 });
    for (const bad of [
      null,
      "5",
      [],
      {},
      { perTask: -1, keepDays: 7 },
      { perTask: 5, keepDays: 0 },
      { perTask: "5", keepDays: 7 },
    ]) {
      expect(photoRule(bad)).toBeNull();
    }
  });
  it("reads the plan refusal", () => {
    expect(photoRefusal("Photos aren't on this plan | ticket_photos_plan")).toBe("plan");
  });
});

describe("countdownKey", () => {
  it("picks the copy for today, tomorrow and many", () => {
    expect(countdownKey(0)).toBe("today");
    expect(countdownKey(1)).toBe("tomorrow");
    expect(countdownKey(2)).toBe("many");
    expect(countdownKey(7)).toBe("many");
  });
  it("does not lie on out-of-range input", () => {
    expect(countdownKey(-5)).toBe("today");
    expect(countdownKey(Number.NaN)).toBe("today");
    expect(countdownKey(0.2)).toBe("tomorrow");
    expect(countdownKey(1.5)).toBe("many");
  });
});

describe("canAddPhoto", () => {
  const ok = { online: true, addedCount: 0, busy: false };
  it("allows the first photo", () => {
    expect(canAddPhoto(ok)).toBe(true);
    expect(addBlockReason(ok)).toBeNull();
  });
  it("allows up to the limit, then not", () => {
    expect(canAddPhoto({ ...ok, addedCount: TASK_PHOTO_LIMIT - 1 })).toBe(true);
    expect(canAddPhoto({ ...ok, addedCount: TASK_PHOTO_LIMIT })).toBe(false);
    expect(addBlockReason({ ...ok, addedCount: TASK_PHOTO_LIMIT })).toBe("limit");
    expect(canAddPhoto({ ...ok, addedCount: 99 })).toBe(false);
  });
  it("blocks offline, whatever else is true", () => {
    expect(canAddPhoto({ ...ok, online: false })).toBe(false);
    expect(addBlockReason({ ...ok, online: false, addedCount: 9, busy: true })).toBe("offline");
  });
  it("blocks while another add is in flight (double tap)", () => {
    expect(canAddPhoto({ ...ok, busy: true })).toBe(false);
    expect(addBlockReason({ ...ok, busy: true })).toBe("busy");
  });
  it("limit wins over busy so the full state is what she sees", () => {
    expect(addBlockReason({ ...ok, busy: true, addedCount: 5 })).toBe("limit");
  });
  it("fails closed on a count it cannot trust, and clamps a negative one", () => {
    expect(canAddPhoto({ ...ok, addedCount: Number.NaN })).toBe(false);
    expect(canAddPhoto({ ...ok, addedCount: -3 })).toBe(true);
  });
});

describe("photoPath", () => {
  const H = "11111111-2222-3333-4444-555555555555";
  const T = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  it("is <household>/tickets/<ticket>-<suffix>.jpg, the existing convention", () => {
    expect(photoPath(H, T, "1764748800000")).toBe(`${H}/tickets/${T}-1764748800000.jpg`);
  });
  it("is never a thumbnail path", () => {
    expect(photoPath(H, T, "abc")).not.toMatch(/\.thumb\.jpg$/);
  });
  it("refuses anything that could leave the task's prefix", () => {
    expect(() => photoPath("", T, "1")).toThrow();
    expect(() => photoPath(H, "", "1")).toThrow();
    expect(() => photoPath(H, T, "")).toThrow();
    expect(() => photoPath("../x", T, "1")).toThrow();
    expect(() => photoPath(H, `${T}/..`, "1")).toThrow();
    expect(() => photoPath(H, T, "1/../../x")).toThrow();
    expect(() => photoPath(H, T, "x.thumb")).toThrow();
    expect(() => photoPath(H, T, "a b")).toThrow();
    expect(() => photoPath(H, T, "ñ")).toThrow();
    expect(() => photoPath(` ${H}`, T, "1")).toThrow();
  });
  it("refuses non-string input", () => {
    expect(() => photoPath(null as unknown as string, T, "1")).toThrow();
    expect(() => photoPath(H, T, 5 as unknown as string)).toThrow();
  });
});

describe("photoSuffix", () => {
  it("is safe in a path and differs for two photos in the same millisecond", () => {
    const a = photoSuffix(1764748800000, 0.123456);
    const b = photoSuffix(1764748800000, 0.654321);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(() => photoPath("h", "t", a)).not.toThrow();
  });
  it("survives a junk random or clock", () => {
    expect(photoSuffix(Number.NaN, Number.NaN)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(photoSuffix(1, 1)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(photoSuffix(1, -1)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("thumbPath", () => {
  it("swaps .jpg for .thumb.jpg, as services/media-upload.ts does", () => {
    expect(thumbPath("h/tickets/t-1.jpg")).toBe("h/tickets/t-1.thumb.jpg");
    expect(thumbPath("h/tickets/t-1.JPG")).toBe("h/tickets/t-1.thumb.jpg");
    expect(thumbPath("h/tickets/t-1.jpeg")).toBe("h/tickets/t-1.thumb.jpg");
  });
  it("does not touch a .jpg in a folder name or double up a thumbnail", () => {
    expect(thumbPath("a.jpg/tickets/t-1.jpg")).toBe("a.jpg/tickets/t-1.thumb.jpg");
    expect(thumbPath("h/tickets/t-1.thumb.jpg")).toBe("h/tickets/t-1.thumb.jpg");
  });
  it("adds .thumb.jpg to a path with no extension, like the existing helper", () => {
    expect(thumbPath("h/tickets/t-1")).toBe("h/tickets/t-1.thumb.jpg");
  });
});

describe("sortPhotos", () => {
  const p = (id: string, createdAt: string) => ({ id, createdAt });
  it("puts the newest first", () => {
    const out = sortPhotos([
      p("a", "2026-12-01T00:00:00Z"),
      p("c", "2026-12-03T00:00:00Z"),
      p("b", "2026-12-02T00:00:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("is stable: equal times keep the order they came in", () => {
    const t = "2026-12-03T00:00:00Z";
    const out = sortPhotos([p("x", t), p("y", t), p("z", t), p("w", "2026-12-04T00:00:00Z")]);
    expect(out.map((x) => x.id)).toEqual(["w", "x", "y", "z"]);
  });
  it("sorts by instant, not by text, across offsets", () => {
    const out = sortPhotos([
      p("early", "2026-12-03T10:00:00+08:00"),
      p("late", "2026-12-03T05:00:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["late", "early"]);
  });
  it("puts unreadable dates last and does not throw", () => {
    const out = sortPhotos([p("bad", "nope"), p("ok", "2026-12-03T00:00:00Z"), p("blank", "")]);
    expect(out.map((x) => x.id)).toEqual(["ok", "bad", "blank"]);
  });
  it("does not change the list it was given, and handles empty", () => {
    const input = [p("a", "2026-12-01T00:00:00Z"), p("b", "2026-12-02T00:00:00Z")];
    const copy = [...input];
    sortPhotos(input);
    expect(input).toEqual(copy);
    expect(sortPhotos([])).toEqual([]);
  });
});

describe("photoRefusal", () => {
  it("reads the limit hint, wherever it sits in the text", () => {
    expect(photoRefusal("ticket_photos_limit")).toBe("limit");
    expect(photoRefusal("Max 5 photos per task\nHINT: ticket_photos_limit")).toBe("limit");
    expect(photoRefusal("TICKET_PHOTOS_LIMIT")).toBe("limit");
  });
  it("reads the path hint", () => {
    expect(photoRefusal("bad path | ticket_photos_path")).toBe("path");
  });
  it("is null for anything else, including junk input", () => {
    expect(photoRefusal("new row violates row-level security policy")).toBeNull();
    expect(photoRefusal("")).toBeNull();
    expect(photoRefusal(null)).toBeNull();
    expect(photoRefusal(undefined)).toBeNull();
    expect(photoRefusal(42 as unknown as string)).toBeNull();
    expect(photoRefusal("ticket_photos")).toBeNull();
  });
  it("does not blame the limit when both appear: limit is what she can act on", () => {
    expect(photoRefusal("ticket_photos_path ticket_photos_limit")).toBe("limit");
  });
});

describe("isPhotosTableMissing", () => {
  it("is true when the table or schema cache has no ticket_photos", () => {
    expect(isPhotosTableMissing({ code: "42P01", message: "x" })).toBe(true);
    expect(isPhotosTableMissing({ code: "PGRST205", message: "x" })).toBe(true);
    expect(
      isPhotosTableMissing({ message: "Could not find the table 'public.ticket_photos'" }),
    ).toBe(true);
    expect(
      isPhotosTableMissing({ message: 'relation "public.ticket_photos" does not exist' }),
    ).toBe(true);
  });
  it("is false for a real failure, so an outage is not hidden as 'no photos'", () => {
    expect(isPhotosTableMissing(null)).toBe(false);
    expect(isPhotosTableMissing({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isPhotosTableMissing({ message: "Failed to fetch" })).toBe(false);
    expect(isPhotosTableMissing({ code: "PGRST301", message: "JWT expired" })).toBe(false);
  });
});
