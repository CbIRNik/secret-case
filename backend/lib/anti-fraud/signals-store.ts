import { getPrismaClient } from '~~/backend/lib/persistence/prisma-client';
import { getRedis } from '~~/backend/lib/redis';
import type { Prisma } from '@prisma/client';
import type { AntiFraudAction, AntiFraudLogEvent } from './contract';

interface MemoryVelocityWindow {
  values: number[];
}

interface MemoryAntiFraudState {
  velocity: Map<string, MemoryVelocityWindow>;
  deviceSeen: Map<string, Set<string>>;
  events: AntiFraudLogEvent[];
}

declare global {
  // eslint-disable-next-line no-var
  var __sbMemoryAntiFraudState: MemoryAntiFraudState | undefined;
}

const memoryState: MemoryAntiFraudState = globalThis.__sbMemoryAntiFraudState ?? {
  velocity: new Map<string, MemoryVelocityWindow>(),
  deviceSeen: new Map<string, Set<string>>(),
  events: [],
};

globalThis.__sbMemoryAntiFraudState = memoryState;

const redisReady = () => {
  try {
    const redis = getRedis();
    return redis.status === 'ready' ? redis : null;
  } catch {
    return null;
  }
};

const velocityKey = (action: AntiFraudAction, userId: string) => `af:velocity:${action}:${userId}`;
const deviceKey = (userId: string) => `af:devices:${userId}:${new Date().toISOString().slice(0, 10)}`;

export async function recordVelocityAndCount(input: {
  action: AntiFraudAction;
  userId: string;
  windowMs: number;
}): Promise<number> {
  const now = Date.now();
  const from = now - input.windowMs;
  const redis = redisReady();

  if (redis) {
    const key = velocityKey(input.action, input.userId);
    const member = `${now}:${Math.random().toString(36).slice(2, 8)}`;
    await redis.zadd(key, now, member);
    await redis.zremrangebyscore(key, 0, from);
    await redis.expire(key, Math.max(60, Math.ceil(input.windowMs / 1000)));
    return redis.zcard(key);
  }

  const key = velocityKey(input.action, input.userId);
  const current = memoryState.velocity.get(key)?.values ?? [];
  const normalized = current.filter((value) => value >= from);
  normalized.push(now);
  memoryState.velocity.set(key, { values: normalized });
  return normalized.length;
}

export async function recordDeviceAndCount(userId: string, fingerprint: string): Promise<number> {
  const redis = redisReady();

  if (redis) {
    const key = deviceKey(userId);
    await redis.sadd(key, fingerprint);
    await redis.expire(key, 60 * 60 * 24 * 2);
    return redis.scard(key);
  }

  const key = deviceKey(userId);
  const devices = memoryState.deviceSeen.get(key) ?? new Set<string>();
  devices.add(fingerprint);
  memoryState.deviceSeen.set(key, devices);
  return devices.size;
}

export async function logAntiFraudEvent(event: AntiFraudLogEvent, usePrisma: boolean): Promise<void> {
  if (usePrisma) {
    try {
      const prisma = getPrismaClient();
      await prisma.antiFraudEvent.create({
        data: {
          userId: event.userId,
          action: event.action,
          allowed: event.allowed,
          reason: event.reason,
          riskScore: event.riskScore,
          signals: event.signals as unknown as Prisma.InputJsonValue,
          ipAddress: event.ipAddress,
          country: event.country,
          deviceFingerprint: event.deviceFingerprint,
          createdAt: new Date(event.createdAt),
        },
      });
      return;
    } catch {
      // Fall back to memory storage when Prisma is unavailable.
    }
  }

  memoryState.events.unshift(event);
  if (memoryState.events.length > 500) {
    memoryState.events.length = 500;
  }
}

export async function getAverageTopupAmountMinor(userId: string, usePrisma: boolean): Promise<number | null> {
  if (usePrisma) {
    try {
      const prisma = getPrismaClient();
      const rows = await prisma.antiFraudEvent.findMany({
        where: { userId, action: 'WALLET_TOPUP' },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      const amounts = rows
        .map((item) => {
          if (!Array.isArray(item.signals)) return null;
          const amountSignal = item.signals.find((signal) => {
            if (typeof signal !== 'object' || signal === null || !('code' in signal)) {
              return false;
            }
            return (signal as { code?: unknown }).code === 'topup_amount';
          });

          if (typeof amountSignal !== 'object' || amountSignal === null || !('metadata' in amountSignal)) {
            return null;
          }

          const metadata = (amountSignal as { metadata?: unknown }).metadata;
          if (typeof metadata !== 'object' || metadata === null || !('amountMinor' in metadata)) {
            return null;
          }

          const value = (metadata as { amountMinor?: unknown }).amountMinor;
          return typeof value === 'number' ? value : null;
        })
        .filter((amount): amount is number => typeof amount === 'number' && amount > 0);

      if (amounts.length > 0) {
        return Math.floor(amounts.reduce((acc, value) => acc + value, 0) / amounts.length);
      }
    } catch {
      // fallback below
    }
  }

  const amounts = memoryState.events
    .filter((item) => item.userId === userId && item.action === 'WALLET_TOPUP' && typeof item.topupAmountMinor === 'number')
    .slice(0, 20)
    .map((item) => item.topupAmountMinor as number)
    .filter((amount) => Number.isFinite(amount) && amount > 0);

  if (amounts.length === 0) {
    return null;
  }

  return Math.floor(amounts.reduce((acc, value) => acc + value, 0) / amounts.length);
}

export async function listRecentSignals(input: {
  limit: number;
  usePrisma: boolean;
  manualReviewThreshold: number;
}) {
  if (input.usePrisma) {
    try {
      const prisma = getPrismaClient();
      return prisma.antiFraudEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: input.limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              status: true,
              blockedAt: true,
            },
          },
        },
      });
    } catch {
      // fallback below
    }
  }

  return memoryState.events.slice(0, input.limit).map((item) => ({
    id: `${item.createdAt}:${item.userId}:${item.action}`,
    userId: item.userId,
    action: item.action,
    allowed: item.allowed,
    reason: item.reason,
    riskScore: item.riskScore,
    signals: item.signals,
    ipAddress: item.ipAddress ?? null,
    country: item.country ?? null,
    deviceFingerprint: item.deviceFingerprint ?? null,
    createdAt: new Date(item.createdAt),
    user: null,
  }));
}

export async function listManualReviewSignals(input: {
  limit: number;
  usePrisma: boolean;
  manualReviewThreshold: number;
}) {
  const recent = await listRecentSignals({
    limit: input.limit * 5,
    usePrisma: input.usePrisma,
    manualReviewThreshold: input.manualReviewThreshold,
  });

  return recent
    .filter((item) => item.riskScore >= input.manualReviewThreshold)
    .slice(0, input.limit);
}

export async function getLatestRiskByUsers(userIds: string[], usePrisma: boolean) {
  const map = new Map<string, { riskScore: number; reason: string; createdAt: string }>();

  if (userIds.length === 0) {
    return map;
  }

  if (usePrisma) {
    try {
      const prisma = getPrismaClient();
      const rows = await prisma.antiFraudEvent.findMany({
        where: {
          userId: { in: userIds },
        },
        orderBy: { createdAt: 'desc' },
        take: userIds.length * 5,
      });

      for (const row of rows) {
        if (map.has(row.userId)) {
          continue;
        }
        map.set(row.userId, {
          riskScore: row.riskScore,
          reason: row.reason,
          createdAt: row.createdAt.toISOString(),
        });
      }

      return map;
    } catch {
      // fallback below
    }
  }

  for (const item of memoryState.events) {
    if (!userIds.includes(item.userId) || map.has(item.userId)) {
      continue;
    }

    map.set(item.userId, {
      riskScore: item.riskScore,
      reason: item.reason,
      createdAt: item.createdAt,
    });
  }

  return map;
}
