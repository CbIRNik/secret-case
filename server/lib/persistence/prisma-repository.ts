import { randomUUID } from 'node:crypto';
import { createError } from 'h3';
import {
  GiftCodeStatus,
  PromoStatus,
  Role,
  SpinStatus,
  SpinType,
  UserStatus,
  WalletEntryType,
  type Prisma,
} from '@prisma/client';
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

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function isDateActive(startsAt: Date | null, expiresAt: Date | null) {
  const nowTs = Date.now();
  const startsAtTs = startsAt ? startsAt.getTime() : null;
  const expiresAtTs = expiresAt ? expiresAt.getTime() : null;
  const started = startsAtTs === null || startsAtTs <= nowTs;
  const notExpired = expiresAtTs === null || expiresAtTs > nowTs;
  return started && notExpired;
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

  findPromoByCode: (code: string) => {
    const prisma = getPrismaClient();
    const normalized = normalizeCode(code);
    return prisma.promoCode
      .findFirst({
        where: {
          code: normalized,
          deletedAt: null,
        },
      })
      .then((promo) => {
        if (!promo) {
          return null;
        }

        const active =
          promo.status === PromoStatus.ACTIVE
          && isDateActive(promo.startsAt, promo.expiresAt)
          && (promo.maxUses === null || promo.usesCount < promo.maxUses);

        return {
          code: promo.code,
          type: promo.type,
          value: Number(promo.value),
          active,
          usesCount: promo.usesCount,
        };
      });
  },

  incrementPromoUses: async (code: string) => {
    const prisma = getPrismaClient();
    const normalized = normalizeCode(code);
    const promo = await prisma.promoCode.findFirst({
      where: {
        code: normalized,
        deletedAt: null,
      },
      select: {
        id: true,
        status: true,
        startsAt: true,
        expiresAt: true,
        maxUses: true,
        usesCount: true,
      },
    });

    if (!promo) {
      return;
    }

    const active =
      promo.status === PromoStatus.ACTIVE
      && isDateActive(promo.startsAt, promo.expiresAt)
      && (promo.maxUses === null || promo.usesCount < promo.maxUses);

    if (!active) {
      return;
    }

    await prisma.promoCode.update({
      where: { id: promo.id },
      data: {
        usesCount: { increment: 1 },
      },
    });
  },

  findGiftByCode: (code: string) => {
    const prisma = getPrismaClient();
    const normalized = normalizeCode(code);
    return prisma.giftCode
      .findFirst({
        where: {
          code: normalized,
          deletedAt: null,
        },
      })
      .then((gift) => {
        if (!gift) {
          return null;
        }

        const payload = (gift.payload ?? {}) as { discountBerries?: unknown };
        const discountBerries = Number(payload.discountBerries ?? 0);
        const active =
          gift.status === GiftCodeStatus.ACTIVE
          && isDateActive(gift.startsAt, gift.expiresAt)
          && (gift.maxUses <= 0 || gift.usesCount < gift.maxUses);

        return {
          code: gift.code,
          issuerId: gift.issuerId,
          discountBerries: Number.isFinite(discountBerries) ? Math.max(0, Math.floor(discountBerries)) : 0,
          maxUses: gift.maxUses,
          usesCount: gift.usesCount,
          active,
          expiresAt: gift.expiresAt ? gift.expiresAt.toISOString() : null,
          createdAt: gift.createdAt.toISOString(),
        };
      });
  },

  createGiftCode: (input) => {
    const prisma = getPrismaClient();
    return prisma.giftCode
      .create({
        data: {
          code: normalizeCode(input.code),
          issuerId: input.issuerId,
          maxUses: input.maxUses,
          startsAt: null,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          status: GiftCodeStatus.ACTIVE,
          payload: {
            discountBerries: input.discountBerries,
          },
        },
      })
      .then((gift) => ({
        code: gift.code,
        issuerId: gift.issuerId,
        discountBerries: input.discountBerries,
        maxUses: gift.maxUses,
        usesCount: gift.usesCount,
        active: gift.status === GiftCodeStatus.ACTIVE,
        expiresAt: gift.expiresAt ? gift.expiresAt.toISOString() : null,
        createdAt: gift.createdAt.toISOString(),
      }));
  },

  hasGiftRedemption: (code: string, userId: string) => {
    const prisma = getPrismaClient();
    const normalized = normalizeCode(code);
    return prisma.giftCodeRedemption
      .findFirst({
        where: {
          userId,
          giftCode: {
            code: normalized,
          },
        },
        select: { id: true },
      })
      .then((row) => Boolean(row));
  },

  markGiftRedeemed: async (code: string, userId: string) => {
    const prisma = getPrismaClient();
    const normalized = normalizeCode(code);

    await prisma.$transaction(async (tx) => {
      const gift = await tx.giftCode.findFirst({
        where: {
          code: normalized,
          deletedAt: null,
        },
        select: {
          id: true,
          maxUses: true,
          usesCount: true,
          status: true,
          startsAt: true,
          expiresAt: true,
        },
      });

      if (!gift) {
        throw createError({ statusCode: 422, statusMessage: 'Gift code not found' });
      }

      try {
        await tx.giftCodeRedemption.create({
          data: {
            giftCodeId: gift.id,
            userId,
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw createError({ statusCode: 422, statusMessage: 'Gift code already used by this user' });
        }
        throw error;
      }

      const nowDate = new Date();
      const updated = await tx.giftCode.updateMany({
        where: {
          id: gift.id,
          status: GiftCodeStatus.ACTIVE,
          OR: [{ startsAt: null }, { startsAt: { lte: nowDate } }],
          AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: nowDate } }] }, { usesCount: { lt: gift.maxUses } }],
        },
        data: {
          usesCount: { increment: 1 },
        },
      });

      if (updated.count === 0) {
        throw createError({ statusCode: 422, statusMessage: 'Gift code exhausted' });
      }
    });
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
