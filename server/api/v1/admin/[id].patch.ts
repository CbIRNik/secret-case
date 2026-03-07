import { requireAnyRole } from '~~/server/lib/m1-auth'
import { createError } from 'h3'
import { z } from 'zod'
import { readValidatedBody, requireRouterParam } from '~~/server/lib/validation'

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN'])
  const id = requireRouterParam(event, 'id')
  const body = await readValidatedBody(event, z.object({
    roles: z.array(z.enum(['BUYER', 'SELLER', 'MODERATOR', 'ADMIN'])).max(4).optional(),
  }))
  const roles = body.roles

  const config = useRuntimeConfig(event)
  const driver = config.mvp.persistenceDriver as string

  if (driver === 'prisma') {
    const { getPrismaClient } = await import('~~/server/lib/persistence/prisma-client')
    const prisma = getPrismaClient()

    await prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } })
      if (Array.isArray(roles) && roles.length) {
        for (const role of roles) {
          await tx.userRole.create({ data: { userId: id, role } })
        }
      }
    })

    const user = await prisma.user.findFirst({ where: { id, deletedAt: null }, include: { roles: true } })
    if (!user) throw createError({ statusCode: 404, statusMessage: 'User not found' })

    return {
      id: user.id,
      email: user.email ?? '',
      name: user.name ?? 'User',
      roles: user.roles.map((r) => r.role),
      createdAt: user.createdAt.toISOString(),
    }
  }

  // memory
  const { findUserById } = await import('~~/server/lib/m1-store')
  const user = findUserById(id)
  if (!user) throw createError({ statusCode: 404, statusMessage: 'User not found' })

  if (Array.isArray(roles)) {
    user.roles = roles
  }

  return user
})
