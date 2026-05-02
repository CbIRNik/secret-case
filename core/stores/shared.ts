import { coreApi } from "~~/core/api"

export const makeIdempotencyKey = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100_000)}`

export const getCoreApi = () => coreApi
