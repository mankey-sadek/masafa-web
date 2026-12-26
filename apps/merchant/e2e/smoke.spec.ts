import { expect, test } from "@playwright/test";

// يعمل في وضع البيانات التجريبية: NEXT_PUBLIC_USE_MOCKS=1 pnpm build
test("merchant accepts a new order with a prep time", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("MS-20431")).toBeVisible();
  await page.getByRole("button", { name: "قبول" }).first().click();
  await expect(page.getByRole("region", { name: /قيد التحضير/ }).getByText("MS-20431")).toBeVisible();
});

test("merchant signals almost ready once, then ready", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("article", { name: "MS-20428" });
  await card.getByRole("button", { name: "أوشك على الجاهزية" }).click();
  await expect(card.getByText("نبحث عن مندوب")).toBeVisible();
  await expect(card.getByRole("button", { name: "أوشك على الجاهزية" })).toHaveCount(0);
  await card.getByRole("button", { name: "جاهز للاستلام" }).click();
  await expect(page.getByRole("region", { name: /جاهز/ }).getByText("MS-20428")).toBeVisible();
});

test("merchant sees the sales summary", async ({ page }) => {
  await page.goto("/reports");
  await expect(page.getByText("متوسط قيمة الطلب")).toBeVisible();
  await expect(page.getByText("المبيعات اليومية")).toBeVisible();
});

test("merchant sees the store statement", async ({ page }) => {
  await page.goto("/statement");
  await expect(page.getByText("رصيدك الحالي")).toBeVisible();
  await expect(page.getByText("MS-1047")).toBeVisible();
  await expect(page.getByText("استرداد", { exact: true })).toBeVisible();
});

test("merchant staff: add and remove a staff member", async ({ page }) => {
  await page.goto("/staff");
  await expect(page.getByText("+201011110000")).toBeVisible();
  await page.getByRole("button", { name: "إضافة موظف" }).click();
  await page.getByLabel("رقم موبايل الموظف").fill("01022220000");
  await page.getByRole("button", { name: "إضافة", exact: true }).click();
  await expect(page.getByText("+201022220000")).toBeVisible();
  await page.getByRole("button", { name: "إزالة +201011110000" }).click();
  await expect(page.getByText("+201011110000")).toHaveCount(0);
});

test("merchant menu: add an item, mark one unavailable", async ({ page }) => {
  await page.goto("/menu");
  await expect(page.getByText("شاورما فراخ")).toBeVisible();
  await page.getByRole("button", { name: "صنف جديد" }).click();
  const form = page.getByRole("form", { name: "صنف جديد" });
  await form.getByLabel("الاسم بالعربية").fill("فتة شاورما");
  await form.getByLabel("الاسم بالإنجليزية").fill("Shawarma fatta");
  await form.getByLabel(/السعر/).fill("95");
  await form.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("فتة شاورما")).toBeVisible();
  await page.getByLabel("متوفر عصير مانجو").click();
  await expect(page.getByText("غير متوفر", { exact: true })).toHaveCount(2);
  await expect(page.getByText("«عصير مانجو» غير متوفر الآن")).toBeVisible();
  await page.getByRole("button", { name: "تراجع" }).click();
  await expect(page.getByText("غير متوفر", { exact: true })).toHaveCount(1);
});

test("merchant orders: empty new column offers a sound test", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /جديد/ })).toBeVisible();
  const col = page.locator("section", { has: page.getByRole("heading", { name: /جديد/ }) });
  const empty = col.getByRole("button", { name: "تجربة الصوت" });
  const cards = await col.locator("[class*=ms-new-order]").count();
  if (cards === 0) await expect(empty).toBeVisible();
  else await expect(empty).toHaveCount(0);
});

test("merchant store: pause and save hours", async ({ page }) => {
  await page.goto("/store");
  await expect(page.getByRole("main").getByText("مشويات أبو علي")).toBeVisible();
  await page.getByRole("button", { name: "إيقاف المتجر مؤقتًا" }).click();
  await expect(page.getByText("متوقف مؤقتًا")).toBeVisible();
  await expect(page.getByLabel("يفتح الجمعة")).toHaveValue("10:00");
  await page.getByRole("switch", { name: "السبت" }).click();
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByText("تم الحفظ")).toBeVisible();
  await expect(page.getByRole("switch", { name: "السبت" })).toHaveAttribute("aria-checked", "false");
});

test("merchant menu: rename, hide and delete a category", async ({ page }) => {
  await page.goto("/menu");
  const cats = page.getByRole("navigation", { name: "الأقسام" });
  await cats.getByRole("button", { name: /مشروبات/ }).click();
  const header = page.locator("div", { has: page.getByRole("heading", { name: /مشروبات/ }) }).last();
  await header.getByRole("button", { name: "تعديل الاسم" }).click();
  const form = page.getByRole("form", { name: "تعديل القسم" });
  await form.getByLabel("اسم القسم بالعربية").fill("عصائر");
  await form.getByRole("button", { name: "حفظ" }).click();
  const juices = page.locator("div", { has: page.getByRole("heading", { name: /عصائر/ }) }).last();
  await juices.getByRole("button", { name: "إخفاء" }).click();
  await expect(juices.getByText("مخفي")).toBeVisible();
  await juices.getByRole("button", { name: "حذف القسم" }).click();
  await juices.getByRole("button", { name: "تأكيد الحذف" }).click();
  await expect(page.getByRole("heading", { name: /عصائر/ })).toHaveCount(0);
  await expect(cats.getByRole("button", { name: /بدون قسم/ })).toBeVisible();
  await expect(page.getByText("عصير مانجو")).toBeVisible();
});

test("merchant with several stores can switch store", async ({ page }) => {
  await page.goto("/");
  const picker = page.getByLabel("المتجر", { exact: true });
  await expect(picker.locator("option", { hasText: "بيتزا الحي" })).toHaveCount(1);
  await picker.selectOption({ label: "بيتزا الحي" });
  await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "ms_store")?.value).toBe("mock-store-2");
  await page.reload();
  await expect(page.getByLabel("المتجر", { exact: true })).toHaveValue("mock-store-2");
});

test("merchant promotions: new offer goes to review, request an ad", async ({ page }) => {
  await page.goto("/promotions");
  const offers = page.getByRole("region", { name: "عروض المتجر" });
  await expect(offers.getByText("خصم ١٥٪ على الطلب")).toBeVisible();
  await offers.getByRole("button", { name: "عرض جديد" }).click();
  await offers.getByLabel("اسم العرض بالعربية").fill("خصم الغداء");
  await offers.getByLabel("اسم العرض بالإنجليزية").fill("Lunch deal");
  await offers.getByLabel("نسبة الخصم ٪").fill("10");
  await offers.getByRole("button", { name: "إرسال للمراجعة" }).click();
  await expect(offers.getByRole("listitem").filter({ hasText: "خصم الغداء" }).getByText("بانتظار الموافقة")).toBeVisible();

  const promote = page.getByRole("region", { name: "روّج لمتجرك" });
  await promote.getByRole("radio", { name: /أول نتائج البحث/ }).check();
  await promote.getByRole("button", { name: "إرسال للمراجعة" }).click();
  await expect(promote.getByRole("alert")).toHaveText("أدخل ميزانية للإعلان بالضغطة");
  await promote.getByLabel(/الميزانية/).fill("300");
  await promote.getByRole("button", { name: "إرسال للمراجعة" }).click();
  const perf = page.getByRole("region", { name: "أداء الحملات" });
  await expect(perf.getByRole("row", { name: /أول نتائج البحث/ })).toBeVisible();
});

test("merchant menu: sale price, unit and category image", async ({ page }) => {
  await page.goto("/menu");
  const shawarma = page.getByRole("row", { name: "شاورما فراخ" });
  await expect(shawarma.getByText("عرض", { exact: true })).toBeVisible();

  const mango = page.getByRole("row", { name: "عصير مانجو" });
  await mango.getByRole("button", { name: "تعديل" }).click();
  const form = page.getByRole("form", { name: "تعديل صنف" });
  await form.getByLabel(/سعر العرض/).fill("40");
  await form.getByRole("button", { name: "حفظ" }).click();
  await expect(form.getByRole("alert")).toHaveText("سعر العرض لازم يكون أقل من السعر الأصلي");
  await form.getByLabel(/سعر العرض/).fill("25");
  await form.getByLabel("الوحدة (للبقالة)").selectOption("ML");
  await form.getByLabel("الكمية في العبوة").fill("330");
  await form.getByRole("button", { name: "حفظ" }).click();
  await expect(mango.getByText("عرض", { exact: true })).toBeVisible();
  await expect(mango.locator("s")).toBeVisible();

  await page.getByRole("navigation", { name: "الأقسام" }).getByRole("button", { name: /مشويات/ }).click();
  await page.getByRole("button", { name: "تعديل الاسم" }).click();
  const cat = page.getByRole("form", { name: "تعديل القسم" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await cat.getByLabel("صورة القسم").setInputFiles({ name: "grill.png", mimeType: "image/png", buffer: png });
  await cat.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByRole("heading", { name: /مشويات/ }).locator("img")).toBeVisible();
});

test("merchant store: delivery promise", async ({ page }) => {
  await page.goto("/store");
  const form = page.getByRole("region", { name: "التوصيل" });
  await expect(form.getByLabel(/متوسط وقت التحضير/)).toHaveValue("20");
  await form.getByLabel(/وعد التوصيل/).fill("200");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(form.getByText("وعد التوصيل من ٥ إلى ١٨٠ دقيقة")).toBeVisible();
  await form.getByLabel(/وعد التوصيل/).fill("25");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByText("تم الحفظ")).toBeVisible();
});

test("merchant orders: reject asks for a reason; header search filters by number", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("article", { name: "MS-20431" });
  await card.getByRole("button", { name: "رفض" }).click();
  await expect(card.getByLabel("سبب الرفض")).toBeVisible();
  await card.getByRole("button", { name: "إلغاء" }).click();
  await expect(card.getByRole("button", { name: "قبول" })).toBeVisible();

  const search = page.getByRole("searchbox", { name: "بحث" });
  // البحث في الشريط العلوي يظهر من عرض md؛ على الجوال نفتح الرابط نفسه
  if (await search.isVisible()) {
    await search.fill("MS-20428");
    await search.press("Enter");
    await expect(page).toHaveURL(/q=MS-20428/);
  } else await page.goto("/?q=MS-20428");
  await expect(page.getByRole("article", { name: "MS-20428" })).toBeVisible();
  await expect(page.getByRole("article", { name: "MS-20431" })).toHaveCount(0);
});

test("merchant orders: store can stop taking orders", async ({ page }) => {
  await page.goto("/");
  const sw = page.getByRole("switch", { name: "المتجر يستقبل الطلبات" });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
});

test("merchant order drawer: details, net, accept with prep time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "تفاصيل MS-20431" }).click();
  const drawer = page.getByRole("dialog", { name: "MS-20431" });
  await expect(drawer.getByText("ملاحظة العميل: «من غير شطة لو سمحت»")).toBeVisible();
  await expect(drawer.getByText("صافي لك")).toBeVisible();
  await expect(drawer.getByText(/جبنة شيدر/)).toBeVisible();
  await expect(drawer.getByRole("timer")).toContainText("اقبل خلال");
  await drawer.getByRole("radio", { name: "20 د" }).click();
  await drawer.getByText(/صنف غير متوفر/).click();
  await expect(drawer.getByRole("button", { name: "إبلاغ العميل" })).toBeDisabled();
  await drawer.getByRole("button", { name: "إلغاء" }).click();
  await drawer.getByRole("button", { name: "قبول وطباعة" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("article", { name: "MS-20431" }).getByRole("button", { name: "جاهز للاستلام" })).toBeVisible();
});

test("merchant settings: alert prefs saved locally, bank masked, owner phone", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "الإعدادات", level: 1 })).toBeVisible();
  await expect(page.getByText("EG38 **** **** **** 0002")).toBeVisible();
  await expect(page.getByText("+20 10 xxxx 0010")).toBeVisible();
  const save = page.getByRole("button", { name: "حفظ التغييرات" });
  await expect(save).toBeDisabled();
  const auto = page.getByRole("switch", { name: "طباعة تلقائية عند القبول" });
  await expect(auto).toHaveAttribute("aria-checked", "false");
  await auto.click();
  await save.click();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("switch", { name: "طباعة تلقائية عند القبول" })).toHaveAttribute("aria-checked", "true");
});

test("merchant settings: change bank account with SMS code; SMS alert saved", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "تغيير الحساب" }).click();
  const form = page.getByRole("form", { name: "الحساب البنكي للتسويات" });
  await form.getByLabel("IBAN").fill("EG12 3456");
  await expect(form.getByText(/رقم IBAN غير صحيح/)).toBeVisible();
  await expect(form.getByRole("button", { name: "إرسال رمز التأكيد" })).toBeDisabled();
  await form.getByLabel("IBAN").fill("EG38 0019 0005 0000 0000 2631 8000 2");
  await form.getByRole("button", { name: "إرسال رمز التأكيد" }).click();
  await form.getByLabel(/رمز التأكيد المرسل/).fill("111111");
  await form.getByRole("button", { name: "تأكيد وحفظ" }).click();
  await expect(form.getByRole("alert")).toContainText("رمز التأكيد غير صحيح");
  await form.getByLabel(/رمز التأكيد المرسل/).fill("424242");
  await form.getByRole("button", { name: "تأكيد وحفظ" }).click();
  await expect(page.getByText("حُفظ الحساب البنكي")).toBeVisible();
  await expect(page.getByRole("switch", { name: "تنبيه عند نفاد صنف" })).toBeDisabled();
  const sms = page.getByRole("switch", { name: /رسالة SMS/ });
  await sms.click();
  await expect(sms).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("button", { name: "حفظ التغييرات" })).toBeEnabled();
});

test("merchant new-order card shows item options and an auto-reject countdown", async ({ page }) => {
  await page.goto("/");
  const card = page.getByRole("article", { name: "MS-20431" });
  await expect(card.getByText(/جبنة شيدر/)).toBeVisible();
  await expect(card.getByRole("timer")).toContainText("اقبل خلال");
});
