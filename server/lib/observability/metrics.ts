import { Counter, Histogram, Registry } from "prom-client"

const register = new Registry()

const spinsTotal = new Counter({
  name: "spins_total",
  help: "Total number of successful spin executions",
  registers: [register],
})

const topupsTotal = new Counter({
  name: "topups_total",
  help: "Total number of created topups",
  registers: [register],
})

const errorsTotal = new Counter({
  name: "errors_total",
  help: "Total number of API errors",
  registers: [register],
})

const responseTime = new Histogram({
  name: "response_time",
  help: "HTTP response time in seconds",
  labelNames: ["method", "route", "status"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [register],
})

export const metricsRegistry = register

export function incrementSpinsTotal() {
  spinsTotal.inc()
}

export function incrementTopupsTotal() {
  topupsTotal.inc()
}

export function incrementErrorsTotal() {
  errorsTotal.inc()
}

export function observeResponseTime(params: {
  method: string
  route: string
  status: number
  durationMs: number
}) {
  responseTime.observe(
    {
      method: params.method,
      route: params.route,
      status: String(params.status),
    },
    params.durationMs / 1000,
  )
}

