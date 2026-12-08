import { expect, test } from "@playwright/test";

// يعمل في وضع البيانات التجريبية: NEXT_PUBLIC_USE_MOCKS=1 pnpm build
test("merchant accepts a new order with a prep time", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("#20431")).toBeVisible();
  await page.getByRole("button", { name: "قبول" }).first().click();
  await expect(page.getByRole("region", { name: /قيد التحضير/ }).getByText("#20431")).toBeVisible();
});

test("merchant sees the sales summary", async ({ page }) => {
  await page.goto("/reports");
  await expect(page.getByText("صافي المستحق")).toBeVisible();
  await expect(page.getByText("المبيعات اليومية")).toBeVisible();
});

test("merchant sees the store statement", async ({ page }) => {
  await page.goto("/statement");
  await expect(page.getByText("الرصيد المستحق للمتجر")).toBeVisible();
  await expect(page.getByText("#1047")).toBeVisible();
  await expect(page.getByText("استرداد", { exact: true })).toBeVisible();
});

test("merchant staff: add and remove a staff member", async ({ page }) => {
  await page.goto("/staff");
  await expect(page.getByText("+201011110000")).toBeVisible();
  await page.getByLabel("رقم موبايل الموظف").fill("01022220000");
  await page.getByRole("button", { name: "إضافة موظف" }).click();
  await expect(page.getByText("+201022220000")).toBeVisible();
  await page.getByRole("button", { name: "إزالة +201011110000" }).click();
  await expect(page.getByText("+201011110000")).toHaveCount(0);
});
