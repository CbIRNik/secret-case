import { randomUUID } from "node:crypto"
import { getHeader, setHeader } from "h3"

export default defineEventHandler((event) => {
  const inbound = getHeader(event, "x-request-id")
  const requestId = inbound?.trim() || randomUUID()

  event.context.requestId = requestId
  setHeader(event, "x-request-id", requestId)
})

