import { expect, it } from "vitest";
import { cairoIso } from "./dates";

it("reads the wall clock in Cairo, winter and summer", () => {
  expect(cairoIso("2026-12-27", "17:00")).toBe("2026-12-27T15:00:00.000Z");
  expect(cairoIso("2026-07-01", "17:00")).toBe("2026-07-01T14:00:00.000Z");
});
