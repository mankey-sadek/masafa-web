// تجربة «ادفعلي» كاملة على سيرفر التطوير بحسابات QA: محفظة (مبلغ أعلى وتأكيد)، وكاش (رسوم بالكيلومتر ورمز)، وبلاغ برجوع الفلوس.
// تعمل طلبات حقيقية على الحسابات التجريبية، فتشتغل يدويًا بس من live-check.yml (مدخل bills).
const API = (process.env.API_URL ?? "https://api-dev.coditvision.com:8443").replace(/\/+$/, "");
const WS = process.env.WS_URL ?? "wss://ws-dev.coditvision.com:8443/v1/ws";
const OTP = process.env.TEST_OTP ?? "424242";
if (!/dev|localhost/.test(API)) throw new Error(`refusing a non-dev API: ${API}`);
const PHONES = { customer: "+201099000201", driver: "+201199000101", admin: "+201099000001" };
const HOME = { lat: 30.0074, lng: 31.4913 };
const OUTLET = { lat: 30.0074, lng: 31.4705 }; // حوالي 2 كم خط مستقيم من HOME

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
/** الأحداث بين الخدمات بتاخد ثواني (Kafka). */
async function until(what, fn, timeoutMs = 90_000) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await sleep(1500);
  }
}

const customer = await login(PHONES.customer, "CUSTOMER");
const driver = await login(PHONES.driver, "DRIVER");
const admin = await login(PHONES.admin, "ADMIN");
const balance = async () => (await call("GET", "/v1/wallets/me", { token: customer })).balance;
const position = () => call("GET", "/v1/wallets/me", { token: driver });
const bill = (id) => call("GET", `/v1/parcels/${id}`, { token: customer });

// ---------- المندوب متصل ومتاح ----------
const offers = [];
const ws = new WebSocket(`${WS}?as=driver&app=DELIVERY`);
const send = (type, data, id) => ws.send(JSON.stringify({ v: 1, type, id, ts: Date.now(), data }));
await new Promise((resolve, reject) => {
  ws.onopen = () => send("auth", { token: driver }, "auth");
  ws.onerror = () => reject(new Error("tracking socket failed"));
  ws.onclose = (e) => reject(new Error(`tracking socket closed ${e.code}`));
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.type === "welcome") resolve();
    if (msg.type === "offer.new") offers.push(msg.data);
    if (msg.type === "error") console.log(`socket error: ${JSON.stringify(msg.data)}`);
  };
});
const locate = () => send("location.update", { ...HOME, accuracy: 10, recorded_at: Date.now() });
send("driver.status", { status: "available" }, "status");
locate();
const beat = setInterval(locate, 4000);

/** المندوب يستنى عرض الطلب ده بالذات ويقبله. */
async function accept(id) {
  send("driver.status", { status: "available" }, "status");
  const offer = await until("offer reaches the courier", () => offers.find((o) => o.job_id === id));
  send("offer.respond", { offer_id: offer.offer_id, decision: "accept" }, "accept");
  await until("bill assigned", async () => (await bill(id)).status === "ASSIGNED");
  return offer;
}
async function create(paymentMethod, amount) {
  const quote = await call("POST", "/v1/bills/quote", { token: customer, body: { paymentMethod, amount } });
  const b = await call("POST", "/v1/bills", {
    token: customer,
    headers: { "idempotency-key": crypto.randomUUID() },
    body: { type: "ELECTRICITY", provider: "فحص آلي", accountNumber: "000111222", amount, paymentMethod, expectedFee: quote.fee, addressId: address.id, note: "طلب تجريبي من الفحص الآلي" },
  });
  return { quote, id: b.id };
}
async function receipt(id, amount, storeLocation) {
  const up = await call("POST", `/v1/driver/bills/${id}/photo-upload-url`, { token: driver });
  const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");
  const put = await fetch(up.uploadUrl, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: jpeg });
  check("receipt photo uploads", put.ok, put.status);
  return call("POST", `/v1/driver/bills/${id}/receipt`, { token: driver, body: { amount, photoKey: up.key, ...(storeLocation ? { storeLocation } : {}) } });
}

const open = [];
let address;
try {
  const { items = [], ...rest } = await call("GET", "/v1/customers/me/addresses", { token: customer }).then((r) => (Array.isArray(r) ? { items: r } : r));
  address = (items.length ? items : (rest.addresses ?? [])).find((a) => a.label === "فحص ادفعلي");
  address ??= await call("POST", "/v1/customers/me/addresses", { token: customer, body: { label: "فحص ادفعلي", location: HOME, area: "التجمع الخامس", street: "شارع التسعين", isDefault: false } });

  const NEED = 40_000;
  if ((await balance()) < NEED) {
    const t = await call("POST", "/v1/wallets/me/topup", { token: customer, headers: { "idempotency-key": crypto.randomUUID() }, body: { amount: NEED } });
    const payment = t.redirectUrl?.match(/[0-9a-f-]{36}/)?.[0];
    if (payment) await call("POST", `/v1/payments/fake/${payment}/complete?result=CAPTURED`);
    await until("wallet top-up", async () => (await balance()) >= NEED);
  }

  console.log("\n# محفظة: مبلغ أعلى، موافقة، إيصال أقل، تأكيد");
  {
    const c0 = await balance(), d0 = await position();
    const { quote, id } = await create("WALLET", 10_000);
    open.push(id);
    check("wallet quote = 10 EGP + 1% + service fee", quote.fee === quote.feeFixed + (10_000 * quote.feeBps) / 10_000 + quote.serviceFee, JSON.stringify(quote));
    check("bill + fee held up front", c0 - (await balance()) === quote.total, c0 - (await balance()));
    const offer = await accept(id);
    check("offer card says BILL with the amount", offer.job_kind === "BILL" && offer.goods_estimate === 10_000, JSON.stringify(offer));
    await call("POST", `/v1/driver/bills/${id}/amount`, { token: driver, body: { amount: 12_000 } });
    const asked = (await bill(id)).bill;
    check("customer is asked about the higher amount", asked.approvalStatus === "PENDING_APPROVAL" && asked.requestedAmount === 12_000);
    await call("POST", `/v1/bills/${id}/amount`, { token: customer, body: { accept: true } });
    check("the difference is held", c0 - (await balance()) === 12_000 + asked.requestedFee, c0 - (await balance()));
    await receipt(id, 11_000);
    const paid = await bill(id);
    check("waits for the customer, courier not credited yet", paid.bill.settlement === "AWAITING" && (await position()).earnings === d0.earnings, paid.bill.settlement);
    const seen = await fetch(paid.billPhotos.receiptPhotoUrl);
    check("customer can open the receipt photo", seen.ok, seen.status);
    await call("POST", `/v1/bills/${id}/confirm`, { token: customer });
    const d1 = await until("courier credited", async () => { const p = await position(); return p.earnings !== d0.earnings && p; });
    const share = d1.earnings - d0.earnings - 11_000, base = paid.fee - paid.serviceFee;
    check("courier gets the bill plus a share of the fee, never the service fee", share > 0 && share <= base, `share ${share} of ${base}, service ${paid.serviceFee}`);
    check("customer pays only the real bill + fee", c0 - (await until("refund of the rest", async () => { const b = await balance(); return c0 - b === 11_000 + paid.fee && b; })) === 11_000 + paid.fee, 11_000 + paid.fee);
    open.pop();
  }

  console.log("\n# كاش: رسوم بالكيلومتر من المنفذ، ورمز التسليم");
  {
    const c0 = await balance(), d0 = await position();
    const { quote, id } = await create("CASH", 10_000);
    open.push(id);
    check("cash quote shows a delivery range", quote.deliveryFee > 0 && quote.deliveryFeeMax > quote.deliveryFee && !quote.deliveryFeeFinal, `${quote.deliveryFee} to ${quote.deliveryFeeMax}`);
    const offer = await accept(id);
    check("offer card shows the cash to collect", offer.cash_to_collect === quote.total, offer.cash_to_collect);
    await receipt(id, 10_000, OUTLET);
    const b = await bill(id);
    check("delivery fee set by distance, inside the range", b.bill.deliveryFeeFinal && b.bill.deliveryFee > quote.deliveryFee && b.bill.deliveryFee < quote.deliveryFeeMax, b.bill.deliveryFee);
    check("total = bill + fees", b.bill.total === 10_000 + b.fee && b.fee === quote.fee - quote.deliveryFee + b.bill.deliveryFee, b.bill.total);
    const wrong = await call("POST", `/v1/driver/parcels/${id}/deliver`, { token: driver, body: { code: "9999", cashCollected: b.bill.total } }).catch((e) => e.data?.code);
    check("wrong code refused", wrong === "WRONG_CODE", wrong);
    await call("POST", `/v1/driver/parcels/${id}/deliver`, { token: driver, body: { code: "1111", cashCollected: b.bill.total } });
    check("delivered with the code", (await bill(id)).status === "DELIVERED");
    const d1 = await until("cash job settled", async () => { const p = await position(); return p.net !== d0.net && p; });
    const owed = d0.net - d1.net;
    check("courier owes the platform only service fee + commission", owed >= b.serviceFee && owed < b.fee, `owed ${owed}, service ${b.serviceFee}, fee ${b.fee}`);
    check("customer wallet untouched", (await balance()) === c0);
    open.pop();
  }

  console.log("\n# بلاغ: الإدارة ترجّع الفلوس للعميل");
  {
    const c0 = await balance(), d0 = await position();
    const { id } = await create("WALLET", 10_000);
    open.push(id);
    await accept(id);
    await receipt(id, 10_000);
    await call("POST", `/v1/bills/${id}/dispute`, { token: customer, body: { note: "بلاغ تجريبي من الفحص الآلي" } });
    const list = await call("GET", "/v1/admin/parcels?kind=BILL&settlement=DISPUTED", { token: admin });
    check("report shows in the admin list", list.items.some((x) => x.id === id), list.items.length);
    await call("POST", `/v1/admin/parcels/${id}/bill-resolution`, { token: admin, body: { outcome: "REFUND", note: "قرار تجريبي من الفحص الآلي" } });
    await until("customer refunded", async () => (await balance()) === c0);
    check("customer gets everything back", true);
    check("courier not credited", (await position()).earnings === d0.earnings);
    check("bill shows REFUNDED", (await bill(id)).bill.settlement === "REFUNDED");
    open.pop();
  }
} catch (e) {
  check("scenario finished", false, e.message);
} finally {
  // مانسيبش طلب مفتوح على الحسابات التجريبية
  for (const id of open) {
    await call("POST", `/v1/parcels/${id}/cancel`, { token: customer })
      .catch(() => call("POST", `/v1/driver/bills/${id}/unpayable`, { token: driver, body: { reason: "OTHER", note: "فحص آلي" } }))
      .catch((e) => console.log(`left open: ${id} ${e.message}`));
  }
  clearInterval(beat);
  ws.onclose = null;
  send("driver.status", { status: "offline" }, "off");
  await sleep(1000);
  ws.close();
}
console.log(failed ? `\n${failed} checks failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
