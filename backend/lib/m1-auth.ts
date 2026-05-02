import { createError, getCookie } from "h3"
import type { H3Event } from "h3"
import { getPersistenceRepository } from "./persistence"
import type { User } from "./m1-types"
import { getBetterAuth } from "./better-auth"
import { normalizeBerries } from "./berries"
import {
  deleteCacheValue,
  getCacheValue,
  setCacheValue,
} from "~~/backend/lib/cache"

async function ensureBetterAuthUserProfile(userId: string, event: H3Event) {
  const [{ getPrismaClient }, prismaClientPkg] = await Promise.all([
    import("./persistence/prisma-client"),
    import("@prisma/client"),
  ])
  const { Role } = prismaClientPkg.default
  const prisma = getPrismaClient()
  const config = useRuntimeConfig(event)

  await prisma.userRole.upsert({
    where: {
      userId_role: {
        userId,
        role: Role.BUYER,
      },
    },
    update: {},
    create: {
      userId,
      role: Role.BUYER,
    },
  })

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    select: { id: true },
  })

  if (wallet) {
    return
  }

  const startBonus = normalizeBerries(Number(config.mvp.walletStartBonusBerries))
  await prisma.wallet.create({
    data: {
      userId,
      balanceBerries: startBonus,
      holdBerries: 0,
      entries:
        startBonus > 0
          ? {
              create: {
                type: "CREDIT",
                reason: "REGISTRATION_BONUS",
                amountBerries: startBonus,
                balanceAfter: startBonus,
                holdAfter: 0,
                externalRef: "better-auth-registration",
              },
            }
          : undefined,
    },
  })
}

export async function getCurrentUser(event: H3Event): Promise<User | null> {
  const repository = getPersistenceRepository(event)
  const betterAuth = await getBetterAuth()
  if (betterAuth) {
    try {
      const { fromNodeHeaders } = await import("better-auth/node")
      const session = await betterAuth.api.getSession({
        headers: fromNodeHeaders(event.node.req.headers),
      })

      const betterAuthUserId = session?.user?.id
      if (betterAuthUserId) {
        await ensureBetterAuthUserProfile(betterAuthUserId, event)
        return repository.findUserById(betterAuthUserId)
      }
    } catch {
      // Fall back to cookie-based session flow when Better Auth fails.
    }
  }

  const token = getCookie(event, "sb_session")
  if (!token) {
    return null
  }

  const sessionCacheKey = getSessionUserCacheKey(token)
  const cachedUser = await getCacheValue<User | null>(event, sessionCacheKey)
  if (typeof cachedUser !== "undefined") {
    return cachedUser
  }

  const session = await repository.findSession(token)
  if (!session) {
    await setCacheValue(event, sessionCacheKey, null, 30)
    return null
  }

  const user = await repository.findUserById(session.userId)
  await setCacheValue(event, sessionCacheKey, user, 300)
  return user
}

export function getSessionUserCacheKey(token: string): string {
  return `session:user:${token}`
}

export async function clearSessionUserCache(event: H3Event, token: string | null | undefined): Promise<void> {
  if (!token) {
    return
  }
  await deleteCacheValue(event, getSessionUserCacheKey(token))
}

export async function requireUser(event: H3Event): Promise<User> {
  const user = await getCurrentUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" })
  }

  if (user.status === "BLOCKED" || user.blockedAt) {
    throw createError({ statusCode: 403, statusMessage: "Account is blocked" })
  }

  event.context.userId = user.id
  return user
}

export async function requireAnyRole(
  event: H3Event,
  allowed: User["roles"],
): Promise<User> {
  const user = await requireUser(event)
  const hasRole = user.roles.some((role) => allowed.includes(role))

  if (!hasRole) {
    throw createError({ statusCode: 403, statusMessage: "Forbidden" })
  }

  return user
}

export async function requireBuyerRole(event: H3Event): Promise<User> {
  return requireAnyRole(event, ["BUYER", "ADMIN"])
}

export async function requireSellerRole(event: H3Event): Promise<User> {
  return requireAnyRole(event, ["SELLER", "ADMIN"])
}

export async function requireModeratorRole(event: H3Event): Promise<User> {
  return requireAnyRole(event, ["MODERATOR", "ADMIN"])
}

export async function requireAdminRole(event: H3Event): Promise<User> {
  return requireAnyRole(event, ["ADMIN"])
}
