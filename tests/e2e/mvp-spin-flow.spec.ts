import { expect, test, type Page } from "@playwright/test"

test.describe.configure({ mode: "serial" })

async function openComposeWithSelections(page: Page, productSlots: Array<"__first__" | "__second__">) {
  await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/")
  await page.waitForURL("**/")

  const productsResponse = await page.request.get("/api/v1/catalog/products")
  expect(productsResponse.ok()).toBeTruthy()
  const payload = await productsResponse.json() as { items: Array<{ id: string }> }
  const catalogIds = payload.items.map((item) => item.id)

  const selectedItems = productSlots.map((slot, index) => ({
    id: `selection-${index + 1}`,
    productId: catalogIds[slot === "__first__" ? 0 : 1] ?? catalogIds[0] ?? "",
  }))

  await page.goto("/spin/compose")
  await page.waitForURL("**/spin/compose")
  await page.evaluate((state) => {
    const serialized = JSON.stringify({
      selectedItems: state,
      excludedIds: [],
      code: "",
    })
    localStorage.setItem("spin-composer-state:v1", serialized)
    sessionStorage.setItem("spin-composer-state:v1", serialized)
  }, selectedItems)
  await page.reload()
  await page.waitForURL("**/spin/compose")
  await expect(page.getByTestId("selected-count")).toHaveText(String(selectedItems.length), { timeout: 15000 })
}

async function readQuotePrice(page: Page) {
  const rawText = await page.getByTestId("spin-quote-final-price").innerText()
  const normalized = rawText
    .replace(/[^\d,.\-]/g, "")
    .replace(",", ".")

  return Number.parseFloat(normalized)
}

async function readCsrfToken(page: Page) {
  const token = (await page.context().cookies())
    .find((cookie) => cookie.name === "sb_csrf")
    ?.value

  expect(token).toBeTruthy()
  return token as string
}

async function waitForComposeReady(page: Page) {
  await expect(page.getByTestId("spin-controls-panel")).toBeVisible({ timeout: 15000 })
  await expect(page.getByTestId("selected-count")).toBeVisible({ timeout: 15000 })
}

function parseLocalizedNumber(value: string | null | undefined) {
  return Number.parseFloat(String(value ?? "").replace(/[^\d,.\-]/g, "").replace(",", "."))
}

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
    await expect(page.getByTestId("topup-amount-input")).toBeVisible()
    await expect(page.getByTestId("wallet-topup")).toBeVisible()
  })

  test("profile and header show fractional wallet balance after topup", async ({ page }) => {
    await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/profile")
    await page.waitForURL("**/profile")
    const initialBalance = parseLocalizedNumber(await page.getByTestId("profile-wallet-balance-value").textContent())

    const csrfToken = await readCsrfToken(page)
    const createTopupResponse = await page.request.post("/api/v1/wallet/topups", {
      headers: {
        "X-CSRF-Token": csrfToken,
        "Idempotency-Key": "profile-decimal-wallet-topup",
        "X-Antifraud-Mock": "allow",
      },
      data: {
        amountMoneyMinor: 1_700,
        currency: "RUB",
      },
    })
    expect(createTopupResponse.ok()).toBeTruthy()
    const created = await createTopupResponse.json() as { topup: { id: string } }

    const commitTopupResponse = await page.request.post("/api/v1/payments", {
      headers: {
        "X-CSRF-Token": csrfToken,
      },
      data: {
        type: "payment_succeeded",
        topupId: created.topup.id,
      },
    })
    expect(commitTopupResponse.ok()).toBeTruthy()

    await page.reload()

    const expectedBalance = (initialBalance + 1.7).toFixed(1).replace(".", "[,.]")
    await expect(page.getByTestId("profile-wallet-balance-value")).toHaveText(new RegExp(expectedBalance))
    await expect(page.getByTestId("header-wallet-balance-value")).toHaveText(new RegExp(expectedBalance))
  })

  test("buyer can compose manual spin case and see quote", async ({ page }) => {
    await openComposeWithSelections(page, ["__first__", "__second__"])
    await page.getByTestId("spin-activate-codes-button").click()

    await expect(page.getByTestId("spin-quote-odds")).toHaveText("1 / 2")
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("buyer can apply promo code in quote", async ({ page }) => {
    await openComposeWithSelections(page, ["__first__", "__second__"])
    await page.getByTestId("spin-code-input").fill("WELCOME10")
    await page.getByTestId("spin-activate-codes-button").click()

    await expect(page.getByTestId("spin-quote-discount")).toBeVisible()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("buyer can spin and receive deterministic server result", async ({
    page,
  }) => {
    await openComposeWithSelections(page, ["__first__", "__second__"])
    await page.getByTestId("spin-activate-codes-button").click()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()

    await page.getByTestId("spin-submit-button").click()

    await expect(page.getByTestId("spin-result-item")).toBeVisible()
    await expect(page.getByTestId("spin-result-odds")).toBeVisible()
    await expect(page.getByText(/Request failed|Запрос не выполнен/i)).toHaveCount(0)
    await expect(page.getByText(/Could not complete the action|Не удалось выполнить действие/i)).toHaveCount(0)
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

    await openComposeWithSelections(page, ["__first__", "__second__"])
    await page.getByTestId("spin-code-input").fill(createdGift.code)
    await page.getByTestId("spin-activate-codes-button").click()
    await expect(page.getByTestId("spin-quote-discount")).toBeVisible()
    await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  })

  test("spin is persisted in history with detailed fields", async ({
    page,
  }) => {
    await openComposeWithSelections(page, ["__first__", "__second__"])
    await page.getByTestId("spin-activate-codes-button").click()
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

  test("history detail paginates composition items", async ({ page }) => {
    await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/spin/compose")
    await page.waitForURL("**/spin/compose")
    await waitForComposeReady(page)

    const csrfToken = (await page.context().cookies())
      .find((cookie) => cookie.name === "sb_csrf")
      ?.value
    expect(csrfToken).toBeTruthy()

    const createTopupResponse = await page.request.post("/api/v1/wallet/topups", {
      headers: {
        "X-CSRF-Token": csrfToken as string,
        "Idempotency-Key": "history-detail-pagination-topup",
        "X-Antifraud-Mock": "allow",
      },
      data: {
        amountMoneyMinor: 5_000,
        currency: "RUB",
      },
    })
    expect(createTopupResponse.ok()).toBeTruthy()
    const createdTopup = await createTopupResponse.json() as { topup: { id: string } }

    const commitTopupResponse = await page.request.post("/api/v1/payments", {
      headers: {
        "X-CSRF-Token": csrfToken as string,
      },
      data: {
        type: "payment_succeeded",
        topupId: createdTopup.topup.id,
      },
    })
    expect(commitTopupResponse.ok()).toBeTruthy()

    const catalogResponse = await page.request.get("/api/v1/catalog/products")
    expect(catalogResponse.ok()).toBeTruthy()
    const catalogPayload = await catalogResponse.json() as { items: Array<{ id: string }> }
    const ids = catalogPayload.items.slice(0, 3).map((item) => item.id)
    expect(ids.length).toBeGreaterThanOrEqual(2)

    const selectedItems = Array.from({ length: 12 }, (_, index) => ({
      id: `selection-${index + 1}`,
      productId: ids[index % ids.length]!,
    }))

    await page.goto("/spin/compose")
    await page.waitForURL("**/spin/compose")
    await expect(page.getByTestId("selected-count")).toBeVisible()
    await page.evaluate((state) => {
      const serialized = JSON.stringify({
        selectedItems: state,
        excludedIds: [],
        code: "",
      })
      localStorage.setItem("spin-composer-state:v1", serialized)
      sessionStorage.setItem("spin-composer-state:v1", serialized)
      window.dispatchEvent(new StorageEvent("storage", {
        key: "spin-composer-state:v1",
        newValue: serialized,
        storageArea: window.localStorage,
      }))
    }, selectedItems)
    await expect(page.getByTestId("selected-count")).toHaveText("12", { timeout: 15000 })

    await page.getByTestId("spin-submit-button").click()

    await page.goto("/profile/history")
    await page.getByTestId("history-spin-row-0").click()
    await expect(page).toHaveURL(/\/profile\/history-details\//)

    const compositionRows = page.locator('li[data-testid^="history-detail-item-"]')
    await expect(compositionRows).toHaveCount(10)

    await page.locator('[data-slot="pagination"]').getByText("2", { exact: true }).click()

    await expect(compositionRows).toHaveCount(2)
  })

  test("duplicate products can be managed independently in compose", async ({ page }) => {
    await openComposeWithSelections(page, ["__first__", "__first__", "__second__"])

    await expect(page.getByTestId("spin-quote-odds")).toHaveText("1 / 3")
    await expect(page.getByTestId("spin-quote-final-price")).toContainText(/[,.]/)
    await expect
      .poll(async () => readQuotePrice(page))
      .toBeCloseTo(15.57, 2)

    await page.getByTestId("selected-product-0-toggle-exclusion").click()
    await expect(page.getByTestId("spin-quote-odds")).toHaveText("1 / 2")
    await expect
      .poll(async () => readQuotePrice(page))
      .toBeCloseTo(15.6, 2)

    await page.getByTestId("selected-product-0-toggle-exclusion").click()
    await expect(page.getByTestId("spin-quote-odds")).toHaveText("1 / 3")
    await expect
      .poll(async () => readQuotePrice(page))
      .toBeCloseTo(15.57, 2)

    await page.getByTestId("selected-product-0-remove").click()
    await expect(page.getByTestId("selected-count")).toHaveText("2")
    await expect(page.getByTestId("spin-quote-odds")).toHaveText("1 / 2")
    await expect
      .poll(async () => readQuotePrice(page))
      .toBeCloseTo(15.6, 2)
  })

  test("invalid activation code shows friendly toast and no inline raw error", async ({ page }) => {
    await openComposeWithSelections(page, ["__first__", "__second__"])

    let invalidCodeInjected = false
    await page.route("**/api/v1/spins/quote", async (route) => {
      const body = route.request().postDataJSON() as { code?: string } | null
      if (!invalidCodeInjected && body?.code === "INVALID-CODE-123") {
        invalidCodeInjected = true
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ statusMessage: "invalid code" }),
        })
        return
      }
      await route.continue()
    })

    await page.getByTestId("spin-code-input").fill("INVALID-CODE-123")
    await page.getByTestId("spin-activate-codes-button").click()

    await expect(page.getByText(/Invalid code|Код неверен/i)).toBeVisible()
    await expect(page.getByText(/Request failed|Запрос не выполнен/i)).toHaveCount(0)
    await expect(page.getByRole("button", { name: /Retry quote|Повторить расчёт/i })).toHaveCount(0)
    await expect(page.getByTestId("spin-code-input")).toHaveValue("")
    await page.unroute("**/api/v1/spins/quote")
  })
})
