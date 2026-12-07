import createClient, { type Middleware } from "openapi-fetch";
import type { Paths } from "./schema";
import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody | null,
  ) {
    super(body?.message ?? `HTTP ${status}`);
  }
  get code() {
    return this.body?.code;
  }
}

/**
 * عميل المتصفح. يكلم مسار /api في نفس اللوحة (BFF)، والخادم يضيف رمز الدخول
 * من كوكي httpOnly ويمرر الطلب للـ API. الرمز لا يصل لكود المتصفح أبدًا.
 */
export function createBrowserApi(opts: { locale: () => string; onUnauthorized: () => void }) {
  const client = createClient<Paths>({ baseUrl: "/api/v1" });
  const mw: Middleware = {
    onRequest({ request }) {
      request.headers.set("Accept-Language", opts.locale());
      if (request.method !== "GET" && !request.headers.has("Idempotency-Key")) {
        request.headers.set("Idempotency-Key", crypto.randomUUID());
      }
      return request;
    },
    onResponse({ response }) {
      if (response.status === 401) opts.onUnauthorized();
      return response;
    },
  };
  client.use(mw);
  return client;
}

export type BrowserApi = ReturnType<typeof createBrowserApi>;

/** يرجع data أو يرمي ApiError، لاستخدامه داخل TanStack Query. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || !result.response.ok) {
    throw new ApiError(result.response.status, (result.error as ApiErrorBody | undefined) ?? null);
  }
  return result.data as T;
}
