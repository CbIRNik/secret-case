import * as Sentry from "@sentry/vue"

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const dsn = config.public.sentryDsn as string

  if (!dsn) {
    return
  }

  Sentry.init({
    app: nuxtApp.vueApp,
    dsn,
    tracesSampleRate: 0,
  })
})

