import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("keeps the text color next to a custom font size token", () => {
    expect(cn("text-primary-fg", "text-button")).toBe("text-primary-fg text-button");
    expect(cn("text-body-lg text-text")).toBe("text-body-lg text-text");
  });
  it("still lets a later font size win", () => {
    expect(cn("text-[14px]", "text-button")).toBe("text-button");
  });
});
