// قراءة بس: كل طلب جاهز من غير مندوب بقاله أكتر من 6 دقايق لازم يكون ظاهر في تنبيهات الأدمن، يعني البحث شغال عليه.
const API = (process.env.API_URL ?? "https://api-dev.coditvision.com:8443").replace(/\/+$/, "");
const OTP = process.env.TEST_OTP ?? "424242";
if (!/dev|localhost/.test(API)) throw new Error(`refusing a non-dev API: ${API}`);
async function call(method, path, { token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}
const who = { phone: "+201099000001", app: "ADMIN" };
await call("POST", "/v1/auth/otp/send", { body: who });
const token = (await call("POST", "/v1/auth/otp/verify", { body: { ...who, code: OTP } })).accessToken;

const ready = [];
let cursor = null;
do {
  const page = await call("GET", `/v1/admin/orders?status=READY&limit=50${cursor ? `&cursor=${cursor}` : ""}`, { token });
  ready.push(...page.items);
  cursor = page.nextCursor;
} while (cursor);
const alerts = (await call("GET", "/v1/admin/dispatch/alerts", { token })).items;
let failed = 0;
const waiting = ready.filter((o) => !o.driverId && Date.now() - new Date(o.readyAt).getTime() > 6 * 60_000);
for (const o of waiting) {
  const alert = alerts.find((a) => a.jobId === o.id);
  const offers = (await call("GET", `/v1/admin/dispatch/offers?jobId=${o.id}`, { token })).items;
  if (!alert) failed++;
  console.log(`${alert ? "PASS" : "FAIL"} order ${o.number}: ready ${o.readyAt}, alert ${alert ? `raised ${alert.raisedAt}` : "missing"}, offers ${offers.length}`);
}
console.log(failed ? `\n${failed} waiting orders have no search` : `\nall ${waiting.length} waiting orders are in the admin alerts`);
process.exit(failed ? 1 : 0);
