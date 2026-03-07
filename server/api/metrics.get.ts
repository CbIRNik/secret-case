import { setHeader } from "h3"
import { metricsRegistry } from "~~/server/lib/observability/metrics"

export default defineEventHandler(async (event) => {
  setHeader(event, "content-type", metricsRegistry.contentType)
  return metricsRegistry.metrics()
})

