import { describe, expect, it } from "vitest";
import { formatNumber } from "./numbers";

describe("formatNumber", () => {
  it("uses Arabic-Indic digits in Arabic, like prices", () => {
    expect(formatNumber(1271, "ar")).toBe("١٬٢٧١");
    expect(formatNumber(1271, "en")).toBe("1,271");
  });
});
