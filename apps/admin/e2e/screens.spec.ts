import { expect, test } from "@playwright/test";

// كل الشاشات في وضع البيانات التجريبية (NEXT_PUBLIC_USE_MOCKS=1).
// قبل ملء أي نموذج ننتظر بيانات يجلبها المتصفح: هذا يضمن اكتمال hydration،
// وإلا قد تمسح React القيم المكتوبة قبلها (ظهر هذا على محاكي الموبايل في CI).

test("dashboard: KPIs, hourly chart, alerts and latest orders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("طلبات اليوم")).toBeVisible();
  await expect(page.getByText("الطلبات حسب الساعة")).toBeVisible();
  await expect(page.getByRole("region", { name: "تنبيهات تحتاج تدخلًا" })).toBeVisible();
  await expect(page.getByRole("region", { name: "آخر الطلبات" }).getByRole("row").nth(1)).toContainText("MS-");
  await page.getByRole("button", { name: "٧ أيام" }).click();
  await expect(page.getByText("الطلبات حسب اليوم")).toBeVisible();
});

test("pricing: add a ride fare rule and save a parcel rate", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("cell", { name: "سيارة اقتصادية" }).first()).toBeVisible();
  await page.getByRole("button", { name: "قاعدة تسعير جديدة" }).click();
  await expect(page.getByLabel("المنطقة")).toBeEnabled();
  await page.getByLabel("المركبة").selectOption("MOTORCYCLE");
  for (const [label, value] of [["فتح العداد", "10"], ["سعر الكيلو", "4"], ["سعر الدقيقة", "0.5"], ["الحد الأدنى", "20"]] as const) {
    await page.getByLabel(new RegExp(`^${label}`)).first().fill(value);
  }
  await page.getByRole("button", { name: "إضافة", exact: true }).click();
  await expect(page.getByRole("cell", { name: "دراجة نارية" }).first()).toBeVisible();

  // أوقات الذروة: إيقاف نافذة
  const peak = page.getByRole("region", { name: "أوقات الذروة" });
  const sw = peak.getByRole("switch", { name: /صباح أيام الأسبوع/ });
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(sw).not.toBeChecked();

  await page.getByRole("radio", { name: "توصيل الطلبات" }).press("Enter");
  await expect(page.getByRole("cell", { name: "الرحاب" })).toBeVisible();
  await page.getByRole("radio", { name: "الطرود" }).press("Enter");
  const large = page.getByRole("form", { name: "كبير" });
  await large.getByLabel(/الرسوم الأساسية/).fill("50");
  await large.getByLabel(/سعر الكيلو/).fill("6");
  await large.getByLabel(/الحد الأدنى/).fill("60");
  await large.getByRole("button", { name: "حفظ" }).click();
  await expect(large.getByText("تم الحفظ")).toBeVisible();
});

test("marketing: send a campaign", async ({ page }) => {
  await page.goto("/marketing");
  await expect(page.getByRole("cell", { name: "MASAFA50", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "إشعار جماعي", exact: true }).click();
  await expect(page.getByText("خصم نهاية الأسبوع")).toBeVisible();
  await page.getByLabel("العنوان", { exact: true }).fill("عرض اليوم");
  await page.getByLabel("النص", { exact: true }).fill("توصيل مجاني الليلة");
  await page.getByRole("button", { name: "إرسال" }).click();
  await expect(page.getByText("عرض اليوم")).toBeVisible();
});

test("reports render store and driver tables", async ({ page }) => {
  await page.goto("/reports");
  await expect(page.getByRole("group", { name: "الفترة" }).getByRole("button", { name: "هذا الشهر" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("تقارير جاهزة للتصدير")).toBeVisible();
  await expect(page.getByRole("heading", { name: "أداء المتاجر" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "أداء المناديب" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "مشويات أبو علي" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "محمود سامي" })).toBeVisible();
  await expect(page.getByText("قيد البناء")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير المتاجر (Excel)" }).first().click();
  expect((await download).suggestedFilename()).toMatch(/^stores-/);
});

test("settings: tabs, save changes, fixed rules, undo", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("region", { name: "المنصة" }).getByLabel("رقم الدعم")).toHaveValue("+20225550000");
  await expect(page.getByText("بوابة الدفع")).toBeVisible();
  await page.getByRole("radio", { name: "الدفع" }).click();
  const finance = page.getByRole("region", { name: "المالية" });
  const field = finance.getByLabel("نسبة المنصة من رسوم التوصيل (٪)");
  await expect(field).toHaveValue("10");
  await field.fill("80");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(finance.getByText(/القيمة لازم تكون بين/)).toBeVisible();
  await field.fill("12.5");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByText("تم حفظ «نسبة المنصة من رسوم التوصيل»")).toBeVisible();
  await expect(finance.getByText(/الافتراضي/)).toBeVisible();
  await page.getByRole("button", { name: "تراجع" }).click();
  await expect(field).toHaveValue("10");
  await page.getByRole("radio", { name: "الطلبات" }).click();
  const dispatch = page.getByRole("region", { name: "الإسناد (ثابت)" });
  await expect(dispatch.getByText("٦٠ ثانية")).toBeVisible();
  await expect(dispatch.getByText("ثابت", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "المناطق ورسوم التوصيل" })).toBeVisible();
});

test("zones: invalid GeoJSON is rejected", async ({ page }) => {
  await page.goto("/zones");
  await expect(page.getByText("التجمع الخامس")).toBeVisible();
  await page.getByRole("button", { name: "رسم منطقة جديدة" }).click();
  await page.getByLabel("الاسم بالعربية").fill("منطقة تجربة");
  await page.getByLabel("الاسم بالإنجليزية").fill("Test");
  await page.getByLabel(/رسوم التوصيل الأساسية/).fill("15");
  await page.getByLabel(/رسوم كل كيلو/).fill("3");
  await page.getByText("أو الصق حدود GeoJSON").click();
  await page.getByLabel("الحدود (GeoJSON)").fill('{"type":"Point","coordinates":[31,30]}');
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText(/GeoJSON غير صالح/)).toBeVisible();
});

test("zones: draw a new zone on the map", async ({ page }) => {
  await page.goto("/zones");
  await expect(page.getByText("التجمع الخامس")).toBeVisible();
  await page.getByRole("button", { name: "رسم منطقة جديدة" }).click();
  const map = page.getByTestId("zone-map");
  const box = (await map.boundingBox())!;
  for (const [x, y] of [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3]] as const) await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  await expect(page.getByText(/^(3|٣) نقطة$/)).toBeVisible();
  await page.getByLabel("الاسم بالعربية").fill("القاهرة الجديدة");
  await page.getByLabel("الاسم بالإنجليزية").fill("New Cairo");
  await page.getByLabel(/رسوم التوصيل الأساسية/).fill("15");
  await page.getByLabel(/رسوم كل كيلو/).fill("3");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("القاهرة الجديدة")).toBeVisible();
});

test("merchants: add a store", async ({ page }) => {
  await page.goto("/merchants");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "إضافة تاجر" }).click();
  await page.getByLabel("موبايل صاحب المتجر").fill("01012345678");
  await page.getByLabel("اسم المتجر بالعربية").fill("مطعم تجربة");
  await page.getByLabel("اسم المتجر بالإنجليزية").fill("Test Restaurant");
  await page.getByLabel("هاتف المتجر").fill("0225551234");
  await page.getByLabel("خط العرض").fill("30.0074");
  await page.getByLabel("خط الطول").fill("31.4913");
  await page.getByLabel("العنوان").fill("شارع التسعين");
  await page.getByRole("button", { name: "إضافة", exact: true }).click();
  await expect(page.getByText("تم إنشاء المتجر")).toBeVisible();
});

test("drivers: approve a driver under review", async ({ page }) => {
  await page.goto("/drivers");
  await page.getByRole("button", { name: /^بانتظار المراجعة/ }).click();
  await page.getByRole("button", { name: "مراجعة المستندات محمد علي" }).click();
  await page.getByRole("button", { name: "اعتماد الحساب" }).click();
  await expect(page.getByRole("cell", { name: "محمد علي", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "معتمد", exact: true }).click();
  await expect(page.getByRole("cell", { name: "محمد علي", exact: true })).toBeVisible();
});

test("drivers: approved driver with a new ride vehicle keeps approval", async ({ page }) => {
  await page.goto("/drivers");
  await expect(page.getByRole("img", { name: /^السائق · سيارة اقتصادية · قيد المراجعة/ })).toBeVisible();
  await page.getByRole("button", { name: "مراجعة المستندات كريم سامي" }).click();
  await expect(page.getByRole("heading", { name: "مركبة تطبيق السائق" })).toBeVisible();
  await expect(page.getByText("Kia Cerato")).toBeVisible();
  await expect(page.getByRole("button", { name: "رفض المندوب" })).toHaveCount(0);
  await page.getByRole("list", { name: "مركبة تطبيق السائق" }).getByRole("button", { name: "قبول رخصة المركبة" }).click();
  await page.getByRole("button", { name: "حفظ قرارات المستندات" }).click();
  await expect(page.getByRole("link", { name: "عرض كريم سامي" })).toBeVisible();
});

test("drivers: rejecting needs a reason", async ({ page }) => {
  await page.goto("/drivers");
  await page.getByRole("button", { name: "مراجعة المستندات محمد علي" }).click();
  await page.getByRole("button", { name: "رفض المندوب" }).click();
  await expect(page.getByText("اكتب سبب القرار")).toBeVisible();
});

test("finance: KPIs and record a cash remittance", async ({ page }) => {
  await page.goto("/finance");
  await expect(page.getByText("إجمالي المدفوعات")).toBeVisible();
  await page.getByRole("radio", { name: "نقدية المناديب" }).click();
  const remit = page.getByRole("form", { name: "توريد نقدية من مندوب" });
  await expect(remit.getByRole("option", { name: /أحمد حسن/ })).toBeAttached();
  await remit.getByLabel("المندوب").selectOption({ label: "أحمد حسن (+201022223333)" });
  await remit.getByLabel(/المبلغ/).fill("1500");
  await remit.getByRole("button", { name: "تسجيل التوريد" }).click();
  await expect(page.getByText("ضمن الحد")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "نقدية مورّدة" })).toBeVisible();
});

test("finance: approve, reject and pay out requests", async ({ page }) => {
  await page.goto("/finance");
  await page.getByRole("radio", { name: "سحوبات المناديب" }).click();
  const row = page.getByRole("row", { name: /فودافون كاش/ });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "رفض" }).click();
  await row.getByRole("button", { name: "تأكيد" }).click();
  await expect(row.getByText("اكتب سبب الرفض أولًا")).toBeVisible();
  await row.getByRole("button", { name: "إلغاء" }).click();
  await row.getByRole("button", { name: "اعتماد" }).click();
  await expect(row.getByText("معتمد بانتظار التحويل")).toBeVisible();

  await page.getByRole("radio", { name: "تسويات التجار" }).click();
  const approved = page.getByRole("row", { name: /تحويل بنكي/ });
  await approved.getByRole("button", { name: "تأكيد التحويل" }).click();
  await approved.getByRole("textbox").fill("TRX-1");
  await approved.getByRole("button", { name: "تأكيد", exact: true }).click();
  await expect(page.getByRole("row", { name: /تحويل بنكي/ }).getByText("تم التحويل")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "نقدية مورّدة" })).toHaveCount(0);
});

test("audit log filters by action type", async ({ page }) => {
  await page.goto("/audit");
  await expect(page.getByRole("cell", { name: "تعديل العمولة" })).toBeVisible();
  await page.getByLabel("نوع العملية").selectOption("payments");
  await expect(page.getByRole("cell", { name: "تعديل العمولة" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "تعديل نسبة التوصيل" })).toBeVisible();
  await page.getByText("bps: 1000").click();
  await expect(page.getByText('"bps": 1000')).toBeVisible();
  await expect(page.getByText("السجل للقراءة فقط")).toBeVisible();
});

test("customers: search and open details", async ({ page }) => {
  await page.goto("/customers");
  await expect(page.getByRole("cell", { name: "سارة محمود", exact: true })).toBeVisible();
  await page.goto("/customers?q=omar");
  await expect(page.getByRole("cell", { name: "سارة محمود", exact: true })).toHaveCount(0);
  await page.goto("/customers");
  await page.getByRole("link", { name: "عرض سارة محمود" }).click();
  await expect(page.getByRole("heading", { name: "سارة محمود" })).toBeVisible();
  await expect(page.getByRole("region", { name: "العناوين" }).getByText(/التجمع الخامس/)).toBeVisible();
  await page.getByRole("radio", { name: "التذاكر" }).click();
  await expect(page.getByRole("link", { name: /^T-/ }).first()).toBeVisible();
});

test("drivers: document history", async ({ page }) => {
  await page.goto("/drivers");
  await page.getByRole("button", { name: "مراجعة المستندات محمد علي" }).click();
  await page.getByRole("button", { name: "سجل المستندات" }).click();
  await expect(page.getByText("الصورة غير واضحة")).toBeVisible();
});

/** الاختبار ما بيلمسش سيرفر الخرائط: ستايل صغير بلا بلاطات. */
const MAP_HOST = "https://tiles.openfreemap.org/**";

test("live map falls back to the plain plot when the street map is down", async ({ page }) => {
  await page.route(MAP_HOST, (r) => r.abort());
  await page.goto("/live-map");
  await expect(page.getByText("خريطة الشوارع لم تُحمَّل")).toBeVisible();
  await expect(page.getByTestId("street-map")).toHaveCount(0);
  await expect(page.getByTestId("driver-dot")).toHaveCount(6);
});

test("live map shows moving drivers (mock tracking)", async ({ page }) => {
  await page.route(MAP_HOST, (r) => r.fulfill({ json: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "white" } }] } }));
  await page.goto("/live-map");
  await expect(page.getByText("متصل")).toBeVisible();
  await expect(page.getByTestId("street-map")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("driver-dot")).toHaveCount(6);
  await expect(page.getByTestId("active-count")).toHaveText(/^(6|٦)$/);
  const card = page.getByRole("region", { name: "بطاقة المندوب" });
  await expect(card).toContainText("MS-10001");
  await page.getByRole("button", { name: "في مشوار" }).click();
  await expect(page.getByTestId("driver-dot")).toHaveCount(2);
  await expect(card).toContainText("في مشوار");
});

test("stores: publish a draft, pause with a reason", async ({ page }) => {
  await page.goto("/merchants");
  await expect(page.getByText("صيدلية الشفاء")).toBeVisible();
  await page.getByRole("button", { name: "عرض صيدلية الشفاء" }).click();
  const panel = page.getByRole("region", { name: "صيدلية الشفاء" });
  await panel.getByRole("button", { name: "نشر" }).click();
  await expect(page.getByRole("row", { name: /صيدلية الشفاء/ }).getByText("نشط", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "إيقاف" }).click();
  await expect(panel.getByText("اكتب السبب أولًا")).toBeVisible();
  await panel.getByRole("textbox", { name: /السبب/ }).fill("مراجعة الأسعار");
  await panel.getByRole("button", { name: "إيقاف" }).click();
  await expect(page.getByRole("row", { name: /صيدلية الشفاء/ }).getByText("مغلق مؤقتًا")).toBeVisible();
});

test("stores: edit commission from the side panel", async ({ page }) => {
  await page.goto("/merchants");
  await page.getByRole("button", { name: "تعديل العمولة مشويات أبو علي" }).click();
  const panel = page.getByRole("region", { name: "تعديل عمولة مشويات أبو علي" });
  await panel.getByLabel("نسبة العمولة %").fill("12");
  await panel.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByRole("row", { name: /مشويات أبو علي/ }).getByText("12٪")).toBeVisible();
});

test("team: add support member; last admin is protected", async ({ page }) => {
  await page.goto("/roles");
  await expect(page.getByText("+201099000002")).toBeVisible();
  await page.getByRole("button", { name: "دعوة مستخدم" }).click();
  await page.getByLabel("رقم الموبايل").fill("01099000003");
  await page.getByRole("button", { name: "إضافة عضو" }).click();
  await expect(page.getByText("+201099000003")).toBeVisible();
  await page.getByRole("button", { name: "سحب مدير عام +201099000001" }).click();
  await expect(page.getByText("لا يمكن سحب آخر أدمن")).toBeVisible();
});

test("customers: block needs a reason", async ({ page }) => {
  await page.goto("/customers");
  await page.getByRole("button", { name: "إيقاف سارة محمود" }).click();
  const panel = page.getByRole("region", { name: "التفاصيل" });
  await panel.getByRole("button", { name: "حظر الحساب" }).click();
  await expect(panel.getByText("اكتب سبب الحظر أولًا")).toBeVisible();
  await panel.getByRole("textbox", { name: "سبب الحظر" }).fill("احتيال");
  await panel.getByRole("button", { name: "حظر الحساب" }).click();
  await expect(panel.getByRole("button", { name: "فك الحظر" })).toBeVisible();
});

test("support: reply to a ticket and resolve it", async ({ page }) => {
  await page.goto("/support");
  await page.getByRole("button", { name: /الطلب وصل ناقص صنف/ }).click();
  const panel = page.getByRole("region", { name: "التذكرة 1042" });
  await expect(panel.getByText("رقم الطلب ٢٠٤٣١")).toBeVisible();
  await panel.getByLabel("الرد").fill("هنراجع مع المطعم ونرجعلك خلال ساعة");
  await panel.getByRole("button", { name: "إرسال" }).click();
  await expect(panel.getByText("هنراجع مع المطعم ونرجعلك خلال ساعة")).toBeVisible();
  await expect(panel.getByText("بانتظار رد العميل")).toBeVisible();
  await panel.getByRole("button", { name: "تم الحل" }).click();
  await expect(panel.getByText("محلولة")).toBeVisible();
});

test("support: status pills and priority", async ({ page }) => {
  await page.goto("/support");
  await expect(page.getByRole("button", { name: /الطلب وصل ناقص صنف/ })).toBeVisible();
  await expect(page.getByText("عاجل")).toBeVisible();
  await page.getByRole("button", { name: "قيد المعالجة" }).click();
  await expect(page.getByRole("button", { name: /السحب متأخر/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /الطلب وصل ناقص صنف/ })).toHaveCount(0);
});

test("orders: wallet credit for an order", async ({ page }) => {
  await page.goto("/orders");
  await page.getByRole("link", { name: "عرض MS-10006" }).click();
  await expect(page.getByRole("heading", { name: "طلب MS-10006" })).toBeVisible();
  await expect(page.getByRole("region", { name: "مسار الطلب" })).toBeVisible();
  await page.getByRole("button", { name: "استرداد" }).click();
  const panel = page.getByRole("region", { name: "تعويض في المحفظة MS-10006" });
  await panel.getByRole("button", { name: "إضافة التعويض" }).click();
  await expect(panel.getByText(/أدخل مبلغًا أكبر من صفر/)).toBeVisible();
  await panel.getByLabel("المبلغ (ج.م)").fill("2000");
  await panel.getByLabel("السبب").fill("تأخير");
  await panel.getByRole("button", { name: "إضافة التعويض" }).click();
  await expect(panel.getByText(/أدخل مبلغًا أكبر من صفر/)).toBeVisible();
  await panel.getByLabel("المبلغ (ج.م)").fill("50");
  await panel.getByRole("button", { name: "إضافة التعويض" }).click();
  await expect(page.getByText(/تمت إضافة/)).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("orders: refund a card payment to the card", async ({ page }) => {
  await page.goto("/orders/10001");
  await page.getByRole("button", { name: "استرداد" }).click();
  const form = page.getByRole("form", { name: "استرداد من الدفعة" });
  await form.getByLabel("المبلغ (ج.م)").fill("100000");
  await form.getByLabel("السبب").fill("صنف ناقص");
  await form.getByRole("button", { name: "استرداد" }).click();
  await expect(form.getByRole("alert")).toContainText("أدخل مبلغًا أكبر من صفر");
  await form.getByLabel("المبلغ (ج.م)").fill("30");
  await form.getByLabel("إلى").selectOption("card");
  await form.getByRole("button", { name: "استرداد" }).click();
  await expect(page.getByText(/تم رد .* للبطاقة/)).toBeVisible();
});

test("driver profile: debt, documents and trips", async ({ page }) => {
  await page.goto("/drivers");
  await page.getByRole("link", { name: "عرض أحمد حسن" }).click();
  await expect(page.getByRole("heading", { name: "أحمد حسن" })).toBeVisible();
  await expect(page.getByRole("region", { name: "المديونية النقدية" }).getByRole("progressbar")).toBeVisible();
  await expect(page.getByRole("region", { name: "المستندات" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "مشوار" }).first()).toBeVisible();
  await expect(page.getByText("نسبة القبول")).toBeVisible();
  await expect(page.getByRole("region", { name: "الرحلات اليومية" }).getByRole("img")).toBeVisible();
  await expect(page.getByText("•••• 7781")).toBeVisible();
});

test("order details: internal notes and reassign driver", async ({ page }) => {
  await page.goto("/orders/10003");
  const notes = page.getByRole("region", { name: "ملاحظات داخلية" });
  await expect(notes.getByText(/العميل اتصل/)).toBeVisible();
  await notes.getByLabel("ملاحظة جديدة").fill("المندوب اتأخر عند المتجر");
  await notes.getByRole("button", { name: "إضافة" }).click();
  await expect(notes.getByText("المندوب اتأخر عند المتجر")).toBeVisible();
  await page.getByRole("button", { name: "إعادة تعيين مندوب" }).click();
  await page.getByRole("dialog", { name: "إعادة تعيين مندوب" }).getByRole("button", { name: "إعادة التعيين" }).click();
  await expect(page.getByText("أُعيد الطلب للبحث عن مندوب")).toBeVisible();
  // من غير مندوب: الأدمن يعيّن واحد بإيده، ولو كان رفض
  await page.getByRole("button", { name: "تعيين مندوب", exact: true }).click();
  const pick = page.getByRole("dialog", { name: "تعيين مندوب", exact: true });
  await expect(pick.getByText("رفض الطلب")).toBeVisible();
  await pick.getByRole("button", { name: "تعيين أحمد حسن" }).click();
  await expect(page.getByText("عُيّن المندوب للطلب")).toBeVisible();
  await expect(page.getByRole("button", { name: "إعادة تعيين مندوب" })).toBeEnabled();
});

test("order details: admin cancels with a reason", async ({ page }) => {
  await page.goto("/orders/10003");
  await page.getByRole("button", { name: "إلغاء الطلب" }).click();
  const dlg = page.getByRole("dialog", { name: "إلغاء الطلب" });
  await expect(dlg.getByRole("button", { name: "تأكيد الإلغاء" })).toBeDisabled();
  await dlg.getByLabel("سبب الإلغاء").fill("طلب تجريبي");
  await expect(dlg.getByRole("button", { name: "تأكيد الإلغاء" })).toBeEnabled();
  // Enter يرسل النموذج (على الموبايل اللوحة فوق زر الاسترداد فيخطئ Playwright نقطة الضغط).
  await dlg.getByLabel("سبب الإلغاء").press("Enter");
  await expect(page.getByText("تم إلغاء الطلب")).toBeVisible();
  await expect(page.getByRole("button", { name: "إلغاء الطلب" })).toBeDisabled();
});

test("notification bell lists alerts and marks them read", async ({ page }) => {
  await page.goto("/");
  const bell = page.getByRole("button", { name: /الإشعارات، \d+ جديدة/ });
  await bell.click();
  const dialog = page.getByRole("dialog", { name: "الإشعارات" });
  await expect(dialog.getByText("تذكرة دعم عالية الأولوية")).toBeVisible();
  await dialog.getByRole("tab", { name: "المناديب" }).click();
  await expect(dialog.getByText(/بانتظار مراجعة المستندات/)).toBeVisible();
  await dialog.getByRole("button", { name: "تعليم الكل كمقروء" }).click();
  await expect(page.getByRole("button", { name: "الإشعارات", exact: true })).toBeVisible();
});

test("customer profile: wallet balance and recent transactions", async ({ page }) => {
  await page.goto("/customers/00000000-0000-4000-8000-0000000000c1");
  const wallet = page.getByRole("region", { name: "المحفظة" });
  await expect(wallet.getByText("استرداد")).toBeVisible();
  await expect(wallet.getByText(/125[.,٫]5|١٢٥/)).toBeVisible();
});

test("errands (SA01): «اتسوقلي» tab, then items, bill vs expected and fees", async ({ page }) => {
  await page.goto("/orders");
  await page.getByRole("radio", { name: "اتسوقلي" }).press("Enter");
  const first = page.getByRole("row").nth(1);
  await expect(first).toContainText("اتسوقلي");
  await page.getByRole("row", { name: /MS-40001/ }).getByRole("link", { name: /عرض/ }).click();
  await expect(page.getByRole("heading", { name: /طلب اتسوقلي/ })).toBeVisible();
  const items = page.getByRole("region", { name: "قائمة المشتريات" });
  await expect(items.getByText("لبن جهينة 1 لتر")).toBeVisible();
  await expect(items.getByText(/بديل: عيش بلدي/)).toBeVisible();
  const bill = page.getByRole("region", { name: "الفاتورة والرسوم" });
  await expect(bill.getByText("رسم التسوق")).toBeVisible();
  await expect(bill.getByText("+30%")).toBeVisible();
  await expect(page.getByText("الفاتورة تنتظر موافقة العميل")).toBeVisible();
});

test("pay for me: «ادفعلي» tab, open reports, then the admin refunds the customer", async ({ page }) => {
  await page.goto("/orders");
  await page.getByRole("radio", { name: "ادفعلي" }).press("Enter");
  await expect(page.getByRole("row").nth(1)).toContainText("ادفعلي");
  await page.getByRole("button", { name: "بلاغات مفتوحة" }).click();
  await expect(page.getByRole("row", { name: /MS-50000/ })).toHaveCount(0);
  await page.getByRole("row", { name: /MS-50002/ }).getByRole("link", { name: /عرض/ }).click();
  await expect(page.getByRole("heading", { name: /طلب ادفعلي/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "بيانات الفاتورة" }).getByText("0123456789")).toBeVisible();
  await expect(page.getByRole("region", { name: "المبالغ" }).getByText("رسوم خدمة المنصة")).toBeVisible();
  const report = page.getByRole("region", { name: "بلاغ العميل" });
  await report.getByRole("button", { name: "أعد المبلغ للعميل" }).click();
  await expect(report.getByRole("alert")).toHaveText("اكتب سبب القرار");
  await report.getByRole("textbox").fill("الإيصال لا يطابق رقم الحساب");
  await report.getByRole("button", { name: "أعد المبلغ للعميل" }).click();
  await expect(report.getByText(/318|٣١٨/)).toBeVisible();
  await report.getByRole("button", { name: "تأكيد القرار" }).click();
  await expect(report.getByText(/قرار الإدارة/)).toBeVisible();
  await expect(report.getByRole("button")).toHaveCount(0);
});

test("header search looks across orders, customers, drivers and stores", async ({ page }) => {
  await page.goto("/finance");
  await page.getByRole("searchbox").first().fill("omar");
  await page.getByRole("searchbox").first().press("Enter");
  await expect(page).toHaveURL(/search\?q=omar/);
  await expect(page.getByRole("region", { name: "العملاء" }).getByRole("link", { name: /Omar Adel/ })).toBeVisible();
  await page.goto("/search?q=MS-10003");
  await page.getByRole("region", { name: "الطلبات والمشاوير والطرود" }).getByRole("link", { name: /MS-10003/ }).first().click();
  await expect(page.getByRole("heading", { name: "طلب MS-10003" })).toBeVisible();
  await page.goto("/search?q=" + encodeURIComponent("محمد"));
  await expect(page.getByRole("region", { name: "المناديب" }).getByRole("link", { name: /محمد علي/ })).toBeVisible();
});

test("dispatch: waiting orders, decline reasons, prep times, add a shift", async ({ page }) => {
  await page.goto("/dispatch");
  await expect(page.getByRole("region", { name: /تنتظر مندوبًا/ }).getByRole("link", { name: "MS-20431" })).toBeVisible();
  await expect(page.getByRole("region", { name: "أسباب الرفض" }).getByText("المتجر يتأخر")).toBeVisible();
  await page.getByRole("radio", { name: "أوقات التحضير" }).press("Enter");
  await expect(page.getByText("تلقائي حسب المتوسط")).toBeVisible();
  await page.getByRole("radio", { name: "المناوبات" }).press("Enter");
  await expect(page.getByRole("button", { name: "من حجز؟" })).toHaveCount(2);
  await page.getByLabel("كرر لعدد أيام").fill("3");
  await page.getByRole("button", { name: "إضافة المناوبة" }).click();
  await expect(page.getByRole("button", { name: "من حجز؟" })).toHaveCount(5);
  await page.getByRole("button", { name: "إلغاء المناوبة" }).first().click();
  await page.getByRole("button", { name: "تأكيد الإلغاء" }).click();
  await expect(page.getByRole("button", { name: "من حجز؟" })).toHaveCount(4);
});

test("an order nobody took: system notification, then assign a driver from the waiting list", async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await page.addInitScript(() => {
    const sent: string[] = [];
    class Fake { static permission = "granted"; static requestPermission = async () => "granted"; onclick = null; constructor(title: string) { sent.push(title); } close() {} }
    Object.assign(window, { Notification: Fake, sentNotices: sent });
    document.hasFocus = () => false;
  });
  await page.goto("/dispatch");
  await expect.poll(() => page.evaluate(() => (window as unknown as { sentNotices: string[] }).sentNotices)).toEqual([expect.stringContaining("20431")]);
  const waiting = page.getByRole("region", { name: /تنتظر مندوبًا/ });
  await waiting.getByRole("button", { name: "تعيين مندوب", exact: true }).click();
  await waiting.getByRole("button", { name: "تعيين محمود سامي" }).click();
  await expect(page.getByText("عُيّن المندوب للطلب")).toBeVisible();
  await expect(waiting.getByRole("link", { name: "MS-20431" })).toHaveCount(0);
});

test("order details: the offers log shows who declined and why", async ({ page }) => {
  await page.goto("/orders/10001");
  const log = page.getByRole("region", { name: "سجل العروض" });
  await expect(log.getByText(/المتجر يتأخر/)).toBeVisible();
  await expect(log.getByText("قبل", { exact: true })).toBeVisible();
});
