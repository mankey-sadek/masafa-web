import { expect, test } from "@playwright/test";

test("admin opens in Arabic RTL and lists orders", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "المؤشرات" })).toBeVisible();
  await page.goto("/orders");
  await expect(page.getByText("MS-10000")).toBeVisible();
});

test("english version is LTR", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("admin searches orders by number", async ({ page }) => {
  await page.goto("/orders");
  await expect(page.getByText("MS-10000")).toBeVisible();
  await page.getByRole("searchbox").first().fill("10005");
  await page.getByRole("searchbox").first().press("Enter");
  await expect(page.getByRole("row", { name: /MS-10005/ })).toBeVisible();
  await expect(page.getByText("MS-10000")).toHaveCount(0);
});

test("admin orders: status pills and header search", async ({ page }) => {
  await page.goto("/orders?q=MS-10005");
  await expect(page.getByRole("row", { name: /MS-10005/ })).toBeVisible();
  await expect(page.getByText("MS-10000")).toHaveCount(0);
  await page.goto("/orders");
  await page.getByRole("button", { name: "ملغي" }).click();
  await expect(page.getByRole("button", { name: "ملغي" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "كل الحالات" }).click();
  await expect(page.getByText("MS-10000")).toBeVisible();
});
