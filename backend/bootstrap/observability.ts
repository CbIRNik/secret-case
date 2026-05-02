import * as Sentry from "@sentry/node"
import { getRequestLogger } from "~~/backend/lib/observability/context"
import { incrementErrorsTotal } from "~~/backend/lib/observability/metrics"

let sentryInitialized = false

function ensureSentryInitialized(dsn: string) {
  if (sentryInitialized) {
    return
  }

  process.env.SENTRY_DSN = dsn
  process.env.SENTRY_TRACES_SAMPLE_RATE = "0"
  Sentry.init()
  sentryInitialized = true
}

export default defineNitroPlugin((nitroApp) => {
  const runtimeConfig = useRuntimeConfig()
  const sentryDsn = runtimeConfig.sentryDsn as string
  if (sentryDsn) {
    ensureSentryInitialized(sentryDsn)
  }

  nitroApp.hooks.hook("error", (error, { event }) => {
    incrementErrorsTotal()

    if (!event) {
      return
    }

    const reqLogger = getRequestLogger(event)
    reqLogger.error(
      {
        action: "request_error",
        userId: event.context.userId ?? null,
        errorName: error.name,
        errorMessage: error.message,
      },
      "request_error",
    )

    if (sentryInitialized) {
      Sentry.captureException(error, {
        tags: { requestId: event.context.requestId ?? "unknown" },
        user: event.context.userId ? { id: event.context.userId } : undefined,
        extra: {
          path: event.path,
          method: event.node.req.method,
        },
      })
    }
  })
})
