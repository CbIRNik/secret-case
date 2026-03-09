import { getQuery, sendRedirect, setCookie } from "h3"
import { getPersistenceRepository } from "~~/server/lib/persistence"
import { normalizeBerries } from "~~/server/lib/berries"

const allowedRoles = ["BUYER", "SELLER", "MODERATOR", "ADMIN"] as const
type AllowedRole = (typeof allowedRoles)[number]

function normalizeRole(input: unknown): AllowedRole {
  if (typeof input !== "string") {
    return "BUYER"
  }
  const role = input.toUpperCase()
  return (allowedRoles as readonly string[]).includes(role)
    ? (role as AllowedRole)
    : "BUYER"
}

function normalizeProvider(input: unknown): string {
  if (typeof input !== "string" || input.length === 0) {
    return "google"
  }
  const normalized = input.toLowerCase().replace(/[^a-z0-9-]/g, "")
  return normalized || "google"
}

function normalizeStartBonus(value: unknown): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return 0
  }
  return Math.max(0, normalizeBerries(parsed))
}

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event)
  const config = useRuntimeConfig(event)
  const query = getQuery(event)

  const provider = normalizeProvider(query.provider)
  const role = normalizeRole(query.role)
  const returnTo =
    typeof query.returnTo === "string" && query.returnTo.startsWith("/")
      ? query.returnTo
      : "/"
  const fresh = typeof query.fresh === "string" ? query.fresh !== "0" : true
  const email = fresh
    ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local`
    : `${provider}-buyer@example.local`
  const name = role === "SELLER" ? "Seller" : "Buyer"
  const startBonus = normalizeStartBonus(config.mvp.walletStartBonusBerries)

  let user = fresh ? null : await repository.findUserByEmail(email)
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles: [role],
      startBonus,
    })
  }

  const session = await repository.createSession(user.id)
  setCookie(event, "sb_session", session.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })

  return sendRedirect(event, returnTo, 302)
})
