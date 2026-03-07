import { createError } from 'h3'
import { z } from 'zod'
import { requireModeratorRole } from '~~/server/lib/m1-auth'
import { rejectChangeRequest, findChangeRequestById } from '~~/server/lib/m1-change-requests'
import { notifyModerationDecision } from '~~/server/lib/notifications'
import { readValidatedBody, requireRouterParam } from '~~/server/lib/validation'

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

  const body = await readValidatedBody(event, z.object({
    reason: z.string().trim().min(1).max(500).optional(),
  }))
  const reason = body.reason
  const request = rejectChangeRequest(id, moderator.id, reason)
  await notifyModerationDecision(event, {
    sellerId: request.sellerId,
    changeRequestId: request.id,
    productId: request.productId,
    decision: 'REJECTED',
    reason,
  })
  return { request }
})
