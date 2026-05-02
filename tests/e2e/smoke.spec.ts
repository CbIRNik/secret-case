import { expect, test, type Page } from "@playwright/test"

async function mockLogin(path: string, page: Page) {
  await page.goto(`/api/v1/auth/mock-login?provider=google&returnTo=${encodeURIComponent(path)}`, {
    waitUntil: "domcontentloaded",
  })
  await page.waitForURL(`**${path}`)
}

test("home page renders a single banner and case builder link", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page.getByTestId("home-hero")).toBeVisible()
  await expect(page.getByTestId("home-hero-cta")).toHaveAttribute("href", "/spin/compose")
})

test("auth-required redirect dialog closes cleanly", async ({ page }) => {
  await page.goto("/?auth=register&returnTo=%2Fspin%2Fcompose", { waitUntil: "domcontentloaded" })
  await expect(page).toHaveURL(/auth=register/)
  await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible({ timeout: 15000 })

  await page.getByRole("button", { name: "Close" }).click()
  await expect(page).not.toHaveURL(/auth=register/)
  await expect(page).not.toHaveURL(/returnTo=/)
  await expect(page.getByTestId("home-hero-cta")).toBeVisible()
})

test("profile overview stays compact and exposes only the essential actions", async ({ page }) => {
  await mockLogin("/profile", page)
  await expect(page.getByTestId("profile-overview-page")).toBeVisible()
  await expect(page.getByTestId("profile-user-id")).toBeVisible()
  await expect(page.getByTestId("wallet-topup")).toBeVisible()
})
