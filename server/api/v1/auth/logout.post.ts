import { deleteCookie, getCookie } from "h3"
import { clearSessionUserCache } from "~~/server/lib/m1-auth"

export default defineEventHandler(async (event) => {
  const token = getCookie(event, "sb_session")
  await clearSessionUserCache(event, token)
  deleteCookie(event, "sb_session", { path: "/" })

  return { ok: true }
})
