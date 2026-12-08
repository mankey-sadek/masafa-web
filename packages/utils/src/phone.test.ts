import { describe, expect, it } from "vitest";
import { normalizeEgyptPhone } from "./phone";

describe("normalizeEgyptPhone", () => {
  it("accepts common Egyptian formats", () => {
    for (const v of ["01012345678", "1012345678", "+201012345678", "00201012345678", "010 1234 5678", "٠١٠١٢٣٤٥٦٧٨"]) {
      expect(normalizeEgyptPhone(v)).toBe("+201012345678");
    }
    expect(normalizeEgyptPhone("01512345678")).toBe("+201512345678");
  });
  it("rejects invalid numbers", () => {
    for (const v of ["01312345678", "0101234567", "abc", "", "+2010123456789"]) {
      expect(normalizeEgyptPhone(v)).toBeNull();
    }
  });
});
