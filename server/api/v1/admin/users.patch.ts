import { createError } from 'h3';
import { z } from 'zod';
import { getPrismaClient } from '~~/server/lib/persistence/prisma-client';
import { appendAuditLog } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { findUserById } from '~~/server/lib/m1-store';
import { idSchema, readValidatedBody } from '~~/server/lib/validation';

const ALLOWED_ROLES = ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN'] as const;

export default defineEventHandler(async (event) => {
  const actor = await requireAdminRole(event);
  const body = await readValidatedBody(
    event,
    z.object({
      userId: idSchema,
      status: z.enum(['ACTIVE', 'BLOCKED']).optional(),
      roles: z.array(z.enum(ALLOWED_ROLES)).max(ALLOWED_ROLES.length).optional(),
    }),
  );
  const userId = body.userId;

  const usePrisma = useRuntimeConfig(event).mvp.persistenceDriver === 'prisma';

  if (!usePrisma) {
    const user = findUserById(userId) as (ReturnType<typeof findUserById> & { status?: 'ACTIVE' | 'BLOCKED' }) | null;
    if (!user) {
      throw createError({ statusCode: 404, statusMessage: 'User not found' });
    }

    if (body.roles) {
      user.roles = body.roles;
    }

    if (body.status) {
      user.status = body.status;
    }

    await appendAuditLog(event, {
      actorUserId: actor.id,
      action: 'USER_UPDATED',
      entity: 'USER',
      entityId: userId,
      details: { status: body.status, roles: body.roles ?? [] },
    });

    return {
      id: user.id,
      roles: user.roles,
      status: user.status ?? 'ACTIVE',
    };
  }

  const prisma = getPrismaClient();
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        select: {
          role: true,
        },
      },
    },
  });

  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'User not found' });
  }

  if (body.roles?.length && actor.id === userId && !body.roles.includes('ADMIN')) {
    throw createError({ statusCode: 422, statusMessage: 'Admin role cannot be removed from current user' });
  }

  await prisma.$transaction(async (tx) => {
    if (body.status) {
      await tx.user.update({ where: { id: userId }, data: { status: body.status } });
    }

    if (body.roles) {
      await tx.userRole.deleteMany({ where: { userId } });
      if (body.roles.length > 0) {
        await tx.userRole.createMany({
          data: body.roles.map((role) => ({
            userId,
            role,
          })),
        });
      }
    }
  });

  const updated = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        select: {
          role: true,
        },
      },
    },
  });

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: 'USER_UPDATED',
    entity: 'USER',
    entityId: userId,
    details: {
      previousStatus: existing.status,
      nextStatus: body.status ?? existing.status,
      previousRoles: existing.roles.map((entry) => entry.role),
      nextRoles: updated?.roles.map((entry) => entry.role) ?? existing.roles.map((entry) => entry.role),
    },
  });

  return {
    id: updated?.id,
    status: updated?.status,
    roles: updated?.roles.map((entry) => entry.role) ?? [],
  };
});
