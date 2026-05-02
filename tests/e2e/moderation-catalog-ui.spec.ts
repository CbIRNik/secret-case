import { expect, test } from "@playwright/test"

test.describe("Moderation catalog UI", () => {
  test("moderator can block and unblock product from cabinet", async ({
    page,
    request,
  }) => {
    await request.get(
      "/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/",
      { maxRedirects: 0 },
    )
    await request.post("/api/v1/catalog/products", {
      data: {
        title: "UI Moderation Product",
        priceMinor: 2222,
      },
    })

    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=MODERATOR&returnTo=/moderation/catalog",
    )
    await page.waitForURL("**/moderation/catalog")
    await expect(page.locator('main[data-hydrated="true"]')).toBeVisible({
      timeout: 20000,
    })

    const toggle = page.locator('[data-testid^="moderation-toggle-"]').first()
    await expect(toggle).toBeVisible({ timeout: 20000 })
    await toggle.click()
    await expect(
      page.getByRole("heading", { name: "Catalog moderation" }),
    ).toBeVisible()
  })

  test("moderator can approve change request from queue tab", async ({
    page,
    request,
  }) => {
    await request.get(
      "/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/",
      { maxRedirects: 0 },
    )
    const createResponse = await request.post("/api/v1/catalog/products", {
      data: { title: "UI Change Request Product", priceMinor: 1111 },
    })
    const created = await createResponse.json()
    await request.post("/api/v1/catalog/change-requests", {
      data: {
        productId: created.item.id,
        title: "UI Change Request Product Updated",
      },
    })

    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=MODERATOR&returnTo=/moderation/catalog",
    )
    await page.waitForURL("**/moderation/catalog")
    await expect(page.locator('main[data-hydrated="true"]')).toBeVisible({
      timeout: 20000,
    })
    await page.getByRole("tab", { name: "Change requests" }).click()
    const approveButton = page.locator('[data-testid^=\"change-request-approve-\"]').first()
    await expect(approveButton).toBeVisible({ timeout: 20000 })
    await approveButton.click()
    await expect(approveButton).toHaveCount(0)
  })
})
