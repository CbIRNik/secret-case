import { expect, test } from "@playwright/test"

test("home page renders", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByText("SpinBerry")).toBeVisible()
  await expect(page.getByText("Каталог + spin flow")).toBeVisible()
})
