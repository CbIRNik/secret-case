import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPrismaClient: vi.fn(),
}));

vi.mock("~~/backend/lib/persistence/prisma-client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));

describe("prisma repository JSON normalization", () => {
  beforeEach(() => {
    mocks.getPrismaClient.mockReset();
  });

  it("drops undefined object fields and normalizes arrays before wallet entry create", async () => {
    const createdAt = new Date("2026-04-10T00:00:00.000Z");
    const walletEntryCreate = vi.fn().mockResolvedValue({
      id: "entry-1",
      type: "DEBIT",
      reason: "SPIN_PAYMENT",
      amountBerries: 12,
      balanceAfter: 88,
      holdAfter: 0,
      externalRef: null,
      metadata: {
        oddsN: 2,
        nested: { keep: "yes" },
        list: [1, null, "x"],
        happenedAt: createdAt.toISOString(),
      },
      createdAt,
      wallet: { userId: "user-1" },
    });
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([
        {
          id: "wallet-1",
          balanceBerries: 100,
          holdBerries: 0,
        },
      ]),
      wallet: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      walletEntry: {
        create: walletEntryCreate,
      },
    };

    mocks.getPrismaClient.mockReturnValue({
      $transaction: (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    });

    const { prismaRepository } = await import("../../backend/lib/persistence/prisma-repository");

    const entry = await prismaRepository.pushWalletEntry("user-1", {
      type: "DEBIT",
      reason: "SPIN_PAYMENT",
      amountBerries: 12,
      metadata: {
        oddsN: 2,
        commissionBerries: undefined,
        nested: {
          keep: "yes",
          drop: undefined,
        },
        list: [1, undefined, "x"],
        happenedAt: createdAt,
      },
    });

    expect(walletEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: {
          oddsN: 2,
          nested: { keep: "yes" },
          list: [1, null, "x"],
          happenedAt: createdAt.toISOString(),
        },
      }),
      include: {
        wallet: {
          select: { userId: true },
        },
      },
    });
    expect(entry.metadata).toEqual({
      oddsN: 2,
      nested: { keep: "yes" },
      list: [1, null, "x"],
      happenedAt: createdAt.toISOString(),
    });
  });

  it("still rejects non-finite JSON numbers", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([
        {
          id: "wallet-1",
          balanceBerries: 100,
          holdBerries: 0,
        },
      ]),
      wallet: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      walletEntry: {
        create: vi.fn(),
      },
    };

    mocks.getPrismaClient.mockReturnValue({
      $transaction: (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    });

    const { prismaRepository } = await import("../../backend/lib/persistence/prisma-repository");

    await expect(
      prismaRepository.pushWalletEntry("user-1", {
        type: "DEBIT",
        reason: "SPIN_PAYMENT",
        amountBerries: 12,
        metadata: {
          oddsN: Number.NaN,
        },
      }),
    ).rejects.toMatchObject({
      statusCode: 500,
      statusMessage: "Internal: JSON payload contains a non-finite number",
    });
  });
});
