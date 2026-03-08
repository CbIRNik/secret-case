import { expect, test } from "@playwright/test"

test("home page renders catalog preview and link", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("link", { name: "SpinBerry" }).first()).toBeVisible()
  await expect(page.getByText("Превью каталога")).toBeVisible()
  await expect(page.getByRole("link", { name: "Открыть полный каталог" }).first()).toHaveAttribute("href", "/catalog")
})

test("auth-required redirect dialog closes cleanly", async ({ page }) => {
  await page.goto("/?auth=register&returnTo=%2Fspin%2Fcompose")
  await expect(page).toHaveURL(/auth=register/)
  await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible()

  await page.getByRole("button", { name: "Close" }).click()
  await expect(page).not.toHaveURL(/auth=register/)
  await expect(page).not.toHaveURL(/returnTo=/)
  await expect(page.getByRole("link", { name: "Открыть полный каталог" }).first()).toBeVisible()
})

test("home hero slider controls are usable on mobile", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()

  await page.goto("/")
  await expect(page.getByTestId("home-hero-prev")).toBeVisible()
  await expect(page.getByTestId("home-hero-next")).toBeVisible()

  await page.getByTestId("home-hero-next").click()
  await page.getByTestId("home-hero-prev").click()
  await expect(page.locator("section.hero-panel h1").first()).toBeVisible()

  await context.close()
})
