// فحص حي للوحة الإدارة على سيرفر التطوير: يدخل بحساب الأدمن التجريبي ويزور كل صفحة وكل تبويب،
// ويسجل أخطاء JavaScript وشاشات الخطأ. يُشغّل من live-check.yml على runner السيرفر.
// BASE و ADMIN_PHONE و ADMIN_OTP من البيئة (أرقام تجريبية لبيئة التطوير فقط).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "https://admin-dev.coditvision.com:8443";
const PHONE = process.env.ADMIN_PHONE ?? "+201099000001";
const OTP = process.env.ADMIN_OTP ?? "424242";
const OUT = process.env.OUT ?? "live-check-out";
mkdirSync(OUT, { recursive: true });

const PAGES = ["/", "/live-map", "/orders", "/dispatch", "/customers", "/drivers", "/merchants", "/pricing", "/zones", "/marketing", "/banners", "/ads", "/offers", "/finance", "/support", "/reports", "/roles", "/audit", "/settings"];
const DETAIL_FROM = { "/orders": /^\/(ar\/)?(orders|errands)\/[^/]+$/, "/customers": /^\/(ar\/)?customers\/[^/]+$/, "/drivers": /^\/(ar\/)?drivers\/[^/]+$/ };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const r1 = await ctx.request.post(`${BASE}/api/session/otp`, { data: { phone: PHONE } });
const r2 = await ctx.request.post(`${BASE}/api/session/verify`, { data: { phone: PHONE, code: OTP } });
console.log(`login: otp ${r1.status()} verify ${r2.status()}`);
if (!r2.ok()) { console.log(await r2.text()); process.exit(2); }

const results = [];
const page = await ctx.newPage();
let errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
// 401 من الـ BFF: نطبع المسار وكود الخطأ بس (من غير قيم) علشان نعرف SESSION_REVOKED ولا TOKEN_INVALID.
let unauth = 0;
page.on("response", async (r) => {
  if (r.status() === 404 && unauth < 5) { unauth++; console.log(`404 ${new URL(r.url()).pathname}`); return; }
  if (r.status() !== 401 || unauth >= 5) return;
  unauth++;
  const code = await r.json().then((b) => b?.code ?? b?.error?.code ?? "?").catch(() => "?");
  console.log(`401 ${new URL(r.url()).pathname} code=${code}`);
});
const shapes = {};
const keysOf = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === null ? "null" : Array.isArray(v) ? "array" : typeof v])) : typeof o);
page.on("response", async (r) => {
  const u = new URL(r.url());
  if (!u.pathname.startsWith("/api/v1/") || r.request().method() !== "GET" || !r.ok()) return;
  const key = u.pathname.replace(/[0-9a-f-]{36}/g, ":id").replace(/\/\d+$/, "/:n");
  try {
    const j = await r.json();
    const items = Array.isArray(j) ? j : Array.isArray(j?.items) ? j.items : null;
    // أسماء الحقول وأنواعها فقط (من غير قيم)، مع الحقول اللي ناقصة في أي عنصر
    const all = items ? [...new Set(items.flatMap((x) => Object.keys(x ?? {})))] : null;
    const missing = items ? all.filter((k) => items.some((x) => x?.[k] === undefined || x?.[k] === null)) : null;
    shapes[key] = items ? { count: items.length, item: keysOf(items[0]), nullOrMissingSomewhere: missing } : { object: keysOf(j) };
  } catch {}
});
page.on("response", (r) => { const u = r.url(); if (u.includes("/api/v1/") && r.status() >= 500) errors.push(`api ${r.status()}: ${u.replace(BASE, "")}`); });

const shot = (name) => page.screenshot({ path: `${OUT}/${name.replace(/[^a-z0-9]+/gi, "_") || "home"}.png` }).catch(() => {});
async function check(label) {
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const body = await page.locator("body").innerText().catch(() => "");
  const crashed = /Application error|حدث خطأ|Something went wrong|Unhandled Runtime Error/.test(body);
  const e = [...new Set(errors)];
  // نص شاشة الخطأ (فيها الكود والرسالة) علشان يبان في السجل
  if (crashed) {
    const btn = page.getByRole("button", { name: /نسخ التفاصيل|Copy details/ }).first();
    if (await btn.count()) {
      await btn.click().catch(() => {});
      e.push(`details: ${await page.evaluate(() => navigator.clipboard.readText()).catch((x) => "clipboard " + x.message)}`);
    }
  }
  if (crashed) e.push(`screen: ${(await page.locator("main").innerText().catch(() => body)).replace(/\s+/g, " ").slice(0, 400)}`);
  results.push({ page: label, ok: !crashed && !e.some((x) => x.startsWith("pageerror")), crashed, errors: e });
  await shot(label);
  errors = [];
}

for (const p of PAGES) {
  await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded" }).catch((e) => errors.push(`goto: ${e.message}`));
  // خريطة الشوارع بتيجي من OpenFreeMap: لو ما اتحملتش الصفحة بترجع للرسم المبسّط من غير خطأ، فنسأل عنها بالاسم.
  if (p === "/live-map") {
    const ok = await page.locator('[data-testid="street-map"][data-ready="true"]').waitFor({ timeout: 25_000 }).then(() => true, () => false);
    console.log(`street map: ${ok ? "loaded" : "NOT loaded"}`);
    if (!ok) errors.push("pageerror: street map did not load");
    await page.waitForTimeout(4000);
  }
  await check(p);
  // كل تبويب (Segmented = radiogroup)
  const groups = page.getByRole("radiogroup");
  for (let g = 0; g < (await groups.count()); g++) {
    const radios = groups.nth(g).getByRole("radio");
    for (let i = 1; i < (await radios.count()); i++) {
      const name = (await radios.nth(i).innerText().catch(() => `${i}`)).trim();
      await radios.nth(i).click().catch(() => {});
      await check(`${p} [${name}]`);
    }
    if ((await radios.count()) > 1) await radios.first().click().catch(() => {});
  }
  // أول صفحة تفاصيل من القائمة
  if (DETAIL_FROM[p]) {
    const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
    for (const h of [...new Set(hrefs.filter((h) => DETAIL_FROM[p].test(h)))].slice(0, 3)) {
      await page.goto(`${BASE}${h}`, { waitUntil: "domcontentloaded" });
      await check(h);
    }
  }
}
// الجداول على شاشة 1100px: هل في عمود مقصوص (الجدول أعرض من الإطار أو الصفحة أعرض من الشاشة)؟
await page.setViewportSize({ width: 1100, height: 800 });
for (const p of ["/orders", "/customers", "/drivers", "/merchants", "/finance", "/support", "/audit", "/offers", "/banners", "/ads", "/pricing", "/reports"]) {
  await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
  if (p === "/reports") {
    const tab = page.getByRole("radio", { name: /المناديب/ });
    if (await tab.count()) { await tab.first().click(); await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {}); }
  }
  const m = await page.evaluate(() => {
    // أعرض جدول بالنسبة لإطاره في الصفحة.
    const ts = [...document.querySelectorAll("table")];
    const t = ts.sort((a, b) => (b.scrollWidth - (b.parentElement?.clientWidth ?? 0)) - (a.scrollWidth - (a.parentElement?.clientWidth ?? 0)))[0];
    const cols = t && t.scrollWidth > (t.parentElement?.clientWidth ?? 0) + 4 ? [...t.querySelectorAll("thead th")].map((h, i) => `${i}:${Math.round(h.getBoundingClientRect().width)}`).join(" ") : undefined;
    return { table: t?.scrollWidth ?? 0, frame: t?.parentElement?.clientWidth ?? 0, page: document.documentElement.scrollWidth, vw: innerWidth, cols };
  });
  console.log(`width ${p}: ${JSON.stringify(m)}`);
  if (m.table > m.frame + 4 || m.page > m.vw + 4) { results.push({ page: `${p} @1100`, ok: true, crashed: false, errors: [`table wider than its frame: ${JSON.stringify(m)}`] }); await shot(`${p}-1100`); }
}
await page.setViewportSize({ width: 1440, height: 900 });

// جرس الإشعارات: العدد لازم يساوي القائمة
await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
await page.getByRole("button", { name: /الإشعارات/ }).first().click().catch((e) => errors.push(`bell: ${e.message}`));
const dlg = page.getByRole("dialog", { name: "الإشعارات" });
await page.waitForTimeout(800);
const allTab = (await dlg.getByRole("tab").first().innerText().catch(() => "")).trim();
const rows = await dlg.locator("ul > li a").count();
console.log(`bell: tab «${allTab}», rows ${rows}`);
await shot("bell");
if (/\((\d+)\)/.test(allTab) && Number(allTab.match(/\((\d+)\)/)[1]) !== rows) results.push({ page: "bell", ok: false, crashed: false, errors: [`bell count ${allTab} but ${rows} rows: ${(await dlg.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300)}`] });
await browser.close();

writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
writeFileSync(`${OUT}/api-shapes.json`, JSON.stringify(shapes, null, 2));
console.log("API shapes:\n" + JSON.stringify(shapes));
const bad = results.filter((r) => !r.ok || r.errors.length);
console.log(`\n${results.length} views checked, ${results.filter((r) => !r.ok).length} broken, ${bad.length} with any error\n`);
for (const r of bad) console.log(`${r.ok ? "WARN" : "FAIL"} ${r.page}${r.crashed ? " (error screen)" : ""}\n  ${r.errors.join("\n  ")}`);
process.exit(results.some((r) => !r.ok) ? 1 : 0);
