import * as Sentry from "@sentry/vue"

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const dsn = config.public.sentryDsn as string
  if (!dsn) {
    return
  }

  nuxtApp.vueApp.config.errorHandler = (error, instance, info) => {
    Sentry.captureException(error, {
      tags: { source: "vue.errorHandler" },
      extra: {
        info,
        component: instance?.$options?.name ?? "anonymous",
      },
    })
  }

  window.addEventListener("error", (event) => {
    Sentry.captureException(event.error ?? new Error(event.message), {
      tags: { source: "window.error" },
    })
  })

  window.addEventListener("unhandledrejection", (event) => {
    const reason =
      event.reason instanceof Error
        ? event.reason
        : new Error(typeof event.reason === "string" ? event.reason : "Unhandled rejection")
    Sentry.captureException(reason, {
      tags: { source: "window.unhandledrejection" },
    })
  })
})

