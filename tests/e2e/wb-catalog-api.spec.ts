import { expect, test, type APIRequestContext } from "@playwright/test"

async function mockLogin(request: APIRequestContext, role: "SELLER") {
  let response = await request.get(
    `/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`,
    {
      maxRedirects: 0,
    },
  )
  if (response.status() === 429) {
    await new Promise((resolve) => setTimeout(resolve, 1100))
    response = await request.get(
      `/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`,
      {
        maxRedirects: 0,
      },
    )
  }
  expect(response.status()).toBe(302)
}

async function getCsrfToken(request: APIRequestContext) {
  await request.get("/")
  const state = await request.storageState()
  const cookieValue = state.cookies.find((cookie) => cookie.name === "sb_csrf")?.value
  expect(cookieValue).toBeTruthy()
  return cookieValue as string
}

test.describe("WB catalog API", () => {
  test("seller can search and import WB product, then sync", async ({ request }) => {
    await mockLogin(request, "SELLER")
    const csrfToken = await getCsrfToken(request)

    const searchResponse = await request.get("/api/v1/catalog/wb/search?q=наушники")
    expect(searchResponse.status()).toBe(200)
    const searchBody = await searchResponse.json()
    expect(searchBody.items.length).toBeGreaterThan(0)
    expect(searchBody.items[0].source).toBe("WB")
    expect(searchBody.items[0].sourceRef).toBeTruthy()

    const addResponse = await request.post("/api/v1/catalog/wb/add", {
      headers: {
        "x-csrf-token": csrfToken,
      },
      data: {
        wbProductId: "1001",
      },
    })
    expect(addResponse.status()).toBe(200)
    const added = await addResponse.json()
    expect(added.item.source).toBe("WB")
    expect(added.item.sourceRef).toBe("1001")

    const syncResponse = await request.post("/api/v1/catalog/wb/sync", {
      headers: {
        "x-csrf-token": csrfToken,
      },
    })
    expect(syncResponse.status()).toBe(200)
    const syncBody = await syncResponse.json()
    expect(syncBody.summary.updated + syncBody.summary.skipped).toBeGreaterThan(0)

    const sellerProductsResponse = await request.get("/api/v1/catalog/seller/products")
    expect(sellerProductsResponse.status()).toBe(200)
    const sellerProductsBody = await sellerProductsResponse.json()
    const imported = (sellerProductsBody.items as Array<{ source?: string; sourceRef?: string }>).find(
      (item) => item.source === "WB" && item.sourceRef === "1001",
    )
    expect(imported).toBeTruthy()
  })
})
