import { createError } from 'h3'
import { requireModeratorRole } from '~~/server/lib/m1-auth'
import { approveChangeRequest, findChangeRequestById } from '~~/server/lib/m1-change-requests'
import { notifyModerationDecision } from '~~/server/lib/notifications'
import { requireRouterParam } from '~~/server/lib/validation'

export default defineEventHandler(async (event) => {
  const moderator = await requireModeratorRole(event)
  const id = requireRouterParam(event, 'id')

  const existing = findChangeRequestById(id)
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'ChangeRequest not found' })
  }

  if (existing.status !== 'PENDING') {
    throw createError({ statusCode: 422, statusMessage: 'ChangeRequest is not pending' })
  }

  try {
    const result = approveChangeRequest(id, moderator.id)
    await notifyModerationDecision(event, {
      sellerId: result.request.sellerId,
      changeRequestId: result.request.id,
      productId: result.request.productId,
      decision: 'APPROVED',
    })
    return { request: result.request, product: result.product }
  } catch (err: unknown) {
    const message = (err as Error).message
    if (message === 'Version conflict') {
      throw createError({ statusCode: 409, statusMessage: message })
    }
    throw createError({ statusCode: 500, statusMessage: message })
  }
})
