import { expect, test } from "@playwright/test"

test.describe("MVP spin flow (TDD)", () => {
  test("user can sign in via OAuth and open profile with wallet", async ({
    page,
  }) => {
    await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/profile")
    await page.waitForURL("**/profile")
    await expect(page.getByTestId("profile-wallet-balance")).toBeVisible()
  })

  test("buyer can open topup controls in profile", async ({ page }) => {
    await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/profile")
    await page.waitForURL("**/profile")

    await expect(page.getByTestId("profile-wallet-balance")).toBeVisible()

    await page.getByRole("spinbutton").fill("1000")
    await page.getByTestId("wallet-topup").click()
    await expect(page.getByTestId("wallet-topup-state")).toBeVisible()
  })

  test("buyer can compose manual spin case and see quote", async ({ page }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose",
    )
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.waitForLoadState("networkidle")

    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 0")
    await page.getByTestId("product-card-0-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 1")
    await page.getByTestId("product-card-1-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 2")
    await page.getByTestId("spin-quote-button").click()

    await expect(page.getByTestId("spin-quote-odds")).toHaveText("Odds: 1/2")
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("buyer can apply promo code in quote", async ({ page }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose",
    )
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.waitForLoadState("networkidle")

    await page.getByTestId("product-card-0-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 1")
    await page.getByTestId("product-card-1-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 2")
    await page.getByTestId("promo-code-input").fill("WELCOME10")
    await page.getByTestId("spin-quote-button").click()

    await expect(page.getByTestId("spin-quote-discount")).toContainText(
      "Discount:",
    )
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("buyer can spin and receive deterministic server result", async ({
    page,
  }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose",
    )
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.waitForLoadState("networkidle")

    await page.getByTestId("product-card-0-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 1")
    await page.getByTestId("product-card-1-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 2")
    await page.getByTestId("spin-quote-button").click()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()

    await page.getByTestId("spin-submit-button").click()

    await expect(page.getByTestId("spin-result-item")).toBeVisible()
    await expect(page.getByTestId("spin-result-odds")).toBeVisible()
  })

  test("buyer can apply gift code in quote", async ({ page }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/",
    )
    await page.waitForURL("**/")

    const createGiftResponse = await page.request.post("/api/v1/issuer/gifts", {
      data: {
        maxUses: 1,
        discountBerries: 40,
      },
    })
    expect(createGiftResponse.ok()).toBeTruthy()
    const createdGift = (await createGiftResponse.json()) as { code: string }

    await page.goto(
      "/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose",
    )
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.waitForLoadState("networkidle")

    await page.getByTestId("product-card-0-add-to-spin").dblclick()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 1")
    await page.getByTestId("product-card-1-add-to-spin").dblclick()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 2")

    await page.getByTestId("gift-code-input").fill(createdGift.code)
    await page.getByTestId("spin-quote-button").click()
    await expect(page.getByTestId("spin-quote-discount")).toBeVisible()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("spin is persisted in history with detailed fields", async ({
    page,
  }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose",
    )
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.waitForLoadState("networkidle")
    await page.getByTestId("product-card-0-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 1")
    await page.getByTestId("product-card-1-add-to-spin").click()
    await expect(page.getByTestId("selected-count")).toHaveText("Selected: 2")
    await page.getByTestId("spin-quote-button").click()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
    await page.getByTestId("spin-submit-button").click()

    await page.goto("/profile/history")

    await expect(page.getByTestId("history-spin-row-0")).toBeVisible()
    await expect(page.getByTestId("history-spin-row-0-status")).toBeVisible()
    await expect(
      page.getByTestId("history-spin-row-0-winning-item"),
    ).toBeVisible()
    await expect(page.getByTestId("history-spin-row-0-price")).toBeVisible()
  })
})
