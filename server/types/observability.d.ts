import type { Logger } from "pino"

declare module "h3" {
  interface H3EventContext {
    requestId?: string
    userId?: string
    logger?: Logger
  }
}

export {}

