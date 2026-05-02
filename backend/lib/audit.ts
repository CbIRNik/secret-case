import { getRequestIP } from "h3"
import type { H3Event } from "h3"
import { getPersistenceRepository } from "~~/backend/lib/persistence"
import { getRequestId } from "~~/backend/lib/observability/context"

export async function writeAuditLog(
  event: H3Event,
  payload: {
    action: string
    entityType?: string
    entityId?: string
    diff?: Record<string, unknown> | null
    userId?: string | null
  },
) {
  const repository = getPersistenceRepository(event)
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? null
  const userId = payload.userId ?? event.context.userId ?? null

  await repository.createAuditLog({
    userId,
    action: payload.action,
    entityType: payload.entityType ?? null,
    entityId: payload.entityId ?? null,
    diff: payload.diff ?? null,
    ip,
    requestId: getRequestId(event),
  })
}

