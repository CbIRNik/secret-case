import { createError, type H3Event } from "h3";
import {
  listManualReviewSignals,
  listRecentSignals,
} from "~~/backend/lib/anti-fraud/signals-store";
import {
  appendAuditLog,
  deleteAdminConfigKey,
  getAdminConfig,
  getAdminDashboardFallback,
  listAuditLogs,
  setAdminConfig,
} from "~~/backend/lib/admin/store";
import {
  addBerries,
  coerceNumericValue,
  normalizeBerries,
} from "~~/backend/lib/berries";
import { isPrismaPersistence } from "~~/backend/lib/persistence";
import { getPrismaClient } from "~~/backend/lib/persistence/prisma-client";
import type { User } from "~~/backend/lib/m1-types";

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

function isPrismaDriver(event: H3Event) {
  return isPrismaPersistence(event);
}

export async function buildAdminDashboard(event: H3Event) {
  if (!isPrismaDriver(event)) {
    return getAdminDashboardFallback();
  }

  const prisma = getPrismaClient();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeUsers,
    blockedUsers,
    spinsToday,
    revenueToday,
    walletTotals,
    last7Spins,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.user.count({ where: { deletedAt: null, status: "BLOCKED" } }),
    prisma.spin.count({ where: { status: "COMMITTED", createdAt: { gte: startOfDay } } }),
    prisma.spin.aggregate({
      where: { status: "COMMITTED", createdAt: { gte: startOfDay } },
      _sum: { commissionBerries: true },
    }),
    prisma.wallet.aggregate({
      _sum: {
        balanceBerries: true,
        holdBerries: true,
      },
    }),
    prisma.spin.findMany({
      where: {
        status: "COMMITTED",
        createdAt: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        createdAt: true,
        commissionBerries: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    }),
  ]);

  const dayMap = new Map<string, { date: string; spins: number; revenueBerries: number }>();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
    const key = dateKey(date);
    dayMap.set(key, { date: key, spins: 0, revenueBerries: 0 });
  }

  for (const spin of last7Spins) {
    const key = dateKey(spin.createdAt);
    const entry = dayMap.get(key);
    if (!entry) {
      continue;
    }

    entry.spins += 1;
    entry.revenueBerries = addBerries(
      entry.revenueBerries,
      normalizeBerries(coerceNumericValue(spin.commissionBerries)),
    );
  }

  return {
    totalUsers,
    activeUsers,
    blockedUsers,
    spinsToday,
    revenueTodayBerries:
      revenueToday._sum.commissionBerries != null
        ? normalizeBerries(coerceNumericValue(revenueToday._sum.commissionBerries))
        : 0,
    walletBalanceBerries:
      walletTotals._sum.balanceBerries != null
        ? normalizeBerries(coerceNumericValue(walletTotals._sum.balanceBerries))
        : 0,
    walletHoldBerries:
      walletTotals._sum.holdBerries != null
        ? normalizeBerries(coerceNumericValue(walletTotals._sum.holdBerries))
        : 0,
    last7Days: Array.from(dayMap.values()),
  };
}

export function getAdminConfigSnapshot(event: H3Event) {
  return getAdminConfig(event);
}

export async function patchAdminConfig(
  event: H3Event,
  actor: User,
  patch: Record<string, unknown>,
) {
  const config = await setAdminConfig(event, patch);

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: "CONFIG_UPDATED",
    entity: "APP_CONFIG",
    entityId: "runtime",
    details: { patch },
  });

  return { config };
}

export async function resetAdminConfigKey(
  event: H3Event,
  actor: User,
  key: string,
) {
  const deleted = await deleteAdminConfigKey(event, key);
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: "Config key not found" });
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: "CONFIG_RESET",
    entity: "APP_CONFIG",
    entityId: key,
  });

  return { ok: true as const };
}

export async function listFilteredAdminAuditLogs(
  event: H3Event,
  filters: {
    action?: string;
    entity?: string;
    search?: string;
  },
) {
  const action = (filters.action ?? "").toUpperCase();
  const entity = (filters.entity ?? "").toUpperCase();
  const search = (filters.search ?? "").toLowerCase();

  const items = (await listAuditLogs(event)).filter((entry) => {
    if (action && entry.action !== action) {
      return false;
    }

    if (entity && entry.entity !== entity) {
      return false;
    }

    if (search) {
      const bag =
        `${entry.actorUserId} ${entry.entityId} ${JSON.stringify(entry.details ?? {})}`.toLowerCase();
      return bag.includes(search);
    }

    return true;
  });

  return { items, total: items.length };
}

export async function listAdminAntiFraudSummary(
  event: H3Event,
  input: { limit?: number },
) {
  const config = useRuntimeConfig(event);
  const limit = Math.min(200, Math.max(10, input.limit ?? 50));
  const usePrisma = isPrismaPersistence(event);
  const manualReviewThreshold = Number(config.mvp.antiFraudManualReviewRiskScore ?? 60);

  const [recent, manualReview] = await Promise.all([
    listRecentSignals({
      limit,
      usePrisma,
      manualReviewThreshold,
    }),
    listManualReviewSignals({
      limit: Math.min(50, limit),
      usePrisma,
      manualReviewThreshold,
    }),
  ]);

  return {
    recent,
    manualReview,
    thresholds: {
      manualReview: manualReviewThreshold,
      reject: Number(config.mvp.antiFraudRejectRiskScore ?? 80),
      autoBlock: Number(config.mvp.antiFraudAutoBlockRiskScore ?? 90),
    },
  };
}
