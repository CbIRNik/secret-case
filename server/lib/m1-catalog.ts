export interface CatalogProduct {
  id: string
  sellerId: string
  title: string
  priceMinor: number
  currency: "RUB"
  status: "ACTIVE" | "BLOCKED"
  version: number
  createdAt: string
  updatedAt: string
}

const defaultProducts: CatalogProduct[] = [
  {
    id: "prd_1",
    sellerId: "seed",
    title: "Наушники Blaze",
    priceMinor: 500,
    currency: "RUB",
    status: "ACTIVE",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_2",
    sellerId: "seed",
    title: "Смарт-часы Pulse",
    priceMinor: 700,
    currency: "RUB",
    status: "ACTIVE",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_3",
    sellerId: "seed",
    title: "Пауэрбанк Volt",
    priceMinor: 300,
    currency: "RUB",
    status: "ACTIVE",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_4",
    sellerId: "seed",
    title: "Клавиатура Aero",
    priceMinor: 900,
    currency: "RUB",
    status: "ACTIVE",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
]

declare global {
  // Keep memory catalog stable across dev-server module reloads.
  // eslint-disable-next-line no-var
  var __sbCatalogProducts: CatalogProduct[] | undefined
}

const products =
  globalThis.__sbCatalogProducts ?? defaultProducts.map((item) => ({ ...item }))
globalThis.__sbCatalogProducts = products

export function listCatalogProducts(): CatalogProduct[] {
  return products.filter((p) => p.status === "ACTIVE")
}

export function listCatalogProductsRaw(): CatalogProduct[] {
  return products.slice()
}

export function findCatalogProductsByIds(
  productIds: string[],
): CatalogProduct[] {
  const idSet = new Set(productIds)
  return listCatalogProducts().filter((p) => idSet.has(p.id))
}

export function findCatalogProductsByIdsRaw(
  productIds: string[],
): CatalogProduct[] {
  const idSet = new Set(productIds)
  return listCatalogProductsRaw().filter((p) => idSet.has(p.id))
}

export function findCatalogProductById(id: string): CatalogProduct | null {
  return products.find((item) => item.id === id) ?? null
}

export function listSellerCatalogProducts(sellerId: string): CatalogProduct[] {
  return products.filter((item) => item.sellerId === sellerId)
}

interface CreateCatalogProductInput {
  id: string
  sellerId: string
  title: string
  priceMinor: number
  currency: "RUB"
}

export function createCatalogProduct(
  input: CreateCatalogProductInput,
): CatalogProduct {
  const now = new Date().toISOString()
  const next: CatalogProduct = {
    id: input.id,
    sellerId: input.sellerId,
    title: input.title,
    priceMinor: input.priceMinor,
    currency: input.currency,
    status: "ACTIVE",
    version: 1,
    createdAt: now,
    updatedAt: now,
  }
  products.push(next)
  return next
}

interface UpdateCatalogProductInput {
  id: string
  title?: string
  priceMinor?: number
}

export function updateCatalogProduct(
  input: UpdateCatalogProductInput,
): CatalogProduct | null {
  const product = findCatalogProductById(input.id)
  if (!product) {
    return null
  }

  if (typeof input.title === "string") {
    product.title = input.title
  }

  if (typeof input.priceMinor === "number") {
    product.priceMinor = input.priceMinor
  }

  product.version += 1
  product.updatedAt = new Date().toISOString()
  return product
}

export function setCatalogProductBlocked(
  id: string,
  blocked: boolean,
): CatalogProduct | null {
  const product = findCatalogProductById(id)
  if (!product) {
    return null
  }

  product.status = blocked ? "BLOCKED" : "ACTIVE"
  product.version += 1
  product.updatedAt = new Date().toISOString()
  return product
}
