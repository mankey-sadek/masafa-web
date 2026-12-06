import { describe, expect, it } from "vitest";
import { commissionOf, formatMoney, parsePounds } from "./money";

describe("formatMoney", () => {
  it("formats piasters as EGP in English", () => {
    expect(formatMoney(12550, "en")).toMatch(/125\.50/);
    expect(formatMoney(12550, "en")).toMatch(/EGP|E£/);
  });
  it("formats with Arabic digits in Arabic", () => {
    expect(formatMoney(12550, "ar")).toContain("١٢٥");
  });
  it("rejects non-integer piasters", () => {
    expect(() => formatMoney(10.5)).toThrow(TypeError);
  });
});

describe("parsePounds", () => {
  it("parses western and Arabic digits", () => {
    expect(parsePounds("125.5")).toBe(12550);
    expect(parsePounds("١٢٥٫٥")).toBe(12550);
    expect(parsePounds("1,000")).toBe(100000);
    expect(parsePounds("-3.05")).toBe(-305);
  });
  it("returns null for invalid input", () => {
    expect(parsePounds("abc")).toBeNull();
    expect(parsePounds("1.234")).toBeNull();
    expect(parsePounds("")).toBeNull();
  });
});

describe("commissionOf", () => {
  it("applies basis-point rates and rounds to the piaster", () => {
    expect(commissionOf(10000, 1250)).toBe(1250);
    expect(commissionOf(999, 1500)).toBe(150);
  });
});
