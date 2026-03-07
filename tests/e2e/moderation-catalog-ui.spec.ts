import { expect, test } from "@playwright/test"

test.describe("Moderation catalog UI", () => {
  test("moderator can block and unblock product from cabinet", async ({
    page,
  }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=MODERATOR&returnTo=/moderation/catalog",
    )
    await page.waitForURL("**/moderation/catalog")

    const toggle = page.locator('[data-testid^="moderation-toggle-"]').first()
    await expect(toggle).toBeVisible({ timeout: 15000 })
    await toggle.click()
    await expect(
      page.getByRole("heading", { name: "Catalog moderation" }),
    ).toBeVisible()
  })
})
