import { Elysia } from "elysia";
import { metricsRegistry } from "~~/backend/lib/observability/metrics";
import { checkDbHealth, checkRedisHealth } from "~~/backend/lib/observability/health";

export function observabilityRoutes() {
  return new Elysia({ name: "observability-routes" })
    .get("/health", async ({ set }) => {
      const [db, redis] = await Promise.all([checkDbHealth(), checkRedisHealth()]);
      const ok = db.status === "ok" && redis.status !== "fail";

      set.status = ok ? 200 : 503;

      return {
        status: ok ? "ok" : "degraded",
        checks: {
          db,
          redis,
        },
        timestamp: new Date().toISOString(),
      };
    })
    .get("/health/live", () => ({
      status: "ok",
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    }))
    .get("/metrics", ({ set }) => {
      set.headers["content-type"] = metricsRegistry.contentType;
      return metricsRegistry.metrics();
    });
}
