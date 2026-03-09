import { getPrismaClient } from '~~/server/lib/persistence/prisma-client';
import { getAdminDashboardFallback } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { addBerries, coerceNumericValue, normalizeBerries } from '~~/server/lib/berries';

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);

  const usePrisma = useRuntimeConfig(event).mvp.persistenceDriver === 'prisma';
  if (!usePrisma) {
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
    prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
    prisma.user.count({ where: { deletedAt: null, status: 'BLOCKED' } }),
    prisma.spin.count({ where: { status: 'COMMITTED', createdAt: { gte: startOfDay } } }),
    prisma.spin.aggregate({
      where: { status: 'COMMITTED', createdAt: { gte: startOfDay } },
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
        status: 'COMMITTED',
        createdAt: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        createdAt: true,
        commissionBerries: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    }),
  ]);

  const dayMap = new Map<string, { date: string; spins: number; revenueBerries: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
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
    entry.revenueBerries = addBerries(entry.revenueBerries, normalizeBerries(coerceNumericValue(spin.commissionBerries)));
  }

  return {
    totalUsers,
    activeUsers,
    blockedUsers,
    spinsToday,
    revenueTodayBerries: revenueToday._sum.commissionBerries != null
      ? normalizeBerries(coerceNumericValue(revenueToday._sum.commissionBerries))
      : 0,
    walletBalanceBerries: walletTotals._sum.balanceBerries != null
      ? normalizeBerries(coerceNumericValue(walletTotals._sum.balanceBerries))
      : 0,
    walletHoldBerries: walletTotals._sum.holdBerries != null
      ? normalizeBerries(coerceNumericValue(walletTotals._sum.holdBerries))
      : 0,
    last7Days: Array.from(dayMap.values()),
  };
});
