import type { AuditEntry, AuditQuery } from "./audit-view";

const ADMIN = "00000000-0000-4000-8000-00000000a001";
const base = Date.UTC(2026, 11, 8, 9, 0);
const rows: AuditEntry[] = [
  { service: "payments", action: "PUT /v1/admin/wallets/settings/delivery-commission", path: "/v1/admin/wallets/settings/delivery-commission", body: { bps: 1000 } },
  { service: "catalog", action: "PUT /v1/admin/stores/:storeId/commission", path: "/v1/admin/stores/5b1c0e2a-0000-4000-8000-000000000001/commission", body: { commissionBps: 1500 } },
  { service: "users", action: "POST /v1/admin/drivers/:id/review", path: "/v1/admin/drivers/00000000-0000-4000-8000-0000000000d2/review", body: { decision: "APPROVE" } },
  { service: "rides", action: "POST /v1/admin/fare-rules", path: "/v1/admin/fare-rules", body: { vehicleType: "MOTORCYCLE", baseFare: 1000 } },
  { service: "notifications", action: "POST /v1/admin/campaigns", path: "/v1/admin/campaigns", body: { title: "خصم نهاية الأسبوع" } },
  { service: "auth", action: "POST /v1/admin/users/:id/block", path: "/v1/admin/users/00000000-0000-4000-8000-0000000000c1/block", body: { reason: "***" } },
].map((r, i) => ({ id: 100 - i, actorId: ADMIN, params: {}, status: i === 3 ? 201 : 200, resultId: null, ip: "10.0.0.1", createdAt: new Date(base - i * 3_600_000).toISOString(), ...r }));

/** يحاكي GET /v1/admin/audit-log (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export async function fetchMockAudit(q: AuditQuery) {
  await new Promise((r) => setTimeout(r, 120));
  const items = rows.filter(
    (r) =>
      (!(q as { actorId?: string }).actorId || r.actorId === (q as { actorId?: string }).actorId) &&
      (!q.target || r.path.toLowerCase().includes(q.target.toLowerCase())) &&
      (!q.service || r.service === q.service) &&
      (!q.method || r.action.startsWith(`${q.method} `)) &&
      (!q.from || r.createdAt.slice(0, 10) >= q.from) &&
      (!q.to || r.createdAt.slice(0, 10) <= q.to),
  );
  return { items, nextCursor: null };
}
