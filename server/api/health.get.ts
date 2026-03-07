import { checkDbHealth, checkRedisHealth } from "~~/server/lib/observability/health"
import { setResponseStatus } from "h3"

export default defineEventHandler(async (event) => {
  const [db, redis] = await Promise.all([checkDbHealth(event), checkRedisHealth()])
  const ok = db.status === "ok" && redis.status !== "fail"

  setResponseStatus(event, ok ? 200 : 503)

  return {
    status: ok ? "ok" : "degraded",
    checks: {
      db,
      redis,
    },
    timestamp: new Date().toISOString(),
  }
})
