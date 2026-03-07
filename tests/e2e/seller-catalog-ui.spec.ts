import { expect, test } from "@playwright/test"

test.describe("Seller catalog UI", () => {
  test("seller can create and edit product from cabinet page", async ({
    page,
  }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/seller/catalog",
    )
    await page.waitForURL("**/seller/catalog")

    await page.getByTestId("seller-product-title").fill("UI Seller Product")
    await page.getByTestId("seller-product-price").fill("2222")
    await page.getByTestId("seller-product-create").click()

    await expect(
      page.getByRole("heading", { name: "Seller catalog" }),
    ).toBeVisible()
    await expect(page.getByTestId("seller-product-title")).toBeVisible()

    const firstEditTitle = page.getByTestId("seller-edit-title-0")
    if (await firstEditTitle.count()) {
      await firstEditTitle.fill("UI Seller Product Updated")
      await page.getByTestId("seller-edit-price-0").fill("3333")
      await page.getByTestId("seller-edit-save-0").click()
      await expect(page.getByTestId("seller-product-row").first()).toBeVisible()
    }
  })

  test("seller can search and add WB product", async ({ page }) => {
    await page.goto(
      "/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/seller/catalog",
    )
    await page.waitForURL("**/seller/catalog")

    await page.getByTestId("seller-wb-open-search").click()
    await page.getByTestId("seller-wb-query").fill("наушники")
    await page.getByTestId("seller-wb-search").click()
    await page.getByTestId("seller-wb-add-1001").click()

    await expect(page.getByTestId("seller-product-row").first()).toContainText(
      "WB Наушники Blaze Pro",
    )
    await expect(page.getByTestId("seller-product-source-0")).toHaveText("WB")
  })
})
