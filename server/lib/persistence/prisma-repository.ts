import { randomUUID } from 'node:crypto';
import { createError } from 'h3';
import { Role, SpinStatus, SpinType, UserStatus, WalletEntryType, type Prisma } from '@prisma/client';
import { getPrismaClient } from './prisma-client';
import type {
  CreateTopupInput,
  CreateUserInput,
  PersistenceRepository,
  PushSpinInput,
  PushWalletEntryInput,
} from './contract';
import type { IdempotencyRecord, Session, SpinRecord, User, Wallet, WalletEntry, WalletTopup } from '../m1-types';

const now = () => new Date();

function mapRoles(roles: { role: Role }[]): User['roles'] {
  return roles.map((x) => x.role) as User['roles'];
}

function mapUser(user: {
  id: string;
  email: string | null;
  name: string | null;
  roles: { role: Role }[];
  createdAt: Date;
}): User {
  return {
    id: user.id,
    email: user.email ?? '',
    name: user.name ?? 'User',
    roles: mapRoles(user.roles),
    createdAt: user.createdAt.toISOString(),
  };
}

function mapWallet(wallet: {
  userId: string;
  balanceBerries: number;
  holdBerries: number;
  updatedAt: Date;
}): Wallet {
  return {
    userId: wallet.userId,
    balanceBerries: wallet.balanceBerries,
    holdBerries: wallet.holdBerries,
    updatedAt: wallet.updatedAt.toISOString(),
  };
}

function mapTopup(topup: {
  id: string;
  userId: string;
  amountMoneyMinor: number;
  moneyCurrency: string;
  berriesCredited: number;
  rate: Prisma.Decimal;
  idempotencyKey: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): WalletTopup {
  return {
    id: topup.id,
    userId: topup.userId,
    amountMoneyMinor: topup.amountMoneyMinor,
    currency: topup.moneyCurrency,
    berriesCredited: topup.berriesCredited,
    rate: Number(topup.rate),
    idempotencyKey: topup.idempotencyKey,
    status: topup.status as WalletTopup['status'],
    createdAt: topup.createdAt.toISOString(),
    updatedAt: topup.updatedAt.toISOString(),
  };
}

function mapEntry(entry: {
  id: string;
  type: WalletEntryType;
  reason: string;
  amountBerries: number;
  balanceAfter: number;
  holdAfter: number;
  externalRef: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
  wallet: { userId: string };
}): WalletEntry {
  return {
    id: entry.id,
    userId: entry.wallet.userId,
    type: entry.type,
    reason: entry.reason,
    amountBerries: entry.amountBerries,
    balanceAfter: entry.balanceAfter,
    holdAfter: entry.holdAfter,
    externalRef: entry.externalRef ?? undefined,
    metadata: (entry.metadata ?? undefined) as Record<string, unknown> | undefined,
    createdAt: entry.createdAt.toISOString(),
  };
}

function requireWallet(wallet: { id: string; balanceBerries: number; holdBerries: number } | null, userId: string) {
  if (!wallet) {
    throw createError({ statusCode: 404, statusMessage: `Wallet not found for ${userId}` });
  }
  return wallet;
}

function applyWalletBalance(wallet: { balanceBerries: number; holdBerries: number }, input: PushWalletEntryInput) {
  if (input.type === 'HOLD') {
    wallet.balanceBerries -= input.amountBerries;
    wallet.holdBerries += input.amountBerries;
    return;
  }

  if (input.type === 'DEBIT') {
    wallet.balanceBerries -= input.amountBerries;
    return;
  }

  if (input.type === 'RELEASE') {
    wallet.holdBerries -= input.amountBerries;
    wallet.balanceBerries += input.amountBerries;
    return;
  }

  const isCredit = input.type === 'CREDIT' || input.type === 'REFUND';
  wallet.balanceBerries += isCredit ? input.amountBerries : -input.amountBerries;
}

async function createWalletEntryTx(
  tx: Prisma.TransactionClient,
  userId: string,
  input: PushWalletEntryInput,
): Promise<WalletEntry> {
  const wallet = requireWallet(
    await tx.wallet.findUnique({
      where: { userId },
      select: { id: true, balanceBerries: true, holdBerries: true },
    }),
    userId,
  );

  const next = {
    balanceBerries: wallet.balanceBerries,
    holdBerries: wallet.holdBerries,
  };
  applyWalletBalance(next, input);

  await tx.wallet.update({
    where: { id: wallet.id },
    data: {
      balanceBerries: next.balanceBerries,
      holdBerries: next.holdBerries,
    },
  });

  const entry = await tx.walletEntry.create({
    data: {
      walletId: wallet.id,
      type: input.type as WalletEntryType,
      reason: input.reason,
      amountBerries: input.amountBerries,
      balanceAfter: next.balanceBerries,
      holdAfter: next.holdBerries,
      externalRef: input.externalRef,
      metadata: (input.metadata ?? null) as Prisma.InputJsonValue | Prisma.JsonNull,
    },
    include: {
      wallet: {
        select: { userId: true },
      },
    },
  });

  return mapEntry(entry);
}

export const prismaRepository: PersistenceRepository = {
  createUser: (input: CreateUserInput) => {
    const prisma = getPrismaClient();
    const user = prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        status: UserStatus.ACTIVE,
        roles: {
          create: input.roles.map((role) => ({ role: role as Role })),
        },
        wallet: {
          create: {
            balanceBerries: input.startBonus,
            holdBerries: 0,
            entries:
              input.startBonus > 0
                ? {
                    create: {
                      type: WalletEntryType.CREDIT,
                      reason: 'REGISTRATION_BONUS',
                      amountBerries: input.startBonus,
                      balanceAfter: input.startBonus,
                      holdAfter: 0,
                      externalRef: 'registration',
                    },
                  }
                : undefined,
          },
        },
      },
      include: {
        roles: { select: { role: true } },
      },
    });

    return user.then(mapUser);
  },

  findUserById: (userId: string) => {
    const prisma = getPrismaClient();
    return prisma.user
      .findFirst({
        where: { id: userId, deletedAt: null },
        include: {
          roles: { select: { role: true } },
        },
      })
      .then((user) => (user ? mapUser(user) : null));
  },

  findUserByEmail: (email: string) => {
    const prisma = getPrismaClient();
    return prisma.user
      .findFirst({
        where: { email, deletedAt: null },
        include: {
          roles: { select: { role: true } },
        },
      })
      .then((user) => (user ? mapUser(user) : null));
  },

  createSession: (userId: string) => {
    const prisma = getPrismaClient();
    const token = `sess_${randomUUID()}`;
    return prisma.authSession
      .create({
        data: {
          userId,
          token,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
        },
      })
      .then(
        (session): Session => ({
          token: session.token,
          userId: session.userId,
          createdAt: session.createdAt.toISOString(),
        }),
      );
  },

  findSession: (token: string) => {
    const prisma = getPrismaClient();
    return prisma.authSession
      .findUnique({ where: { token } })
      .then((session) =>
        session
          ? ({ token: session.token, userId: session.userId, createdAt: session.createdAt.toISOString() } as Session)
          : null,
      );
  },

  getWallet: (userId: string) => {
    const prisma = getPrismaClient();
    return prisma.wallet.findUnique({ where: { userId } }).then((wallet) => {
      if (!wallet) {
        throw createError({ statusCode: 404, statusMessage: `Wallet not found for ${userId}` });
      }
      return mapWallet(wallet);
    });
  },

  listWalletEntries: (userId: string) => {
    const prisma = getPrismaClient();
    return prisma.walletEntry
      .findMany({
        where: { wallet: { userId } },
        orderBy: { createdAt: 'desc' },
        include: {
          wallet: {
            select: { userId: true },
          },
        },
      })
      .then((items) => items.map(mapEntry));
  },

  pushWalletEntry: (userId: string, input: PushWalletEntryInput) => {
    const prisma = getPrismaClient();
    return prisma.$transaction((tx) => createWalletEntryTx(tx, userId, input));
  },

  createTopup: (input: CreateTopupInput) => {
    const prisma = getPrismaClient();
    const berriesCredited = Math.floor((input.amountMoneyMinor / 100) * input.rate);

    return prisma.walletTopup
      .create({
        data: {
          userId: input.userId,
          amountMoneyMinor: input.amountMoneyMinor,
          moneyCurrency: input.currency as 'RUB' | 'USD' | 'EUR',
          rate: input.rate,
          berriesCredited,
          provider: 'mock',
          idempotencyKey: input.idempotencyKey,
          status: 'CREATED',
        },
      })
      .then(mapTopup);
  },

  findTopup: (topupId: string) => {
    const prisma = getPrismaClient();
    return prisma.walletTopup.findUnique({ where: { id: topupId } }).then((topup) => (topup ? mapTopup(topup) : null));
  },

  commitTopup: (topupId: string) => {
    const prisma = getPrismaClient();
    return prisma.$transaction(async (tx) => {
      const topup = await tx.walletTopup.findUnique({ where: { id: topupId } });
      if (!topup) {
        throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
      }

      if (topup.status === 'SUCCEEDED') {
        return mapTopup(topup);
      }

      const committed = await tx.walletTopup.update({
        where: { id: topupId },
        data: {
          status: 'SUCCEEDED',
        },
      });

      await createWalletEntryTx(tx, topup.userId, {
        type: 'CREDIT',
        reason: 'TOPUP',
        amountBerries: topup.berriesCredited,
        externalRef: topup.id,
        metadata: {
          amountMoneyMinor: topup.amountMoneyMinor,
          currency: topup.moneyCurrency,
          rate: Number(topup.rate),
        },
      });

      return mapTopup(committed);
    });
  },

  getIdempotency: (route: string, userId: string, key: string) => {
    const prisma = getPrismaClient();
    const composed = `${route}:${userId}:${key}`;

    return prisma.idempotencyRequest.findUnique({ where: { key: composed } }).then((record) => {
      if (!record) {
        return null;
      }

      return {
        key,
        route,
        userId,
        statusCode: record.responseStatus ?? 200,
        response: record.responseBody,
        createdAt: record.createdAt.toISOString(),
      } satisfies IdempotencyRecord;
    });
  },

  saveIdempotency: (record: IdempotencyRecord) => {
    const prisma = getPrismaClient();
    const composed = `${record.route}:${record.userId}:${record.key}`;

    return prisma.idempotencyRequest
      .upsert({
        where: { key: composed },
        create: {
          key: composed,
          userId: record.userId,
          route: record.route,
          requestHash: 'n/a',
          responseStatus: record.statusCode,
          responseBody: (record.response ?? null) as Prisma.InputJsonValue | Prisma.JsonNull,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
        update: {
          responseStatus: record.statusCode,
          responseBody: (record.response ?? null) as Prisma.InputJsonValue | Prisma.JsonNull,
        },
      })
      .then(() => undefined);
  },

  pushSpin: (input: PushSpinInput) => {
    const prisma = getPrismaClient();
    return prisma.$transaction(async (tx) => {
      const spin = await tx.spin.create({
        data: {
          userId: input.userId,
          type: SpinType.MANUAL,
          status: SpinStatus.COMMITTED,
          oddsN: input.oddsN,
          priceBerries: input.finalPriceBerries,
          commissionBerries: 0,
          idempotencyKey: `spin_${randomUUID()}`,
          committedAt: now(),
        },
      });

      const item = await tx.spinItem.create({
        data: {
          spinId: spin.id,
          product: {
            connectOrCreate: {
              where: { id: input.winningItem.id },
              create: {
                id: input.winningItem.id,
                source: 'LOCAL',
                sellerId: input.userId,
                title: input.winningItem.title,
                priceMinor: input.winningItem.priceMinor,
                currency: 'RUB',
                stock: 1,
                status: 'ACTIVE',
                version: 1,
              },
            },
          },
          productVersion: 1,
          titleSnapshot: input.winningItem.title,
          priceSnapshotMinor: input.winningItem.priceMinor,
          currency: 'RUB',
          included: true,
          isWinner: true,
          orderIndex: 0,
        },
      });

      await tx.spin.update({
        where: { id: spin.id },
        data: {
          winningItemId: item.id,
        },
      });

      return {
        id: spin.id,
        userId: input.userId,
        status: 'COMMITTED',
        oddsN: input.oddsN,
        finalPriceBerries: input.finalPriceBerries,
        winningItem: {
          id: input.winningItem.id,
          title: input.winningItem.title,
          priceMinor: input.winningItem.priceMinor,
          currency: input.winningItem.currency,
        },
        createdAt: spin.createdAt.toISOString(),
      } satisfies SpinRecord;
    });
  },

  listSpins: (userId: string) => {
    const prisma = getPrismaClient();
    return prisma.spin
      .findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
          winningItem: true,
        },
      })
      .then((rows) =>
        rows.map((row) => ({
          id: row.id,
          userId: row.userId,
          status: row.status as 'COMMITTED',
          oddsN: row.oddsN,
          finalPriceBerries: row.priceBerries,
          winningItem: {
            id: row.winningItem?.productId ?? 'unknown',
            title: row.winningItem?.titleSnapshot ?? 'Unknown item',
            priceMinor: row.winningItem?.priceSnapshotMinor ?? 0,
            currency: 'RUB' as const,
          },
          createdAt: row.createdAt.toISOString(),
        })),
      );
  },
};
