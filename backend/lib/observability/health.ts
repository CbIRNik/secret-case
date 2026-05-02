import { Socket } from "node:net"
import type { H3Event } from "h3"
import { resolvePersistenceDriver } from "~~/backend/lib/persistence"

function pingRedis(redisUrl: string): Promise<"ok" | "fail"> {
  return new Promise((resolve) => {
    const url = new URL(redisUrl)
    const host = url.hostname
    const port = Number(url.port || 6379)

    const socket = new Socket()
    const timeout = setTimeout(() => {
      socket.destroy()
      resolve("fail")
    }, 1000)

    socket.connect(port, host, () => {
      socket.write("*1\r\n$4\r\nPING\r\n")
    })

    socket.on("data", (chunk) => {
      clearTimeout(timeout)
      const value = chunk.toString("utf8")
      socket.destroy()
      resolve(value.includes("PONG") ? "ok" : "fail")
    })

    socket.on("error", () => {
      clearTimeout(timeout)
      socket.destroy()
      resolve("fail")
    })
  })
}

export async function checkRedisHealth() {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    return { status: "skipped" as const, reason: "REDIS_URL is not configured" }
  }

  const status = await pingRedis(redisUrl)
  return status === "ok"
    ? { status: "ok" as const }
    : { status: "fail" as const, reason: "Redis ping failed" }
}

export async function checkDbHealth(event?: H3Event) {
  if (resolvePersistenceDriver(event) !== "prisma") {
    return { status: "ok" as const, driver: "memory" }
  }

  try {
    const { getPrismaClient } = await import("~~/backend/lib/persistence/prisma-client")
    await getPrismaClient().$queryRaw`SELECT 1`
    return { status: "ok" as const, driver: "prisma" }
  } catch {
    return { status: "fail" as const, driver: "prisma" }
  }
}
