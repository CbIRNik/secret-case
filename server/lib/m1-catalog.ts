export type ProductSource = "LOCAL" | "WB"

export interface CatalogProduct {
  id: string
  sellerId: string
  title: string
  priceMinor: number
  imageUrls: string[]
  currency: "RUB"
  status: "ACTIVE" | "BLOCKED"
  source: ProductSource
  sourceRef?: string
  category?: string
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
    imageUrls: [],
    currency: "RUB",
    status: "ACTIVE",
    source: "LOCAL",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_2",
    sellerId: "seed",
    title: "Смарт-часы Pulse",
    priceMinor: 700,
    imageUrls: [],
    currency: "RUB",
    status: "ACTIVE",
    source: "LOCAL",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_3",
    sellerId: "seed",
    title: "Пауэрбанк Volt",
    priceMinor: 300,
    imageUrls: [],
    currency: "RUB",
    status: "ACTIVE",
    source: "LOCAL",
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  },
  {
    id: "prd_4",
    sellerId: "seed",
    title: "Клавиатура Aero",
    priceMinor: 900,
    imageUrls: [],
    currency: "RUB",
    status: "ACTIVE",
    source: "LOCAL",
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

export function findCatalogProductBySourceRef(
  sellerId: string,
  source: ProductSource,
  sourceRef: string,
): CatalogProduct | null {
  return (
    products.find(
      (item) =>
        item.sellerId === sellerId &&
        item.source === source &&
        item.sourceRef === sourceRef,
    ) ?? null
  )
}

export function listSellerCatalogProducts(sellerId: string): CatalogProduct[] {
  return products.filter((item) => item.sellerId === sellerId)
}

export function listCatalogProductsBySource(source: ProductSource): CatalogProduct[] {
  return products.filter((item) => item.source === source)
}

interface CreateCatalogProductInput {
  id: string
  sellerId: string
  title: string
  priceMinor: number
  imageUrls?: string[]
  currency: "RUB"
  status?: CatalogProduct["status"]
  source?: ProductSource
  sourceRef?: string
  category?: string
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
    imageUrls: input.imageUrls ?? [],
    currency: input.currency,
    status: input.status ?? "ACTIVE",
    source: input.source ?? "LOCAL",
    sourceRef: input.sourceRef,
    category: input.category,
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
  imageUrls?: string[]
  status?: CatalogProduct["status"]
  category?: string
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

  if (Array.isArray(input.imageUrls)) {
    product.imageUrls = input.imageUrls.slice()
  }

  if (input.status === "ACTIVE" || input.status === "BLOCKED") {
    product.status = input.status
  }

  if (typeof input.category === "string") {
    product.category = input.category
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
