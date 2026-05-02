import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolvePersistenceDriver: vi.fn(),
  getPrismaClient: vi.fn(),
}));

vi.mock("~~/backend/lib/persistence", () => ({
  resolvePersistenceDriver: mocks.resolvePersistenceDriver,
}));

vi.mock("~~/backend/lib/persistence/prisma-client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));

describe("observability health", () => {
  beforeEach(() => {
    mocks.resolvePersistenceDriver.mockReset();
    mocks.getPrismaClient.mockReset();
  });

  it("reports memory db health when persistence resolver does not return prisma", async () => {
    mocks.resolvePersistenceDriver.mockReturnValue("memory");
    const { checkDbHealth } = await import("../../backend/lib/observability/health");

    const result = await checkDbHealth({} as never);

    expect(result).toEqual({ status: "ok", driver: "memory" });
    expect(mocks.getPrismaClient).not.toHaveBeenCalled();
  });

  it("reports prisma db health when query succeeds", async () => {
    mocks.resolvePersistenceDriver.mockReturnValue("prisma");
    mocks.getPrismaClient.mockReturnValue({
      $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    });
    const { checkDbHealth } = await import("../../backend/lib/observability/health");

    const result = await checkDbHealth({} as never);

    expect(result).toEqual({ status: "ok", driver: "prisma" });
  });
});
