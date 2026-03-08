import { deleteCookie, getCookie, sendRedirect } from "h3"
import { getBetterAuth } from "~~/server/lib/better-auth"
import { clearSessionUserCache } from "~~/server/lib/m1-auth"

export default defineEventHandler(async (event) => {
  const auth = await getBetterAuth()
  if (auth) {
    const { toNodeHandler } = await import("better-auth/node")
    const handler = toNodeHandler(auth.handler)
    await handler(event.node.req, event.node.res)
    return
  }

  const token = getCookie(event, "sb_session")
  await clearSessionUserCache(event, token)
  deleteCookie(event, "sb_session", { path: "/" })

  return sendRedirect(event, "/", 302)
})
