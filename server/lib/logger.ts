import pino from "pino"
import type { Logger } from "pino"

const level = process.env.LOG_LEVEL ?? (import.meta.dev ? "debug" : "info")

export const logger = pino({
  level,
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      return { level: label }
    },
  },
})

export function createLogger(bindings?: Record<string, unknown>): Logger {
  return bindings ? logger.child(bindings) : logger
}
