import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listManualReviewSignals: vi.fn(),
  listRecentSignals: vi.fn(),
  appendAuditLog: vi.fn(),
  deleteAdminConfigKey: vi.fn(),
  getAdminConfig: vi.fn(),
  getAdminDashboardFallback: vi.fn(),
  listAuditLogs: vi.fn(),
  setAdminConfig: vi.fn(),
  getPrismaClient: vi.fn(),
}));

vi.mock("~~/backend/lib/anti-fraud/signals-store", () => ({
  listManualReviewSignals: mocks.listManualReviewSignals,
  listRecentSignals: mocks.listRecentSignals,
}));

vi.mock("~~/backend/lib/admin/store", () => ({
  appendAuditLog: mocks.appendAuditLog,
  deleteAdminConfigKey: mocks.deleteAdminConfigKey,
  getAdminConfig: mocks.getAdminConfig,
  getAdminDashboardFallback: mocks.getAdminDashboardFallback,
  listAuditLogs: mocks.listAuditLogs,
  setAdminConfig: mocks.setAdminConfig,
}));

vi.mock("~~/backend/lib/persistence/prisma-client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));

const adminActor = {
  id: "admin-1",
  roles: ["ADMIN"],
} as const;

describe("admin overview service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }

    Reflect.set(globalThis, "useRuntimeConfig", () => ({
      mvp: {
        persistenceDriver: "memory",
        antiFraudManualReviewRiskScore: "60",
        antiFraudRejectRiskScore: "80",
        antiFraudAutoBlockRiskScore: "90",
      },
    }));
  });

  it("returns fallback dashboard when prisma is disabled", async () => {
    const { buildAdminDashboard } = await import(
      "../../backend/lib/admin/overview"
    );

    mocks.getAdminDashboardFallback.mockResolvedValue({
      totalUsers: 3,
      activeUsers: 3,
      blockedUsers: 0,
    });

    const result = await buildAdminDashboard({} as never);

    expect(result).toEqual({
      totalUsers: 3,
      activeUsers: 3,
      blockedUsers: 0,
    });
    expect(mocks.getPrismaClient).not.toHaveBeenCalled();
  });

  it("filters audit logs by action, entity and search", async () => {
    const { listFilteredAdminAuditLogs } = await import(
      "../../backend/lib/admin/overview"
    );

    mocks.listAuditLogs.mockResolvedValue([
      {
        id: "audit-1",
        actorUserId: "admin-1",
        action: "CONFIG_UPDATED",
        entity: "APP_CONFIG",
        entityId: "runtime",
        details: { patch: { walletBerriesRate: 10 } },
        createdAt: "2026-03-27T10:00:00.000Z",
      },
      {
        id: "audit-2",
        actorUserId: "admin-2",
        action: "USER_BLOCKED",
        entity: "USER",
        entityId: "user-1",
        details: { reason: "abuse" },
        createdAt: "2026-03-27T11:00:00.000Z",
      },
    ]);

    const result = await listFilteredAdminAuditLogs({} as never, {
      action: "config_updated",
      entity: "app_config",
      search: "walletberriesrate",
    });

    expect(result).toEqual({
      items: [
        expect.objectContaining({
          id: "audit-1",
          action: "CONFIG_UPDATED",
        }),
      ],
      total: 1,
    });
  });

  it("patches admin config and writes audit log", async () => {
    const { patchAdminConfig } = await import(
      "../../backend/lib/admin/overview"
    );

    mocks.setAdminConfig.mockResolvedValue({
      walletBerriesRate: 12,
    });
    mocks.appendAuditLog.mockResolvedValue(undefined);

    const result = await patchAdminConfig(
      {} as never,
      adminActor as never,
      { walletBerriesRate: 12 },
    );

    expect(result).toEqual({
      config: {
        walletBerriesRate: 12,
      },
    });
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorUserId: adminActor.id,
        action: "CONFIG_UPDATED",
        entityId: "runtime",
      }),
    );
  });

  it("rejects reset for unknown config key", async () => {
    const { resetAdminConfigKey } = await import(
      "../../backend/lib/admin/overview"
    );

    mocks.deleteAdminConfigKey.mockResolvedValue(false);

    await expect(
      resetAdminConfigKey({} as never, adminActor as never, "unknown"),
    ).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: "Config key not found",
    });
  });

  it("builds anti-fraud summary with thresholds", async () => {
    const { listAdminAntiFraudSummary } = await import(
      "../../backend/lib/admin/overview"
    );

    mocks.listRecentSignals.mockResolvedValue([{ id: "risk-1" }]);
    mocks.listManualReviewSignals.mockResolvedValue([{ id: "manual-1" }]);

    const result = await listAdminAntiFraudSummary({} as never, {
      limit: 120,
    });

    expect(mocks.listRecentSignals).toHaveBeenCalledWith({
      limit: 120,
      usePrisma: false,
      manualReviewThreshold: 60,
    });
    expect(mocks.listManualReviewSignals).toHaveBeenCalledWith({
      limit: 50,
      usePrisma: false,
      manualReviewThreshold: 60,
    });
    expect(result).toEqual({
      recent: [{ id: "risk-1" }],
      manualReview: [{ id: "manual-1" }],
      thresholds: {
        manualReview: 60,
        reject: 80,
        autoBlock: 90,
      },
    });
  });
});
