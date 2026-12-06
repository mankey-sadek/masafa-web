import { describe, expect, it } from "vitest";
import { can, canAny } from "./permissions";

describe("can", () => {
  it("matches exact, resource wildcard and global wildcard", () => {
    expect(can({ permissions: ["orders:read"] }, "orders:read")).toBe(true);
    expect(can({ permissions: ["orders:*"] }, "orders:refund")).toBe(true);
    expect(can({ permissions: ["*"] }, "finance:payout")).toBe(true);
    expect(can({ permissions: ["orders:read"] }, "orders:refund")).toBe(false);
  });
  it("denies when no user", () => {
    expect(can(null, "orders:read")).toBe(false);
  });
  it("canAny", () => {
    expect(canAny({ permissions: ["drivers:read"] }, ["orders:read", "drivers:read"])).toBe(true);
  });
});
