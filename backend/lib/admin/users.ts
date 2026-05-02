import { createError, type H3Event } from "h3";
import { appendAuditLog } from "~~/backend/lib/admin/store";
import { getLatestRiskByUsers } from "~~/backend/lib/anti-fraud/signals-store";
import { findUserById } from "~~/backend/lib/m1-store";
import type { User } from "~~/backend/lib/m1-types";
import { getPersistenceRepository, isPrismaPersistence } from "~~/backend/lib/persistence";
import { getPrismaClient } from "~~/backend/lib/persistence/prisma-client";
import type {
  AdminUserBlockResponse,
  AdminUserDto,
  AdminUserPatchResponse,
} from "~~/core/contracts/api";

type AdminUserPatchInput = {
  userId: string;
  status?: "ACTIVE" | "BLOCKED";
  roles?: Array<"BUYER" | "SELLER" | "MODERATOR" | "ADMIN">;
};

function usePrismaPersistence(event: H3Event) {
  return isPrismaPersistence(event);
}

function ensureAdminRoleRetained(actor: User, input: AdminUserPatchInput) {
  if (input.roles?.length && actor.id === input.userId && !input.roles.includes("ADMIN")) {
    throw createError({
      statusCode: 422,
      statusMessage: "Admin role cannot be removed from current user",
    });
  }
}

function toAdminUserPatchResponse(user: {
  id?: string;
  status?: "ACTIVE" | "BLOCKED";
  roles?: string[];
}): AdminUserPatchResponse {
  return {
    id: user.id,
    status: user.status,
    roles: (user.roles ?? []) as AdminUserPatchResponse["roles"],
  };
}

export async function listAdminUsers(event: H3Event): Promise<AdminUserDto[]> {
  const repository = getPersistenceRepository(event);
  const users = await repository.listUsers();
  const riskMap = await getLatestRiskByUsers(
    users.map((user) => user.id),
    usePrismaPersistence(event),
  );

  return users.map((user) => {
    const risk = riskMap.get(user.id);
    return {
      ...user,
      riskScore: risk?.riskScore ?? 0,
      riskReason: risk?.reason ?? null,
      riskUpdatedAt: risk?.createdAt ?? null,
    };
  });
}

async function patchMemoryAdminUser(
  event: H3Event,
  actor: User,
  input: AdminUserPatchInput,
): Promise<AdminUserPatchResponse> {
  const user = findUserById(input.userId) as (User & { status?: "ACTIVE" | "BLOCKED" }) | null;
  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  ensureAdminRoleRetained(actor, input);

  if (input.roles) {
    user.roles = input.roles;
  }

  if (input.status) {
    user.status = input.status;
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: "USER_UPDATED",
    entity: "USER",
    entityId: input.userId,
    details: {
      status: input.status,
      roles: input.roles ?? [],
    },
  });

  return toAdminUserPatchResponse(user);
}

async function patchPrismaAdminUser(
  event: H3Event,
  actor: User,
  input: AdminUserPatchInput,
): Promise<AdminUserPatchResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.user.findUnique({
    where: { id: input.userId },
    include: {
      roles: {
        select: {
          role: true,
        },
      },
    },
  });

  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  ensureAdminRoleRetained(actor, input);

  await prisma.$transaction(async (tx) => {
    if (input.status) {
      await tx.user.update({
        where: { id: input.userId },
        data: { status: input.status },
      });
    }

    if (input.roles) {
      await tx.userRole.deleteMany({ where: { userId: input.userId } });
      if (input.roles.length > 0) {
        await tx.userRole.createMany({
          data: input.roles.map((role) => ({
            userId: input.userId,
            role,
          })),
        });
      }
    }
  });

  const updated = await prisma.user.findUnique({
    where: { id: input.userId },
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
    action: "USER_UPDATED",
    entity: "USER",
    entityId: input.userId,
    details: {
      previousStatus: existing.status,
      nextStatus: input.status ?? existing.status,
      previousRoles: existing.roles.map((entry) => entry.role),
      nextRoles: updated?.roles.map((entry) => entry.role) ?? existing.roles.map((entry) => entry.role),
    },
  });

  return toAdminUserPatchResponse({
    id: updated?.id,
    status: updated?.status,
    roles: updated?.roles.map((entry) => entry.role),
  });
}

export async function patchAdminUser(
  event: H3Event,
  actor: User,
  input: AdminUserPatchInput,
): Promise<AdminUserPatchResponse> {
  return usePrismaPersistence(event)
    ? patchPrismaAdminUser(event, actor, input)
    : patchMemoryAdminUser(event, actor, input);
}

export async function blockAdminUser(
  event: H3Event,
  actor: User,
  userId: string,
): Promise<AdminUserBlockResponse> {
  const repository = getPersistenceRepository(event);
  const user = await repository.blockUser(userId);

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: "USER_BLOCKED",
    entity: "USER",
    entityId: userId,
    details: {
      status: user.status,
      blockedAt: user.blockedAt ?? null,
    },
  });

  return { user };
}
