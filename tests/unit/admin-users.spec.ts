import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPersistenceRepositoryMock } from "./helpers/persistence-repository";

const mocks = vi.hoisted(() => ({
  getPersistenceRepository: vi.fn(),
  isPrismaPersistence: vi.fn(),
  getLatestRiskByUsers: vi.fn(),
  appendAuditLog: vi.fn(),
  findUserById: vi.fn(),
  getPrismaClient: vi.fn(),
}));

vi.mock("~~/backend/lib/persistence", () => ({
  getPersistenceRepository: mocks.getPersistenceRepository,
  isPrismaPersistence: mocks.isPrismaPersistence,
}));

vi.mock("~~/backend/lib/anti-fraud/signals-store", () => ({
  getLatestRiskByUsers: mocks.getLatestRiskByUsers,
}));

vi.mock("~~/backend/lib/admin/store", () => ({
  appendAuditLog: mocks.appendAuditLog,
}));

vi.mock("~~/backend/lib/m1-store", () => ({
  findUserById: mocks.findUserById,
}));

vi.mock("~~/backend/lib/persistence/prisma-client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));

const adminActor = {
  id: "admin-1",
  email: "admin@example.com",
  name: "Admin",
  roles: ["ADMIN"],
  status: "ACTIVE",
  blockedAt: null,
  createdAt: "2026-03-27T00:00:00.000Z",
} as const;

const regularUser = {
  id: "user-1",
  email: "user@example.com",
  name: "User",
  roles: ["BUYER"],
  status: "ACTIVE",
  blockedAt: null,
  createdAt: "2026-03-27T00:00:00.000Z",
} as const;

describe("admin users service", () => {
  beforeEach(() => {
    delete process.env.MVP_PERSISTENCE_DRIVER;
    mocks.getPersistenceRepository.mockReset();
    mocks.isPrismaPersistence.mockReset();
    mocks.getLatestRiskByUsers.mockReset();
    mocks.appendAuditLog.mockReset();
    mocks.findUserById.mockReset();
    mocks.getPrismaClient.mockReset();
    mocks.isPrismaPersistence.mockReturnValue(false);
    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        persistenceDriver: "memory",
      },
    }));
  });

  it("lists admin users with anti-fraud risk data", async () => {
    const { listAdminUsers } = await import("../../backend/lib/admin/users");

    mocks.getPersistenceRepository.mockReturnValue(
      createPersistenceRepositoryMock({
        listUsers: vi.fn().mockResolvedValue([regularUser]),
      }),
    );
    mocks.getLatestRiskByUsers.mockResolvedValue(
      new Map([
        [
          regularUser.id,
          {
            riskScore: 87,
            reason: "many retries",
            createdAt: "2026-03-27T10:00:00.000Z",
          },
        ],
      ]),
    );

    const users = await listAdminUsers({} as never);

    expect(users).toEqual([
      {
        ...regularUser,
        riskScore: 87,
        riskReason: "many retries",
        riskUpdatedAt: "2026-03-27T10:00:00.000Z",
      },
    ]);
  });

  it("updates memory-backed users and writes audit log", async () => {
    const { patchAdminUser } = await import("../../backend/lib/admin/users");
    const mutableUser = { ...regularUser };
    mocks.findUserById.mockReturnValue(mutableUser);
    mocks.appendAuditLog.mockResolvedValue(undefined);

    const result = await patchAdminUser({} as never, adminActor, {
      userId: regularUser.id,
      status: "BLOCKED",
      roles: ["BUYER", "SELLER"],
    });

    expect(result).toEqual({
      id: regularUser.id,
      status: "BLOCKED",
      roles: ["BUYER", "SELLER"],
    });
    expect(mutableUser.status).toBe("BLOCKED");
    expect(mutableUser.roles).toEqual(["BUYER", "SELLER"]);
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorUserId: adminActor.id,
        action: "USER_UPDATED",
        entityId: regularUser.id,
      }),
    );
  });

  it("rejects self-demotion for current admin", async () => {
    const { patchAdminUser } = await import("../../backend/lib/admin/users");
    mocks.findUserById.mockReturnValue({ ...adminActor });

    await expect(
      patchAdminUser({} as never, adminActor, {
        userId: adminActor.id,
        roles: ["BUYER"],
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      statusMessage: "Admin role cannot be removed from current user",
    });
  });

  it("updates prisma-backed users and normalizes response", async () => {
    const { patchAdminUser } = await import("../../backend/lib/admin/users");
    const tx = {
      user: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      userRole: {
        deleteMany: vi.fn().mockResolvedValue(undefined),
        createMany: vi.fn().mockResolvedValue(undefined),
      },
    };
    const prisma = {
      user: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: regularUser.id,
            status: "ACTIVE",
            roles: [{ role: "BUYER" }],
          })
          .mockResolvedValueOnce({
            id: regularUser.id,
            status: "BLOCKED",
            roles: [{ role: "BUYER" }, { role: "MODERATOR" }],
          }),
      },
      $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<void>) => callback(tx)),
    };

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        persistenceDriver: "prisma",
      },
    }));
    mocks.isPrismaPersistence.mockReturnValue(true);
    mocks.getPrismaClient.mockReturnValue(prisma);
    mocks.appendAuditLog.mockResolvedValue(undefined);

    const result = await patchAdminUser({} as never, adminActor, {
      userId: regularUser.id,
      status: "BLOCKED",
      roles: ["BUYER", "MODERATOR"],
    });

    expect(result).toEqual({
      id: regularUser.id,
      status: "BLOCKED",
      roles: ["BUYER", "MODERATOR"],
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: regularUser.id },
      data: { status: "BLOCKED" },
    });
    expect(tx.userRole.createMany).toHaveBeenCalledWith({
      data: [
        { userId: regularUser.id, role: "BUYER" },
        { userId: regularUser.id, role: "MODERATOR" },
      ],
    });
  });

  it("blocks users through repository and audits the action", async () => {
    const { blockAdminUser } = await import("../../backend/lib/admin/users");
    const blockedUser = {
      ...regularUser,
      status: "BLOCKED" as const,
      blockedAt: "2026-03-27T11:00:00.000Z",
    };

    mocks.getPersistenceRepository.mockReturnValue(
      createPersistenceRepositoryMock({
        blockUser: vi.fn().mockResolvedValue(blockedUser),
      }),
    );
    mocks.appendAuditLog.mockResolvedValue(undefined);

    const result = await blockAdminUser({} as never, adminActor, regularUser.id);

    expect(result).toEqual({ user: blockedUser });
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorUserId: adminActor.id,
        action: "USER_BLOCKED",
        entityId: regularUser.id,
      }),
    );
  });
});
