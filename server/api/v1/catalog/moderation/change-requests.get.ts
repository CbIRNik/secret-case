import { requireModeratorRole } from '~~/server/lib/m1-auth'
import { listPendingChangeRequests } from '~~/server/lib/m1-change-requests'
import { findCatalogProductById } from '~~/server/lib/m1-catalog'

export default defineEventHandler(async (event) => {
  await requireModeratorRole(event)
  const items = listPendingChangeRequests().map((request) => {
    const product = findCatalogProductById(request.productId)
    return {
      ...request,
      product,
      diff: {
        title:
          typeof request.patch.title === 'string' && product
            ? { from: product.title, to: request.patch.title }
            : null,
        priceMinor:
          typeof request.patch.priceMinor === 'number' && product
            ? { from: product.priceMinor, to: request.patch.priceMinor }
            : null,
      },
    }
  })
  return { items }
})
