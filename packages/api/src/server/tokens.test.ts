import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refreshTokens } from "./tokens";

beforeEach(() => vi.stubEnv("API_ORIGIN", "http://api.test"));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("refreshTokens", () => {
  it("sends one refresh for concurrent callers with the same token", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 10));
      return new Response(JSON.stringify({ accessToken: "a2", refreshToken: "r2", expiresInS: 900 }), { status: 200 });
    }));
    const [a, b, c] = await Promise.all([refreshTokens("r1"), refreshTokens("r1"), refreshTokens("r1")]);
    expect(calls).toBe(1);
    expect(a).toEqual(b);
    expect(c?.refreshToken).toBe("r2");
    // a late request with the old cookie reuses the same pair
    expect((await refreshTokens("r1"))?.accessToken).toBe("a2");
    expect(calls).toBe(1);
  });

  it("returns null when auth refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    expect(await refreshTokens("dead")).toBeNull();
  });
});
