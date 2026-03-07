import { createError, getCookie } from "h3"
import type { H3Event } from "h3"
import { getPersistenceRepository } from "./persistence"
import type { User } from "./m1-types"
import { getBetterAuth } from "./better-auth"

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

  const startBonus = Number(config.mvp.walletStartBonusBerries)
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

  const session = await repository.findSession(token)
  if (!session) {
    return null
  }

  return repository.findUserById(session.userId)
}

export async function requireUser(event: H3Event): Promise<User> {
  const user = await getCurrentUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" })
  }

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
