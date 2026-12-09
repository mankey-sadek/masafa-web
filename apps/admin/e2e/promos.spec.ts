import { expect, test } from "@playwright/test";

// شاشات البنرات والإعلانات والعروض (A16–A18) في وضع البيانات التجريبية.

test("banners: reorder and publish a new banner", async ({ page }) => {
  await page.goto("/banners");
  const list = page.getByRole("table", { name: "البنرات بالترتيب" });
  await expect(list.getByRole("row").nth(1)).toContainText("توصيل مجاني لأول طلب");
  await page.getByRole("button", { name: "لأسفل توصيل مجاني لأول طلب" }).click();
  await expect(list.getByRole("row").nth(1)).toContainText("خصم ٢٠٪ على البقالة");

  const editor = page.getByRole("region", { name: "بنر جديد" });
  await editor.getByLabel("العنوان بالعربية").fill("عرض الجمعة");
  await editor.getByLabel("العنوان بالإنجليزية").fill("Friday deal");
  // Enter يرسل النموذج كـ«نشر» (على الموبايل الصفحة تمرر داخل حاوية فيخطئ Playwright نقطة الضغط).
  await editor.getByLabel("العنوان بالإنجليزية").press("Enter");
  await expect(list.getByRole("row").filter({ hasText: "عرض الجمعة" })).toBeVisible();
  await page.getByRole("radio", { name: "الكل" }).press("Enter");
  await expect(list.getByRole("row").filter({ hasText: "عرض الجمعة" })).toBeVisible();
});

test("ads: banner slot needs a banner; reject with a reason", async ({ page }) => {
  await page.goto("/ads");
  const row = page.getByRole("row", { name: /بيتزا الحي/ });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "موافقة" }).click();
  await row.getByRole("button", { name: "موافقة" }).click();
  await expect(row.getByRole("alert")).toHaveText("اختر بنر الشريك لمكان البنر الثالث");
  await row.getByRole("button", { name: "إلغاء" }).click();
  await row.getByRole("button", { name: "رفض" }).click();
  await row.getByLabel("سبب الرفض").fill("الصورة غير واضحة");
  await row.getByRole("button", { name: "رفض" }).click();
  await expect(page.getByText("تم رفض حملة بيتزا الحي")).toBeVisible();
});

test("offers: approve a pending offer and add a platform coupon", async ({ page }) => {
  await page.goto("/offers");
  await page.getByRole("button", { name: "موافقة خصم ٢٠٪" }).click();
  await expect(page.getByText("تمت الموافقة على «خصم ٢٠٪»")).toBeVisible();

  await page.getByRole("button", { name: "عرض جديد" }).click();
  const editor = page.getByRole("region", { name: "عرض جديد" });
  await editor.getByLabel("اسم العرض بالعربية").fill("كوبون الشتاء");
  await editor.getByLabel("اسم العرض بالإنجليزية").fill("Winter coupon");
  await editor.getByLabel(/كود الكوبون/).fill("WINTER25");
  await editor.getByLabel("نسبة الخصم ٪").fill("25");
  await editor.getByLabel(/نصيب المنصة/).fill("100");
  await editor.getByRole("button", { name: "نشر", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "كوبون الشتاء" })).toBeVisible();
  await expect(editor.getByLabel("اسم العرض بالعربية")).toHaveValue("");
  await page.getByRole("button", { name: "توصيل مجاني" }).click();
  await expect(page.getByRole("row").filter({ hasText: "كوبون الشتاء" })).toHaveCount(0);
});
