import { expect, test } from "@playwright/test"

test("spin compose desktop split keeps height, scroll and padding after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/")
  await page.waitForURL("**/")

  const catalogResponse = await page.request.get("/api/v1/catalog/products")
  expect(catalogResponse.ok()).toBeTruthy()
  const catalogPayload = await catalogResponse.json() as { items: Array<{ id: string }> }
  const ids = catalogPayload.items.slice(0, 3).map((item) => item.id)
  expect(ids.length).toBeGreaterThanOrEqual(2)
  const selectedItems = Array.from({ length: 20 }, (_, index) => ({
    id: `selection-${index + 1}`,
    productId: ids[index % ids.length]!,
  }))

  await page.goto("/spin/compose")
  await page.waitForURL("**/spin/compose")
  await page.evaluate((state) => {
    const payload = JSON.stringify({
      selectedItems: state,
      excludedIds: [],
      code: "",
    })
    localStorage.setItem("spin-composer-state:v1", payload)
    sessionStorage.setItem("spin-composer-state:v1", payload)
    window.dispatchEvent(new StorageEvent("storage", {
      key: "spin-composer-state:v1",
      newValue: payload,
      storageArea: window.localStorage,
    }))
  }, selectedItems)
  await expect(page.getByTestId("selected-count")).toHaveText("20", { timeout: 15000 })

  const controlsPanel = page.getByTestId("spin-controls-panel")
  const productsPanel = page.getByTestId("spin-products-panel")
  const caseSection = page.getByTestId("spin-case-section")
  const controlsSection = page.getByTestId("spin-controls-section")
  const selectedProductsGrid = page.getByTestId("selected-products-grid")
  const activateCodesButton = page.getByTestId("spin-activate-codes-button")
  const spinSubmitButton = page.getByTestId("spin-submit-button")

  const [controlsBoxBeforeReload, productsBoxBeforeReload] = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
  ])

  expect(controlsBoxBeforeReload).not.toBeNull()
  expect(productsBoxBeforeReload).not.toBeNull()
  expect(Math.abs((controlsBoxBeforeReload?.height ?? 0) - (productsBoxBeforeReload?.height ?? 0))).toBeLessThan(3)

  await expect(selectedProductsGrid).toBeVisible()
  const overflowY = await selectedProductsGrid.evaluate((node) => window.getComputedStyle(node).overflowY)
  expect(["auto", "scroll"]).toContain(overflowY)
  const scrollProbe = await selectedProductsGrid.evaluate((node) => {
    const before = node.scrollTop
    node.scrollTop = before + 200
    return {
      scrollHeight: node.scrollHeight,
      clientHeight: node.clientHeight,
      after: node.scrollTop,
    }
  })
  if (scrollProbe.scrollHeight > scrollProbe.clientHeight) {
    expect(scrollProbe.after).toBeGreaterThan(0)
  }

  await activateCodesButton.click()
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  await expect(spinSubmitButton).toBeEnabled()
  const initialButtonBox = await spinSubmitButton.boundingBox()
  expect(initialButtonBox).not.toBeNull()
  const baselineButtonY = initialButtonBox?.y ?? 0
  const baselineScrollY = await page.evaluate(() => window.scrollY)

  await spinSubmitButton.evaluate((node: HTMLElement) => node.click())
  await expect(page.getByTestId("spin-result-item")).toBeVisible({ timeout: 15000 })
  const nextButtonBox = await spinSubmitButton.boundingBox()
  expect(nextButtonBox).not.toBeNull()
  const nextButtonY = nextButtonBox?.y ?? baselineButtonY
  const nextScrollY = await page.evaluate(() => window.scrollY)
  expect(Math.abs(nextButtonY - baselineButtonY)).toBeLessThan(4)
  expect(Math.abs(nextScrollY - baselineScrollY)).toBeLessThan(2)

  const [controlsPaddingBottom, casePaddingBottom, productsPaddingBottom] = await Promise.all([
    controlsSection.evaluate((node) => Number.parseFloat(window.getComputedStyle(node).paddingBottom)),
    caseSection.evaluate((node) => Number.parseFloat(window.getComputedStyle(node).paddingBottom)),
    productsPanel.evaluate((node) => Number.parseFloat(window.getComputedStyle(node).paddingBottom)),
  ])

  expect(Math.abs(controlsPaddingBottom - productsPaddingBottom)).toBeLessThan(0.5)
  expect(Math.abs(casePaddingBottom - productsPaddingBottom)).toBeLessThan(0.5)

  await page.reload()
  await page.waitForURL("**/spin/compose")
  await expect(page.getByTestId("selected-count")).toHaveText("20", { timeout: 15000 })

  const [controlsBoxAfterReload, productsBoxAfterReload] = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
  ])

  expect(controlsBoxAfterReload).not.toBeNull()
  expect(productsBoxAfterReload).not.toBeNull()
  expect(Math.abs((controlsBoxAfterReload?.height ?? 0) - (productsBoxAfterReload?.height ?? 0))).toBeLessThan(3)
})

test("spin compose mobile keeps viewport stable when spin starts", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/")
  await page.waitForURL("**/")

  const catalogResponse = await page.request.get("/api/v1/catalog/products")
  expect(catalogResponse.ok()).toBeTruthy()
  const catalogPayload = await catalogResponse.json() as { items: Array<{ id: string }> }
  expect(catalogPayload.items.length).toBeGreaterThanOrEqual(2)
  const selectedItems = catalogPayload.items.slice(0, 2).map((item, index) => ({
    id: `selection-${index + 1}`,
    productId: item.id,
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
    window.dispatchEvent(new StorageEvent("storage", {
      key: "spin-composer-state:v1",
      newValue: serialized,
      storageArea: window.localStorage,
    }))
  }, selectedItems)
  await expect(page.getByTestId("selected-count")).toHaveText("2", { timeout: 15000 })

  await page.getByTestId("spin-activate-codes-button").click()
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  await expect(page.getByTestId("spin-submit-button")).toBeEnabled()

  const spinSubmitButton = page.getByTestId("spin-submit-button")
  await spinSubmitButton.scrollIntoViewIfNeeded()
  await page.evaluate(() => {
    const button = document.querySelector("[data-testid='spin-submit-button']") as HTMLElement | null
    if (!button) return
    window.scrollBy({ top: button.getBoundingClientRect().top - 8, behavior: "auto" })
  })

  const beforeScrollY = await page.evaluate(() => window.scrollY)
  const beforeButtonBox = await spinSubmitButton.boundingBox()
  expect(beforeButtonBox).not.toBeNull()
  const beforeButtonTop = beforeButtonBox?.y ?? 0
  const beforeUrl = page.url()

  await spinSubmitButton.click()
  await page.waitForTimeout(700)
  if (page.url() !== beforeUrl) {
    await page.waitForURL("**/spin/compose")
  }

  const afterScrollY = await page.evaluate(() => window.scrollY)
  expect(Math.abs(afterScrollY - beforeScrollY)).toBeLessThan(450)

  const afterButtonBox = await spinSubmitButton.boundingBox()
  expect(afterButtonBox).not.toBeNull()
  expect(Math.abs((afterButtonBox?.y ?? beforeButtonTop) - beforeButtonTop)).toBeLessThan(450)
})

test("spin compose desktop keeps panel widths stable during spin", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto("/api/v1/auth/mock-login?provider=google&returnTo=/")
  await page.waitForURL("**/")

  const catalogResponse = await page.request.get("/api/v1/catalog/products")
  expect(catalogResponse.ok()).toBeTruthy()
  const catalogPayload = await catalogResponse.json() as { items: Array<{ id: string }> }
  const ids = catalogPayload.items.slice(0, 3).map((item) => item.id)
  expect(ids.length).toBeGreaterThanOrEqual(2)
  const selectedItems = Array.from({ length: 20 }, (_, index) => ({
    id: `selection-${index + 1}`,
    productId: ids[index % ids.length]!,
  }))

  await page.goto("/spin/compose")
  await page.waitForURL("**/spin/compose")
  await page.evaluate((state) => {
    localStorage.setItem("spinberry-locale", "en")
    const payload = JSON.stringify({
      selectedItems: state,
      excludedIds: [],
      code: "",
    })
    localStorage.setItem("spin-composer-state:v1", payload)
    sessionStorage.setItem("spin-composer-state:v1", payload)
  }, selectedItems)
  await page.reload()
  await page.waitForURL("**/spin/compose")

  await page.getByTestId("spin-activate-codes-button").click()
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible()
  await expect(page.getByTestId("spin-submit-button")).toBeEnabled()

  const controlsPanel = page.getByTestId("spin-controls-panel")
  const productsPanel = page.getByTestId("spin-products-panel")
  const caseSection = page.getByTestId("spin-case-section")
  const controlsSection = page.getByTestId("spin-controls-section")

  const before = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ])
  expect(before[0]).not.toBeNull()
  expect(before[1]).not.toBeNull()
  expect(before[2]).not.toBeNull()
  expect(before[3]).not.toBeNull()

  await page.getByTestId("spin-submit-button").click()
  await page.waitForTimeout(350)

  const during = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ])
  expect(during[0]).not.toBeNull()
  expect(during[1]).not.toBeNull()
  expect(during[2]).not.toBeNull()
  expect(during[3]).not.toBeNull()

  expect(Math.abs((during[0]?.width ?? 0) - (before[0]?.width ?? 0))).toBeLessThan(1)
  expect(Math.abs((during[1]?.width ?? 0) - (before[1]?.width ?? 0))).toBeLessThan(1)
  expect(Math.abs((during[2]?.width ?? 0) - (before[2]?.width ?? 0))).toBeLessThan(1)
  expect(Math.abs((during[3]?.width ?? 0) - (before[3]?.width ?? 0))).toBeLessThan(1)
})
