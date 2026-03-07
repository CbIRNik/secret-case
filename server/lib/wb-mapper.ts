import type { CatalogProduct } from "./m1-catalog"
import type { WbProduct } from "./wb-client"

export function buildWbCatalogProductId(sellerId: string, wbId: string): string {
  return `wb_${sellerId}_${wbId}`
}

interface MapWbToCatalogInput {
  wb: WbProduct
  sellerId: string
  id?: string
}

export function mapWbToCatalog(input: MapWbToCatalogInput): CatalogProduct {
  const now = new Date().toISOString()
  const { wb, sellerId, id } = input
  return {
    id: id ?? buildWbCatalogProductId(sellerId, wb.id),
    sellerId,
    title: wb.title,
    priceMinor: wb.priceMinor,
    imageUrls: wb.imageUrl ? [wb.imageUrl] : [],
    currency: "RUB",
    status: wb.available ? "ACTIVE" : "BLOCKED",
    source: "WB",
    sourceRef: wb.id,
    category: wb.category,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }
}
