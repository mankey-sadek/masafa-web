import { expect, test } from "@playwright/test";

test("admin opens in Arabic RTL and lists orders", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "المؤشرات" })).toBeVisible();
  await page.goto("/orders");
  await expect(page.getByText("#10000")).toBeVisible();
});

test("english version is LTR", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("admin searches orders by number", async ({ page }) => {
  await page.goto("/orders");
  await expect(page.getByText("#10000")).toBeVisible();
  await page.getByLabel("بحث برقم الطلب").fill("10005");
  await expect(page.getByText("#10005")).toBeVisible();
  await expect(page.getByText("#10000")).toHaveCount(0);
});
