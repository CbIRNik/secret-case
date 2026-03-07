export default defineEventHandler(() => {
  return {
    status: "ok",
    uptimeSec: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  }
})

