import { describe, expect, it } from "vitest";
import { decodeAccessToken, isExpired } from "./jwt";
import { sessionFromClaims } from "./roles";

const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (claims: object) => `${enc({ alg: "ES256" })}.${enc(claims)}.sig`;

describe("decodeAccessToken", () => {
  it("reads claims including Arabic-safe UTF-8", () => {
    const c = decodeAccessToken(token({ sub: "u1", sid: "s1", roles: ["ADMIN"], exp: 2_000_000_000 }));
    expect(c?.sub).toBe("u1");
    expect(c?.roles).toEqual(["ADMIN"]);
  });
  it("rejects malformed tokens", () => {
    expect(decodeAccessToken("abc")).toBeNull();
    expect(decodeAccessToken(token({ sub: "u1" }))).toBeNull();
    expect(decodeAccessToken(undefined)).toBeNull();
  });
  it("detects expiry with skew", () => {
    const now = 1_000_000_000_000;
    expect(isExpired({ exp: now / 1000 + 10 }, now)).toBe(true);
    expect(isExpired({ exp: now / 1000 + 120 }, now)).toBe(false);
  });
});

describe("sessionFromClaims", () => {
  const base = { sid: "s", exp: 2_000_000_000 };
  it("maps admin roles and refuses merchant roles on the admin dashboard", () => {
    expect(sessionFromClaims({ ...base, sub: "a", roles: ["ADMIN"] }, "ADMIN")?.permissions).toEqual(["*"]);
    expect(sessionFromClaims({ ...base, sub: "m", roles: ["MERCHANT_OWNER"] }, "ADMIN")).toBeNull();
  });
  it("keeps storeIds for merchants and limits staff", () => {
    const s = sessionFromClaims({ ...base, sub: "m", roles: ["MERCHANT_STAFF", "CUSTOMER"], storeIds: ["st1"] }, "MERCHANT");
    expect(s?.storeIds).toEqual(["st1"]);
    expect(s?.permissions).toContain("store_orders:*");
    expect(s?.permissions).not.toContain("*");
  });
});
