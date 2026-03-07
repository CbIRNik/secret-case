import { createError, readBody } from "h3"
import { requireSellerRole } from "~~/server/lib/m1-auth"
import {
  createCatalogProduct,
  findCatalogProductBySourceRef,
} from "~~/server/lib/m1-catalog"
import { getWbProductById } from "~~/server/lib/wb-client"
import { mapWbToCatalog } from "~~/server/lib/wb-mapper"

interface Body {
  wbProductId?: string
}

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event)
  const body = await readBody<Body>(event)
  const wbProductId = body.wbProductId?.trim()

  if (!wbProductId) {
    throw createError({
      statusCode: 422,
      statusMessage: "wbProductId is required",
    })
  }

  const existing = findCatalogProductBySourceRef(seller.id, "WB", wbProductId)
  if (existing) {
    return { item: existing }
  }

  const wbItem = await getWbProductById(wbProductId)
  if (!wbItem) {
    throw createError({
      statusCode: 404,
      statusMessage: "WB product not found",
    })
  }

  const mapped = mapWbToCatalog({
    wb: wbItem,
    sellerId: seller.id,
  })
  const created = createCatalogProduct({
    id: mapped.id,
    sellerId: mapped.sellerId,
    title: mapped.title,
    priceMinor: mapped.priceMinor,
    imageUrls: mapped.imageUrls,
    currency: mapped.currency,
    status: mapped.status,
    source: mapped.source,
    sourceRef: mapped.sourceRef,
    category: mapped.category,
  })

  return { item: created }
})
