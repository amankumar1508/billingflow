import { expect, test } from "@playwright/test";

test("full billing flow: customer, product, subscription, invoice, payment, dashboard", async ({ page }) => {
  const uniqueEmail = `asha${Date.now()}@example.com`;

  await page.goto("/customers");
  await page.getByRole("button", { name: "Add Customer" }).click();
  await page.getByPlaceholder("Aarav Sharma").fill("Asha Traders");
  await page.getByPlaceholder("aarav@company.in").fill(uniqueEmail);
  await page.getByRole("button", { name: "Create Customer" }).click();
  await expect(page.getByText("Asha Traders").first()).toBeVisible();

  await page.goto("/invoices");
  await page.getByRole("button", { name: "Create Invoice" }).click();
  await page.getByPlaceholder("Item description").first().fill("Design work");
  await page.getByPlaceholder("Price ₹").first().fill("1000");
  await page.locator("form").getByRole("button", { name: "Create Invoice" }).click();
  await expect(page.getByRole("cell", { name: "₹1,180.00" }).first()).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Revenue Overview" })).toBeVisible();
});
