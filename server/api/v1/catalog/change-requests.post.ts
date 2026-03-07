import { createError } from 'h3'
import { z } from 'zod'
import { requireSellerRole } from '~~/server/lib/m1-auth'
import { createChangeRequest } from '~~/server/lib/m1-change-requests'
import { findCatalogProductById } from '~~/server/lib/m1-catalog'
import { idSchema, readValidatedBody } from '~~/server/lib/validation'

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event)
  const body = await readValidatedBody(event, z.object({
    productId: idSchema,
    title: z.string().trim().min(2).max(255).optional(),
    priceMinor: z.number().int().positive().optional(),
  }))
  const productId = body.productId

  const product = findCatalogProductById(productId)
  if (!product) {
    throw createError({ statusCode: 404, statusMessage: 'Product not found' })
  }

  if (product.sellerId !== seller.id && !seller.roles.includes('ADMIN')) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }

  const patch: Record<string, unknown> = {}
  if (body.title !== undefined) patch.title = body.title
  if (body.priceMinor !== undefined) patch.priceMinor = body.priceMinor

  if (Object.keys(patch).length === 0) {
    throw createError({ statusCode: 422, statusMessage: 'At least one field must be provided' })
  }

  try {
    const created = createChangeRequest(seller.id, productId, patch)
    return { item: created }
  } catch (err: unknown) {
    const message = (err as Error).message
    if (
      message === 'At least one field must be provided'
      || message === 'title must contain at least 2 characters'
      || message === 'priceMinor must be greater than 0'
    ) {
      throw createError({ statusCode: 422, statusMessage: message })
    }
    throw createError({ statusCode: 500, statusMessage: message })
  }
})
