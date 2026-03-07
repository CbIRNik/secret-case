import * as Sentry from "@sentry/node"
import { getRequestLogger } from "~~/server/lib/observability/context"
import { incrementErrorsTotal } from "~~/server/lib/observability/metrics"

let sentryInitialized = false

function ensureSentryInitialized(dsn: string) {
  if (sentryInitialized) {
    return
  }

  Sentry.init({
    dsn,
    tracesSampleRate: 0,
  } as any)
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
