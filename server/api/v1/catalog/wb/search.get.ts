import { createError, getQuery } from "h3"
import { requireSellerRole } from "~~/server/lib/m1-auth"
import { catalogProviderDispatcher } from "~~/server/lib/catalog-provider"

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event)
  const query = getQuery(event)
  const q = typeof query.q === "string" ? query.q.trim() : ""

  if (q.length < 2) {
    throw createError({
      statusCode: 422,
      statusMessage: "q must contain at least 2 characters",
    })
  }

  const provider = catalogProviderDispatcher.getProvider("WB")
  const items = await provider.search(q, seller.id)

  return { items }
})
