import { expect, test } from "@playwright/test";

test("merchant accepts a new order with a prep time", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "قبول" }).first().click();
  await expect(page.getByRole("region", { name: /قيد التحضير/ }).getByText("MS-20431")).toBeVisible();
});
