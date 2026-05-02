import { randomUUID } from 'node:crypto';
import { createError } from 'h3';
import {
  CurrencyCode,
  GiftCodeStatus,
  ProductSource,
  ProductStatus,
  PromoStatus,
  Prisma,
  Role,
  SpinStatus,
  SpinType,
  UserStatus,
  WalletEntryReason,
  WalletEntryType,
} from '@prisma/client';
import { getPrismaClient } from './prisma-client';
import {
  addBerries,
  coerceNumericValue,
  compareBerries,
  convertMoneyMinorToBerries,
  isValidBerriesAmount,
  MAX_BERRIES,
  normalizeBerries,
  subtractBerries,
} from '../berries';
import type {
  CreateAuditLogInput,
  CreateNotificationInput,
  CreateTopupInput,
  CreateUserInput,
  PersistenceRepository,
  PushSpinInput,
  PushWalletEntryInput,
} from './contract';
import type {
  IdempotencyRecord,
  NotificationRecord,
  Session,
  SpinRecord,
  User,
  Wallet,
  WalletEntry,
  WalletTopup,
} from '../m1-types';

const now = () => new Date();
const allowedTopupTransitions: Record<WalletTopup['status'], WalletTopup['status'][]> = {
  CREATED: ['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELED'],
  PENDING: ['SUCCEEDED', 'FAILED', 'CANCELED'],
  SUCCEEDED: [],
  FAILED: [],
  CANCELED: [],
};

function ensureTopupTransition(from: WalletTopup['status'], to: WalletTopup['status']) {
  if (from === to) return;
  const allowed = allowedTopupTransitions[from];
  if (!allowed.includes(to)) {
    throw createError({ statusCode: 409, statusMessage: `Invalid topup status transition: ${from} -> ${to}` });
  }
}

function mapRoles(roles: { role: Role }[]): User['roles'] {
  return roles.map((x) => x.role) as User['roles'];
}

function readNumber(value: unknown, fieldName: string) {
  const parsed = coerceNumericValue(value);
  if (!Number.isFinite(parsed)) {
    throw createError({ statusCode: 500, statusMessage: `Internal: ${fieldName} is not a finite number` });
  }
  return parsed;
}

function readBerryValue(value: unknown, fieldName: string) {
  const normalized = normalizeBerries(readNumber(value, fieldName));
  if (!isValidBerriesAmount(normalized)) {
    throw createError({ statusCode: 500, statusMessage: `Internal: ${fieldName} exceeds berry precision limits` });
  }
  return normalized;
}

type PrismaNestedJsonValue =
  | string
  | number
  | boolean
  | null
  | Prisma.InputJsonObject
  | Prisma.InputJsonArray;

function toPrismaNestedJsonValue(value: unknown): PrismaNestedJsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw createError({ statusCode: 500, statusMessage: 'Internal: JSON payload contains a non-finite number' });
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'undefined' ? null : toPrismaNestedJsonValue(item)));
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, entryValue]) => typeof entryValue !== 'undefined')
      .map(([key, entryValue]) => [key, toPrismaNestedJsonValue(entryValue)] as const);
    return Object.fromEntries(entries);
  }

  throw createError({ statusCode: 500, statusMessage: 'Internal: unsupported JSON payload value' });
}

function toPrismaJsonValue(value: unknown): Prisma.InputJsonValue {
  if (value === null || typeof value === 'undefined') {
    throw createError({ statusCode: 500, statusMessage: 'Internal: JSON payload cannot be null at top level' });
  }

  const normalized = toPrismaNestedJsonValue(value);
  if (normalized === null) {
    throw createError({ statusCode: 500, statusMessage: 'Internal: JSON payload cannot be null at top level' });
  }

  return normalized;
}

function toNullablePrismaJsonValue(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return value === null || typeof value === 'undefined'
    ? Prisma.JsonNull
    : toPrismaJsonValue(value);
}

function toNullablePrismaDbJsonValue(
  value: unknown,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value === null || typeof value === 'undefined'
    ? Prisma.DbNull
    : toPrismaJsonValue(value);
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function mapUser(user: {
  id: string;
  email: string | null;
  name: string | null;
  status: UserStatus;
  blockedAt: Date | null;
  roles: { role: Role }[];
  createdAt: Date;
}): User {
  return {
    id: user.id,
    email: user.email ?? '',
    name: user.name ?? 'User',
    roles: mapRoles(user.roles),
    status: user.status,
    blockedAt: user.blockedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

function mapWallet(wallet: {
  userId: string;
  balanceBerries: Prisma.Decimal | number | string;
  holdBerries: Prisma.Decimal | number | string;
  updatedAt: Date;
}): Wallet {
  return {
    userId: wallet.userId,
    balanceBerries: readBerryValue(wallet.balanceBerries, 'Wallet.balanceBerries'),
    holdBerries: readBerryValue(wallet.holdBerries, 'Wallet.holdBerries'),
    updatedAt: wallet.updatedAt.toISOString(),
  };
}

function mapTopup(topup: {
  id: string;
  userId: string;
  amountMoneyMinor: number;
  moneyCurrency: string;
  berriesCredited: Prisma.Decimal | number | string;
  provider: string;
  providerPaymentId: string | null;
  rate: Prisma.Decimal | number | string;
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
    berriesCredited: readBerryValue(topup.berriesCredited, 'WalletTopup.berriesCredited'),
    rate: readNumber(topup.rate, 'WalletTopup.rate'),
    provider: topup.provider,
    providerPaymentId: topup.providerPaymentId ?? undefined,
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
  amountBerries: Prisma.Decimal | number | string;
  balanceAfter: Prisma.Decimal | number | string;
  holdAfter: Prisma.Decimal | number | string;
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
    amountBerries: readBerryValue(entry.amountBerries, 'WalletEntry.amountBerries'),
    balanceAfter: readBerryValue(entry.balanceAfter, 'WalletEntry.balanceAfter'),
    holdAfter: readBerryValue(entry.holdAfter, 'WalletEntry.holdAfter'),
    externalRef: entry.externalRef ?? undefined,
    metadata: (entry.metadata ?? undefined) as Record<string, unknown> | undefined,
    createdAt: entry.createdAt.toISOString(),
  };
}

function mapNotification(row: {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata: Prisma.JsonValue | null;
  readAt: Date | null;
  createdAt: Date;
}): NotificationRecord {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: (row.metadata ?? undefined) as Record<string, unknown> | undefined,
    read: Boolean(row.readAt),
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function requireWallet(
  wallet: { id: string; balanceBerries: Prisma.Decimal | number | string; holdBerries: Prisma.Decimal | number | string } | null,
  userId: string,
) {
  if (!wallet) {
    throw createError({ statusCode: 404, statusMessage: `Wallet not found for ${userId}` });
  }
  return wallet;
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

function parseWalletEntryReason(reason: string): WalletEntryReason {
  if ((Object.values(WalletEntryReason) as string[]).includes(reason)) {
    return reason as WalletEntryReason;
  }

  throw createError({ statusCode: 400, statusMessage: `Invalid wallet entry reason: ${reason}` });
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
  function checkSafe(n: number, name: string) {
    if (!isValidBerriesAmount(n) || !Number.isFinite(n)) {
      throw createError({ statusCode: 400, statusMessage: `${name} must be a berry amount with at most 2 decimal places` });
    }
    if (Math.abs(n) > MAX_BERRIES) throw createError({ statusCode: 400, statusMessage: `${name} exceeds allowed limits` });
  }

  const amountBerries = normalizeBerries(input.amountBerries);

  // validate inputs
  if (!isValidBerriesAmount(amountBerries) || amountBerries < 0) {
    throw createError({ statusCode: 400, statusMessage: 'amountBerries must be a non-negative value with at most 2 decimal places' });
  }

  checkSafe(wallet.balanceBerries, 'wallet.balanceBerries');
  checkSafe(wallet.holdBerries, 'wallet.holdBerries');

  if (input.type === 'HOLD') {
    if (compareBerries(wallet.balanceBerries, amountBerries) < 0) throw createError({ statusCode: 422, statusMessage: 'Insufficient balance' });
    wallet.balanceBerries = subtractBerries(wallet.balanceBerries, amountBerries);
    wallet.holdBerries = addBerries(wallet.holdBerries, amountBerries);
    checkSafe(wallet.balanceBerries, 'wallet.balanceBerries');
    checkSafe(wallet.holdBerries, 'wallet.holdBerries');
    return;
  }

  if (input.type === 'DEBIT') {
    if (compareBerries(wallet.balanceBerries, amountBerries) < 0) throw createError({ statusCode: 422, statusMessage: 'Insufficient balance' });
    wallet.balanceBerries = subtractBerries(wallet.balanceBerries, amountBerries);
    checkSafe(wallet.balanceBerries, 'wallet.balanceBerries');
    return;
  }

  if (input.type === 'RELEASE') {
    if (compareBerries(wallet.holdBerries, amountBerries) < 0) throw createError({ statusCode: 422, statusMessage: 'Insufficient hold balance' });
    wallet.holdBerries = subtractBerries(wallet.holdBerries, amountBerries);
    wallet.balanceBerries = addBerries(wallet.balanceBerries, amountBerries);
    checkSafe(wallet.balanceBerries, 'wallet.balanceBerries');
    checkSafe(wallet.holdBerries, 'wallet.holdBerries');
    return;
  }

  const isCredit = input.type === 'CREDIT' || input.type === 'REFUND';
  wallet.balanceBerries = isCredit
    ? addBerries(wallet.balanceBerries, amountBerries)
    : subtractBerries(wallet.balanceBerries, amountBerries);
  checkSafe(wallet.balanceBerries, 'wallet.balanceBerries');
}

async function createWalletEntryTx(
  tx: Prisma.TransactionClient,
  userId: string,
  input: PushWalletEntryInput,
): Promise<WalletEntry> {
  const [lockedWallet] = await tx.$queryRaw<Array<{
    id: string;
    balanceBerries: Prisma.Decimal | number | string;
    holdBerries: Prisma.Decimal | number | string;
  }>>(
    Prisma.sql`SELECT "id", "balanceBerries", "holdBerries" FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`,
  );
  const wallet = requireWallet(lockedWallet ?? null, userId);
  const normalizedInput = {
    ...input,
    amountBerries: readBerryValue(input.amountBerries, 'PushWalletEntryInput.amountBerries'),
  };

  const next = {
    balanceBerries: readBerryValue(wallet.balanceBerries, 'Wallet.balanceBerries'),
    holdBerries: readBerryValue(wallet.holdBerries, 'Wallet.holdBerries'),
  };
  applyWalletBalance(next, normalizedInput);

  // Final safety checks before persisting
  if (!isValidBerriesAmount(next.balanceBerries) || !Number.isFinite(next.balanceBerries)) {
    throw createError({ statusCode: 500, statusMessage: 'Internal: invalid balance computed' });
  }
  if (next.balanceBerries < 0) {
    throw createError({ statusCode: 422, statusMessage: 'Operation would result in negative balance' });
  }
  if (!isValidBerriesAmount(next.holdBerries) || !Number.isFinite(next.holdBerries)) {
    throw createError({ statusCode: 500, statusMessage: 'Internal: invalid hold balance computed' });
  }
  if (next.holdBerries < 0) {
    throw createError({ statusCode: 422, statusMessage: 'Operation would result in negative hold balance' });
  }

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
      reason: parseWalletEntryReason(input.reason),
      amountBerries: normalizedInput.amountBerries,
      balanceAfter: next.balanceBerries,
      holdAfter: next.holdBerries,
      externalRef: input.externalRef,
      metadata: toNullablePrismaJsonValue(input.metadata),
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
    const startBonus = normalizeBerries(input.startBonus);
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
            balanceBerries: startBonus,
            holdBerries: 0,
            entries:
              startBonus > 0
                ? {
                    create: {
                      type: WalletEntryType.CREDIT,
                      reason: 'REGISTRATION_BONUS',
                      amountBerries: startBonus,
                      balanceAfter: startBonus,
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

  listUsers: () => {
    const prisma = getPrismaClient();
    return prisma.user
      .findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        include: {
          roles: { select: { role: true } },
        },
      })
      .then((users) => users.map(mapUser));
  },

  blockUser: async (userId: string) => {
    const prisma = getPrismaClient();
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        status: UserStatus.BLOCKED,
        blockedAt: now(),
      },
      include: {
        roles: { select: { role: true } },
      },
    }).catch(() => null);

    return user ? mapUser(user) : null;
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
    const berriesCredited = convertMoneyMinorToBerries(input.amountMoneyMinor, input.rate);

    return prisma.walletTopup
      .create({
        data: {
          userId: input.userId,
          amountMoneyMinor: input.amountMoneyMinor,
          moneyCurrency: input.currency as 'RUB' | 'USD' | 'EUR',
          rate: input.rate,
          berriesCredited,
          provider: input.provider,
          idempotencyKey: input.idempotencyKey,
          status: 'CREATED',
        },
      })
      .catch(async (error) => {
        if (!isUniqueViolation(error)) {
          throw error;
        }

        const existing = await prisma.walletTopup.findFirst({
          where: {
            userId: input.userId,
            idempotencyKey: input.idempotencyKey,
          },
        });

        if (!existing) {
          throw error;
        }

        return existing;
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
      if (topup.status === 'FAILED' || topup.status === 'CANCELED') {
        throw createError({ statusCode: 409, statusMessage: `Cannot commit ${topup.status.toLowerCase()} topup` });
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
        amountBerries: readBerryValue(topup.berriesCredited, 'WalletTopup.berriesCredited'),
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

  setTopupPaymentContext: (topupId, input) => {
    const prisma = getPrismaClient();
    return prisma.$transaction(async (tx) => {
      const topup = await tx.walletTopup.findUnique({ where: { id: topupId } });
      if (!topup) {
        throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
      }

      const nextStatus = (input.status ?? 'PENDING') as WalletTopup['status'];
      ensureTopupTransition(topup.status as WalletTopup['status'], nextStatus);

      const updated = await tx.walletTopup.update({
        where: { id: topupId },
        data: {
          provider: input.provider,
          providerPaymentId: input.providerPaymentId,
          status: nextStatus as 'CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED',
        },
      });

      return mapTopup(updated);
    });
  },

  updateTopupStatus: (topupId, status) => {
    const prisma = getPrismaClient();
    return prisma.$transaction(async (tx) => {
      const topup = await tx.walletTopup.findUnique({ where: { id: topupId } });
      if (!topup) {
        throw createError({ statusCode: 404, statusMessage: 'Topup not found' });
      }

      ensureTopupTransition(topup.status as WalletTopup['status'], status);
      const updated = await tx.walletTopup.update({
        where: { id: topupId },
        data: {
          status: status as 'CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED',
        },
      });

      return mapTopup(updated);
    });
  },

  listUserTopups: (userId, input) => {
    const prisma = getPrismaClient();
    return prisma.walletTopup
      .findMany({
        where: {
          userId,
          ...(input?.createdAfter
            ? {
                createdAt: {
                  gte: new Date(input.createdAfter),
                },
              }
            : {}),
          ...(input?.statuses?.length
            ? {
                status: {
                  in: input.statuses as ('CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED')[],
                },
              }
            : {}),
        },
        orderBy: {
          createdAt: 'desc',
        },
      })
      .then((rows) => rows.map(mapTopup));
  },

  sumUserTopupsAmountMoneyMinor: (userId, input) => {
    const prisma = getPrismaClient();
    return prisma.walletTopup
      .aggregate({
        where: {
          userId,
          createdAt: {
            gte: new Date(input.createdAfter),
            ...(input.createdBefore ? { lte: new Date(input.createdBefore) } : {}),
          },
          ...(input.statuses?.length
            ? {
                status: {
                  in: input.statuses as ('CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED')[],
                },
              }
            : {}),
        },
        _sum: {
          amountMoneyMinor: true,
        },
      })
      .then((result) => result._sum.amountMoneyMinor ?? 0);
  },

  listStaleTopups: (input) => {
    const prisma = getPrismaClient();
    return prisma.walletTopup
      .findMany({
        where: {
          createdAt: {
            lt: new Date(input.createdBefore),
          },
          status: {
            in: input.statuses as ('CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED')[],
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      })
      .then((rows) => rows.map(mapTopup));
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
          responseBody: toNullablePrismaJsonValue(record.response),
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
        update: {
          responseStatus: record.statusCode,
          responseBody: toNullablePrismaJsonValue(record.response),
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
        const discountBerries = coerceNumericValue(payload.discountBerries ?? 0);
        const active =
          gift.status === GiftCodeStatus.ACTIVE
          && isDateActive(gift.startsAt, gift.expiresAt)
          && (gift.maxUses <= 0 || gift.usesCount < gift.maxUses);

        return {
          code: gift.code,
          issuerId: gift.issuerId,
          discountBerries: Number.isFinite(discountBerries) ? Math.max(0, normalizeBerries(discountBerries)) : 0,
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
      const [promoCode, giftCode] = await Promise.all([
        input.appliedPromoCode
          ? tx.promoCode.findUnique({
              where: { code: input.appliedPromoCode },
              select: { id: true },
            })
          : Promise.resolve(null),
        input.appliedGiftCode
          ? tx.giftCode.findUnique({
              where: { code: input.appliedGiftCode },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);

      const spin = await tx.spin.create({
        data: {
          userId: input.userId,
          type: (input.type ?? 'MANUAL') as SpinType,
          status: SpinStatus.COMMITTED,
          oddsN: input.oddsN,
          priceBerries: normalizeBerries(input.finalPriceBerries),
          discountBerries: normalizeBerries(input.discountBerries ?? 0),
          commissionBerries: normalizeBerries(input.commissionBerries ?? 0),
          promoCodeId: promoCode?.id,
          giftCodeId: giftCode?.id,
          groupDrawId: input.groupDrawId,
          idempotencyKey: `spin_${randomUUID()}`,
          committedAt: now(),
        },
      });

      await tx.product.upsert({
        where: { id: input.winningItem.id },
        update: {
          title: input.winningItem.title,
          priceMinor: input.winningItem.priceMinor,
        },
        create: {
          id: input.winningItem.id,
          source: ProductSource.LOCAL,
          sellerId: input.userId,
          title: input.winningItem.title,
          priceMinor: input.winningItem.priceMinor,
          currency: CurrencyCode.RUB,
          stock: 1,
          status: ProductStatus.ACTIVE,
          version: 1,
        },
      });

      const normalizedItems =
        input.items && input.items.length > 0
          ? input.items
          : [
              {
                productId: input.winningItem.id,
                sellerId: input.winningItem.sellerId,
                source: input.winningItem.source,
                status: input.winningItem.status,
                version: input.winningItem.version,
                title: input.winningItem.title,
                priceMinor: input.winningItem.priceMinor,
                currency: 'RUB' as const,
                included: true,
                isWinner: true,
                orderIndex: 0,
              },
            ];

      const uniqueProducts = new Map(
        normalizedItems.map((item) => [
          item.productId,
          {
            productId: item.productId,
            sellerId: item.sellerId ?? input.winningItem.sellerId ?? input.userId,
            source: item.source ?? input.winningItem.source ?? "LOCAL",
            status: item.status ?? "ACTIVE",
            version: item.version ?? 1,
            title: item.title,
            priceMinor: item.priceMinor,
            currency: item.currency,
          },
        ]),
      );

      for (const product of uniqueProducts.values()) {
        await tx.product.upsert({
          where: { id: product.productId },
          update: {
            title: product.title,
            priceMinor: product.priceMinor,
            currency: product.currency as CurrencyCode,
            status: product.status as ProductStatus,
            version: product.version,
            deletedAt: null,
          },
          create: {
            id: product.productId,
            source: product.source as ProductSource,
            sellerId: product.sellerId,
            title: product.title,
            priceMinor: product.priceMinor,
            currency: product.currency as CurrencyCode,
            stock: 1,
            status: product.status as ProductStatus,
            version: product.version,
          },
        });
      }

      const spinItemsData = normalizedItems.map((item) => ({
        id: randomUUID(),
        spinId: spin.id,
        productId: item.productId,
        productVersion: 1,
        titleSnapshot: item.title,
        priceSnapshotMinor: item.priceMinor,
        currency: item.currency,
        included: item.included,
        isWinner: item.isWinner,
        orderIndex: item.orderIndex,
      }));

      await tx.spinItem.createMany({
        data: spinItemsData,
      });

      const winnerItemRecord = spinItemsData.find((item) => item.isWinner) ?? spinItemsData[0];

      await tx.spin.update({
        where: { id: spin.id },
        data: {
          winningItemId: winnerItemRecord?.id,
        },
      });

      return {
        id: spin.id,
        userId: input.userId,
        type: (input.type ?? 'MANUAL') as 'MANUAL' | 'GROUP',
        groupDrawId: input.groupDrawId,
        status: 'COMMITTED',
        oddsN: input.oddsN,
        finalPriceBerries: normalizeBerries(input.finalPriceBerries),
        discountBerries: normalizeBerries(input.discountBerries ?? 0),
        commissionBerries: normalizeBerries(input.commissionBerries ?? 0),
        appliedPromoCode: input.appliedPromoCode ?? null,
        appliedGiftCode: input.appliedGiftCode ?? null,
        winningItem: {
          id: input.winningItem.id,
          title: input.winningItem.title,
          priceMinor: input.winningItem.priceMinor,
          currency: input.winningItem.currency,
        },
        items: spinItemsData.map((item) => ({
          id: item.id,
          productId: item.productId,
          title: item.titleSnapshot,
          priceMinor: item.priceSnapshotMinor,
          currency: item.currency as 'RUB',
          included: item.included,
          isWinner: item.isWinner,
          orderIndex: item.orderIndex,
          createdAt: spin.createdAt.toISOString(),
        })),
        createdAt: spin.createdAt.toISOString(),
        committedAt: spin.committedAt?.toISOString() ?? spin.createdAt.toISOString(),
        failedAt: spin.failedAt?.toISOString() ?? null,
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
          promoCode: true,
          giftCode: true,
        },
      })
      .then((rows) =>
        rows.map((row) => ({
          id: row.id,
          userId: row.userId,
          type: row.type as 'MANUAL' | 'GROUP',
          groupDrawId: row.groupDrawId ?? undefined,
          status: row.status as 'COMMITTED',
          oddsN: row.oddsN,
          finalPriceBerries: readBerryValue(row.priceBerries, 'Spin.priceBerries'),
          discountBerries: readBerryValue(row.discountBerries, 'Spin.discountBerries'),
          commissionBerries: readBerryValue(row.commissionBerries, 'Spin.commissionBerries'),
          appliedPromoCode: row.promoCode?.code ?? null,
          appliedGiftCode: row.giftCode?.code ?? null,
          winningItem: {
            id: row.winningItem?.productId ?? 'unknown',
            title: row.winningItem?.titleSnapshot ?? 'Unknown item',
            priceMinor: row.winningItem?.priceSnapshotMinor ?? 0,
            currency: 'RUB' as const,
          },
          items: [],
          createdAt: row.createdAt.toISOString(),
          committedAt: row.committedAt?.toISOString() ?? null,
          failedAt: row.failedAt?.toISOString() ?? null,
        })),
      );
  },

  getSpinById: async (userId: string, spinId: string) => {
    const prisma = getPrismaClient();
    const row = await prisma.spin.findFirst({
      where: {
        id: spinId,
        userId,
      },
      include: {
        winningItem: true,
        promoCode: true,
        giftCode: true,
        items: {
          orderBy: {
            orderIndex: 'asc',
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      userId: row.userId,
      type: row.type as 'MANUAL' | 'GROUP',
      groupDrawId: row.groupDrawId ?? undefined,
      status: row.status as 'COMMITTED',
      oddsN: row.oddsN,
      finalPriceBerries: readBerryValue(row.priceBerries, 'Spin.priceBerries'),
      discountBerries: readBerryValue(row.discountBerries, 'Spin.discountBerries'),
      commissionBerries: readBerryValue(row.commissionBerries, 'Spin.commissionBerries'),
      appliedPromoCode: row.promoCode?.code ?? null,
      appliedGiftCode: row.giftCode?.code ?? null,
      winningItem: {
        id: row.winningItem?.productId ?? 'unknown',
        title: row.winningItem?.titleSnapshot ?? 'Unknown item',
        priceMinor: row.winningItem?.priceSnapshotMinor ?? 0,
        currency: 'RUB',
      },
      items: row.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        title: item.titleSnapshot,
        priceMinor: item.priceSnapshotMinor,
        currency: item.currency as 'RUB',
        included: item.included,
        isWinner: item.isWinner,
        orderIndex: item.orderIndex,
        createdAt: item.createdAt.toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
      committedAt: row.committedAt?.toISOString() ?? null,
      failedAt: row.failedAt?.toISOString() ?? null,
    };
  },

  createNotification: async (input: CreateNotificationInput) => {
    const prisma = getPrismaClient();
    const row = await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        metadata: toNullablePrismaJsonValue(input.metadata),
      },
    });
    return mapNotification(row);
  },

  listNotifications: async (userId: string, options) => {
    const prisma = getPrismaClient();
    const rows = await prisma.notification.findMany({
      where: {
        userId,
        ...(options?.unreadOnly ? { readAt: null } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit && options.limit > 0 ? options.limit : 20,
      skip: options?.offset && options.offset > 0 ? options.offset : 0,
    });
    return rows.map(mapNotification);
  },

  markNotificationAsRead: async (userId: string, notificationId: string) => {
    const prisma = getPrismaClient();
    const row = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!row) {
      return null;
    }
    if (row.readAt) {
      return mapNotification(row);
    }
    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
    return mapNotification(updated);
  },

  markAllNotificationsAsRead: async (userId: string) => {
    const prisma = getPrismaClient();
    const result = await prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });
    return result.count;
  },

  getUnreadNotificationsCount: async (userId: string) => {
    const prisma = getPrismaClient();
    return prisma.notification.count({
      where: {
        userId,
        readAt: null,
      },
    });
  },

  getNotificationsCount: async (userId: string, options) => {
    const prisma = getPrismaClient();
    return prisma.notification.count({
      where: {
        userId,
        ...(options?.unreadOnly ? { readAt: null } : {}),
      },
    });
  },

  createAuditLog: async (input: CreateAuditLogInput) => {
    const prisma = getPrismaClient();
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        diff: toNullablePrismaDbJsonValue(input.diff),
        ip: input.ip ?? null,
        requestId: input.requestId ?? null,
      },
    });
  },
};
