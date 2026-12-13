import { describe, expect, it } from "vitest";
import { addDays, bpsToPercent, cairoToday, lastDays, percentToBps, fmtDate } from "./dates";

describe("dates", () => {
  it("uses Cairo day boundaries", () => {
    // 23:30 UTC on Dec 7 is already Dec 8 in Cairo (UTC+2)
    expect(cairoToday(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
  });
  it("adds days across months", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("builds inclusive ranges", () => {
    expect(lastDays(7, new Date("2026-12-08T10:00:00Z"))).toEqual({ from: "2026-12-02", to: "2026-12-08" });
  });
  it("converts basis points", () => {
    expect(bpsToPercent(1250)).toBe(12.5);
    expect(percentToBps(12.5)).toBe(1250);
  });
});

describe("fmtDate", () => {
  const f = new Intl.DateTimeFormat("en-EG", { dateStyle: "short", timeZone: "UTC" });
  it("formats valid dates and falls back on missing or invalid ones", () => {
    expect(fmtDate(f, "2026-12-13T10:00:00Z")).toBe(f.format(new Date("2026-12-13T10:00:00Z")));
    expect(fmtDate(f, undefined)).toBe("—");
    expect(fmtDate(f, null)).toBe("—");
    expect(fmtDate(f, "not a date")).toBe("—");
  });
});
