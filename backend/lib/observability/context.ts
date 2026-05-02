import type { H3Event } from "h3"
import type { Logger } from "pino"
import { logger } from "~~/backend/lib/logger"

export function getRequestId(event: H3Event): string {
  return event.context.requestId ?? "unknown-request-id"
}

export function getRequestLogger(event: H3Event, bindings?: Record<string, unknown>): Logger {
  const requestLogger =
    event.context.logger ?? logger.child({ requestId: getRequestId(event) })

  return bindings ? requestLogger.child(bindings) : requestLogger
}

