export interface WbProduct {
  id: string
  title: string
  priceMinor: number
  imageUrl: string
  category: string
  available: boolean
}

const mockWbProducts: WbProduct[] = [
  {
    id: "1001",
    title: "WB Наушники Blaze Pro",
    priceMinor: 5490,
    imageUrl: "https://images.wb.mock/1001.jpg",
    category: "Электроника",
    available: true,
  },
  {
    id: "1002",
    title: "WB Смарт-часы Pulse Fit",
    priceMinor: 7990,
    imageUrl: "https://images.wb.mock/1002.jpg",
    category: "Носимая электроника",
    available: true,
  },
  {
    id: "1003",
    title: "WB Пауэрбанк Volt Air",
    priceMinor: 3290,
    imageUrl: "https://images.wb.mock/1003.jpg",
    category: "Аксессуары",
    available: false,
  },
  {
    id: "1004",
    title: "WB Игровая клавиатура Aero TKL",
    priceMinor: 8990,
    imageUrl: "https://images.wb.mock/1004.jpg",
    category: "Периферия",
    available: true,
  },
]

let lastRequestAt = 0
const WB_RATE_LIMIT_MS = 60

async function rateLimit(): Promise<void> {
  const now = Date.now()
  const waitMs = WB_RATE_LIMIT_MS - (now - lastRequestAt)
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs))
  }
  lastRequestAt = Date.now()
}

export async function searchWbProducts(query: string): Promise<WbProduct[]> {
  await rateLimit()
  const normalized = query.trim().toLowerCase()
  if (!normalized) {
    return []
  }

  return mockWbProducts.filter((item) =>
    item.title.toLowerCase().includes(normalized),
  )
}

export async function getWbProductById(
  wbProductId: string,
): Promise<WbProduct | null> {
  await rateLimit()
  return mockWbProducts.find((item) => item.id === wbProductId) ?? null
}

export async function fetchWbProducts(): Promise<WbProduct[]> {
  await rateLimit()
  return mockWbProducts.slice()
}
