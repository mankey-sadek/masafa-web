// تجربة توزيع طلبات المحلات على سيرفر التطوير بحسابات QA: عرض محجوز 20 ثانية، رفض بسبب، انتهاء الوقت، تنبيه المشرف، وطلبين مع بعض لحد التسليم.
// تعمل طلبات كاش حقيقية على الحسابات التجريبية، فتشتغل يدويًا بس من live-check.yml (مدخل dispatch).
const API = (process.env.API_URL ?? "https://api-dev.coditvision.com:8443").replace(/\/+$/, "");
const WS = process.env.WS_URL ?? "wss://ws-dev.coditvision.com:8443/v1/ws";
const OTP = process.env.TEST_OTP ?? "424242";
if (!/dev|localhost/.test(API)) throw new Error(`refusing a non-dev API: ${API}`);
const PHONES = { customer: "+201099000201", a: "+201199000101", b: "+201199000103", admin: "+201099000001" };
const HOME = { lat: 30.0074, lng: 31.4913 };
const STORE = "Abou Tarek Koshary";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
function check(what, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${detail === "" ? "" : ` (${detail})`}`);
}
async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", "accept-language": "ar", ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`), { status: res.status, data });
  return data;
}
async function login(phone, app) {
  for (let i = 1; ; i++) {
    try {
      await call("POST", "/v1/auth/otp/send", { body: { phone, app } });
      return (await call("POST", "/v1/auth/otp/verify", { body: { phone, app, code: OTP } })).accessToken;
    } catch (e) {
      if (e.status !== 429 || i >= 4) throw e;
      await sleep(35_000); // مهلة إعادة إرسال الرمز
    }
  }
}
async function until(what, fn, timeoutMs = 90_000) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await sleep(1000);
  }
}

/** مندوب متصل: يبعت مكانه كل 4 ثواني ويجمع العروض. multi=1 = التطبيق الجديد اللي بيشيل طلبين. */
async function courier(name, token, at) {
  const c = { name, token, offers: [], cancelled: [], won: [] };
  const ws = new WebSocket(`${WS}?as=driver&app=DELIVERY&multi=1`);
  const send = (type, data, id) => ws.send(JSON.stringify({ v: 1, type, id, ts: Date.now(), data }));
  await new Promise((resolve, reject) => {
    ws.onopen = () => send("auth", { token }, "auth");
    ws.onerror = () => reject(new Error("tracking socket failed"));
    ws.onclose = (e) => reject(new Error(`tracking socket closed ${e.code}`));
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.type === "welcome") resolve();
      if (msg.type === "offer.new") c.offers.push({ ...msg.data, at: Date.now() });
      if (msg.type === "offer.cancelled") c.cancelled.push({ ...msg.data, at: Date.now() });
      if (msg.type === "offer.won") c.won.push(msg.data);
      if (msg.type === "error") console.log(`${name} socket error: ${JSON.stringify(msg.data)}`);
    };
  });
  const locate = () => send("location.update", { ...at, accuracy: 10, recorded_at: Date.now() });
  c.available = () => { send("driver.status", { status: "available", app: "DELIVERY" }, "status"); locate(); };
  c.respond = (offer, decision, reason) => send("offer.respond", { offer_id: offer.offer_id, decision, ...(reason ? { reason } : {}) }, decision);
  c.reauth = (t) => send("auth", { token: t }, "auth");
  c.available();
  const beat = setInterval(locate, 4000);
  c.stop = async () => {
    clearInterval(beat);
    ws.onclose = null;
    send("driver.status", { status: "offline", app: "DELIVERY" }, "off");
    await sleep(1000);
    ws.close();
  };
  return c;
}

let customer, admin, tokenA, tokenB;
async function loginAll() {
  customer = await login(PHONES.customer, "CUSTOMER");
  admin = await login(PHONES.admin, "ADMIN");
  tokenA = await login(PHONES.a, "DRIVER");
  tokenB = await login(PHONES.b, "DRIVER");
}
await loginAll();
const get = (id) => call("GET", `/v1/orders/${id}`, { token: admin });
const log = async (id) => (await call("GET", `/v1/admin/dispatch/offers?jobId=${id}`, { token: admin })).items;

const open = new Set();
const couriers = [];
let reopen = null;
let shift = null;
try {
  const store = (await call("GET", `/v1/admin/stores?q=${encodeURIComponent(STORE)}&limit=5`, { token: admin })).items.find((s) => s.nameEn === STORE);
  const detail = await call("GET", `/v1/merchant/stores/${store.id}`, { token: admin });
  // المتجر التجريبي ممكن يكون مقفول حسب الساعة: نفتحه للتجربة ونرجّعه زي ما كان.
  if (detail.isOpenOverride !== true) {
    reopen = () => call("PATCH", `/v1/merchant/stores/${store.id}`, { token: admin, body: { isOpenOverride: detail.isOpenOverride ?? null } });
    await call("PATCH", `/v1/merchant/stores/${store.id}`, { token: admin, body: { isOpenOverride: true } });
  }
  const { products } = await call("GET", `/v1/merchant/stores/${store.id}/menu`, { token: admin });
  const product = products.filter((p) => p.isAvailable !== false && !(p.optionGroups ?? []).some((g) => g.minSelect > 0 || g.required)).sort((x, y) => y.price - x.price)[0];
  const r = await call("GET", "/v1/customers/me/addresses", { token: customer });
  const list = Array.isArray(r) ? r : (r.items ?? r.addresses ?? []);
  const address = list.find((x) => x.label === "فحص التوزيع")
    ?? await call("POST", "/v1/customers/me/addresses", { token: customer, body: { label: "فحص التوزيع", location: HOME, area: "التجمع الخامس", street: "شارع التسعين", isDefault: false } });

  const place = async () => {
    const c = await call("POST", "/v1/checkouts", {
      token: customer,
      headers: { "idempotency-key": crypto.randomUUID() },
      body: { addressId: address.id, remainderMethod: "CASH", stores: [{ storeId: store.id, note: "طلب تجريبي من الفحص الآلي", items: [{ productId: product.id, quantity: 1 }] }] },
    });
    const id = c.orders[0].id;
    open.add(id);
    await until("order pending", async () => (await get(id)).status === "PENDING");
    await call("POST", `/v1/merchant/orders/${id}/accept`, { token: admin, body: { prepMinutes: 30 } });
    return id;
  };
  const almost = (id) => call("POST", `/v1/merchant/orders/${id}/almost-ready`, { token: admin });
  const at = { lat: detail.location.lat, lng: detail.location.lng };
  const a = await courier("A", tokenA, at);
  const b = await courier("B", tokenB, { lat: at.lat + 0.004, lng: at.lng });
  couriers.push(a, b);
  await sleep(3000);

  console.log("\n# عرض محجوز، رفض بسبب، انتهاء الوقت، تنبيه المشرف");
  {
    const id = await place();
    await sleep(12_000);
    check("no offer before the store says almost ready", ![...a.offers, ...b.offers].some((o) => o.job_id === id));
    await almost(id);
    const asked = Date.now();
    const seen = (c) => c.offers.find((o) => o.job_id === id);
    await until("first offer", () => seen(a) || seen(b), 40_000);
    await sleep(2000);
    const [first, second] = seen(a) ? [a, b] : [b, a];
    const o1 = seen(first);
    check("one driver only gets the offer", !seen(second), `driver ${first.name} after ${Math.round((o1.at - asked) / 1000)}s`);
    check("offer is exclusive and lasts 20 seconds", o1.exclusive === true && Math.abs(o1.expires_at - o1.at - 20_000) < 3000, `${o1.expires_at - o1.at} ms`);
    first.respond(o1, "reject", "FAR");
    const o2 = await until("offer moves to the other driver", () => seen(second), 40_000);
    check("the driver who refused is not asked again", first.offers.filter((o) => o.job_id === id).length === 1);
    const end = await until("unanswered offer ends", () => second.cancelled.find((x) => x.offer_id === o2.offer_id), 40_000);
    check("unanswered offer ends after 20 seconds", end.reason === "expired" && Math.abs(end.at - o2.at - 20_000) < 4000, `${end.at - o2.at} ms`);
    const rows = await until("offers log", async () => { const l = await log(id); return l.length === 2 && l.every((x) => x.outcome !== "PENDING") && l; });
    const rejected = rows.find((x) => x.outcome === "REJECTED");
    check("log has the refusal with its reason, and the timeout", rejected?.reason === "FAR" && rows.some((x) => x.outcome === "EXPIRED"), rows.map((x) => `${x.outcome} ${x.reason ?? ""} cost ${x.cost} travel ${x.travelMin}`).join("; "));
    const alert = await until("supervisor alert", async () => (await call("GET", "/v1/admin/dispatch/alerts", { token: admin })).items.find((x) => x.jobId === id), 240_000);
    check("supervisor alert after 3 minutes", Date.now() - asked > 170_000, `${Math.round((Date.now() - asked) / 1000)}s, refusals ${alert.refusals}`);
    // الطلب يفضل مفتوح لحد ما مندوب يقبل (محمود 2026-12-29): اللي رفضوا يتعرض عليهم تاني بعد 5 دقايق، ومفيش إلغاء بعد 10.
    await call("POST", `/v1/merchant/orders/${id}/ready`, { token: admin });
    const ready = Date.now();
    const again = await until("offered again to a driver who refused", () => [...a.offers, ...b.offers].find((o) => o.job_id === id && ![o1.offer_id, o2.offer_id].includes(o.offer_id)), 240_000);
    check("drivers who refused are asked again after 5 minutes", again.at - asked > 290_000, `${Math.round((again.at - asked) / 1000)}s`);
    await loginAll(); // الدخول بيخلص بعد 15 دقيقة، والتجربة أطول من كده
    a.reauth(tokenA);
    b.reauth(tokenB);
    await sleep(Math.max(0, ready + 11 * 60_000 - Date.now()));
    const still = await get(id);
    check("order is still open 11 minutes after the food is ready", still.status === "READY", still.status);
    // محدش قبل: الأدمن يعيّن مندوب بإيده، ولو كان رفض
    const free = (await call("GET", `/v1/admin/orders/${id}/drivers`, { token: admin })).items;
    const pick = free.find((x) => x.refused);
    check("admin sees who can take the order, and who refused it", free.length >= 2 && !!pick && free.every((x) => x.driverName), free.map((x) => `${x.driverName} ${x.distanceM}m refused=${x.refused}`).join("; "));
    await call("POST", `/v1/admin/orders/${id}/assign`, { token: admin, body: { driverId: pick.driverId } });
    const won = await until("the order opens on the chosen driver's app", () => [...a.won, ...b.won].find((o) => o.job_id === id), 20_000);
    const mine = await until("order assigned", async () => { const o = await get(id); return o.status === "ASSIGNED" && o; }, 30_000);
    check("admin's choice gets the order", mine.driverId === pick.driverId && !!won.offer_id);
    const twice = await call("POST", `/v1/admin/orders/${id}/assign`, { token: admin, body: { driverId: free.find((x) => x !== pick).driverId } }).then(() => 202, (e) => e.status);
    check("a second assignment is refused", twice === 409, twice);
    const manual = await until("manual assignment in the log", async () => (await log(id)).find((x) => x.mode === "MANUAL"), 30_000);
    check("log shows the admin's assignment", manual.outcome === "ACCEPTED" && manual.driverId === pick.driverId, manual.outcome);
    await until("alert clears", async () => !(await call("GET", "/v1/admin/dispatch/alerts", { token: admin })).items.some((x) => x.jobId === id));
    check("alert clears when a driver is assigned", true);
    await call("POST", `/v1/orders/${id}/cancel`, { token: admin, body: { reason: "فحص آلي" } });
    open.delete(id);
  }

  console.log("\n# طلبين مع بعض لمندوب واحد، لحد التسليم");
  {
    await b.stop();
    couriers.splice(couriers.indexOf(b), 1);
    a.available();
    const one = await place();
    const two = await place();
    const take = async (id) => {
      const o = await until(`offer for ${id === one ? "first" : "second"} order`, () => a.offers.find((x) => x.job_id === id), 60_000);
      a.respond(o, "accept");
      await until("order assigned", async () => (await get(id)).status === "ASSIGNED");
      return o;
    };
    await almost(one);
    await take(one);
    check("driver assigned before the food is ready", (await get(one)).readyAt == null);
    await almost(two);
    const o2 = await take(two);
    check("second order from the same store is offered on top", o2.stack === "SAME_STORE" && o2.with_job_id === one, JSON.stringify({ stack: o2.stack, with: o2.with_job_id }));
    const active = await call("GET", "/v1/driver/orders/active", { token: tokenA });
    const ids = (Array.isArray(active) ? active : active.items).map((x) => x.id);
    check("driver has both orders, first accepted first", ids[0] === one && ids[1] === two, ids.length);
    for (const id of [one, two]) await call("POST", `/v1/merchant/orders/${id}/ready`, { token: admin });
    for (const id of [one, two]) await call("POST", `/v1/driver/orders/${id}/pickup`, { token: tokenA, body: { location: at } });
    for (const id of [one, two]) {
      const o = await get(id);
      await call("POST", `/v1/driver/orders/${id}/deliver`, { token: tokenA, body: { cashCollected: o.totals.total - (o.walletAmount ?? 0), location: HOME } });
      open.delete(id);
    }
    check("both delivered", (await get(one)).status === "DELIVERED" && (await get(two)).status === "DELIVERED");
    const accepted = (await log(two)).find((x) => x.outcome === "ACCEPTED");
    check("log shows the accepted offer as the best fit", accepted?.mode === "BEST" && accepted?.stack === "SAME_STORE");
  }

  console.log("\n# أوقات التحضير والملخص والمناوبات");
  {
    const prep = await call("GET", "/v1/admin/orders/prep-times", { token: admin });
    check("prep times list the store", prep.items.some((x) => x.storeId === store.id), prep.items.length);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
    const sum = await call("GET", `/v1/admin/dispatch/summary?from=${today}&to=${today}`, { token: admin });
    check("summary counts the refusal reason", sum.rejectReasons.FAR >= 1 && sum.retentionDays === 30, JSON.stringify(sum));
    const start = new Date(Date.now() + 25 * 24 * 3_600_000);
    start.setUTCHours(3, 17, 0, 0);
    await call("POST", "/v1/admin/shifts", { token: admin, body: { startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3_600_000).toISOString(), capacity: 1, days: 1 } });
    shift = (await call("GET", "/v1/admin/shifts?days=31", { token: admin })).items.find((s) => new Date(s.startsAt).getTime() === start.getTime());
    check("shift is created", shift?.capacity === 1);
  }
} catch (e) {
  check("scenario finished", false, e.message);
} finally {
  // مانسيبش طلب أو مناوبة تجريبية مفتوحة
  if (shift) await call("DELETE", `/v1/admin/shifts/${shift.id}`, { token: admin }).catch((e) => console.log(`shift left: ${e.message}`));
  for (const id of open) await call("POST", `/v1/orders/${id}/cancel`, { token: admin, body: { reason: "فحص آلي" } }).catch((e) => console.log(`left open: ${id} ${e.message}`));
  for (const c of couriers) await c.stop();
  await reopen?.().catch((e) => console.log(`store override left: ${e.message}`));
}
console.log(failed ? `\n${failed} checks failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
