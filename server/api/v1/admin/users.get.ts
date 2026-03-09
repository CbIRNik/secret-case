import { getQuery } from 'h3';
import { getPrismaClient } from '~~/server/lib/persistence/prisma-client';
import { coerceNumericValue, normalizeBerries } from '~~/server/lib/berries';
import { requireAdminRole } from '~~/server/lib/m1-auth';
import { listUsers } from '~~/server/lib/m1-store';

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);

  const query = getQuery(event);
  const search = String(query.search ?? '').trim().toLowerCase();
  const role = String(query.role ?? '').trim().toUpperCase();
  const status = String(query.status ?? '').trim().toUpperCase();

  const usePrisma = useRuntimeConfig(event).mvp.persistenceDriver === 'prisma';

  if (!usePrisma) {
    const users = listUsers()
      .map((user) => ({
        ...user,
        status: ((user as { status?: string }).status ?? 'ACTIVE') as 'ACTIVE' | 'BLOCKED',
        walletBalanceBerries: 0,
      }))
      .filter((user) => (search ? `${user.name} ${user.email}`.toLowerCase().includes(search) : true))
      .filter((user) => (role ? user.roles.includes(role as never) : true))
      .filter((user) => (status ? user.status === status : true));

    return { items: users, total: users.length };
  }

  const prisma = getPrismaClient();
  const items = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(status === 'ACTIVE' || status === 'BLOCKED'
        ? {
            status: status as 'ACTIVE' | 'BLOCKED',
          }
        : {}),
      ...(role
        ? {
            roles: {
              some: {
                role: role as 'BUYER' | 'SELLER' | 'MODERATOR' | 'ADMIN',
              },
            },
          }
        : {}),
    },
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      roles: {
        select: {
          role: true,
        },
      },
      wallet: {
        select: {
          balanceBerries: true,
          holdBerries: true,
        },
      },
    },
  });

  return {
    total: items.length,
    items: items.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
      status: user.status,
      roles: user.roles.map((entry) => entry.role),
      createdAt: user.createdAt,
      walletBalanceBerries: user.wallet?.balanceBerries != null
        ? normalizeBerries(coerceNumericValue(user.wallet.balanceBerries))
        : 0,
      walletHoldBerries: user.wallet?.holdBerries != null
        ? normalizeBerries(coerceNumericValue(user.wallet.holdBerries))
        : 0,
    })),
  };
});
