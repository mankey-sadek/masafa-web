// فحص الحياة لـ Kubernetes (liveness/readiness). لا يلمس الـ API ولا الجلسة.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" });
}
