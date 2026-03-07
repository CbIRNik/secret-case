import { randomUUID } from 'node:crypto';
import type { H3Event } from 'h3';
import { getRedisClient } from './redis';

interface LocalCacheEntry {
  value: string;
  expiresAt: number;
}

const localCache = new Map<string, LocalCacheEntry>();
const slidingWindowMemory = new Map<string, number[]>();

function prefixedKey(key: string) {
  return `sb:${key}`;
}

export async function getCacheValue<T>(event: H3Event, key: string): Promise<T | undefined> {
  const cacheKey = prefixedKey(key);
  const client = await getRedisClient(event);
  if (client) {
    const raw = await client.get(cacheKey);
    if (raw === null) {
      return undefined;
    }
    return JSON.parse(raw) as T;
  }

  const local = localCache.get(cacheKey);
  if (!local || local.expiresAt <= Date.now()) {
    localCache.delete(cacheKey);
    return undefined;
  }
  return JSON.parse(local.value) as T;
}

export async function setCacheValue(event: H3Event, key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const cacheKey = prefixedKey(key);
  const encoded = JSON.stringify(value);
  const client = await getRedisClient(event);
  if (client) {
    await client.set(cacheKey, encoded, 'EX', ttlSeconds);
    return;
  }

  localCache.set(cacheKey, {
    value: encoded,
    expiresAt: Date.now() + ttlSeconds * 1_000,
  });
}

export async function deleteCacheValue(event: H3Event, key: string): Promise<void> {
  const cacheKey = prefixedKey(key);
  const client = await getRedisClient(event);
  if (client) {
    await client.del(cacheKey);
  }
  localCache.delete(cacheKey);
}

export async function getOrSetCacheValue<T>(
  event: H3Event,
  key: string,
  ttlSeconds: number,
  resolver: () => Promise<T> | T,
): Promise<T> {
  const cached = await getCacheValue<T>(event, key);
  if (typeof cached !== 'undefined') {
    return cached;
  }

  const value = await resolver();
  await setCacheValue(event, key, value, ttlSeconds);
  return value;
}

function requestStore(event: H3Event): Map<string, unknown> {
  if (!event.context.__requestCache || !(event.context.__requestCache instanceof Map)) {
    event.context.__requestCache = new Map<string, unknown>();
  }
  return event.context.__requestCache as Map<string, unknown>;
}

export async function getOrSetRequestCache<T>(event: H3Event, key: string, resolver: () => Promise<T> | T): Promise<T> {
  const store = requestStore(event);
  if (store.has(key)) {
    return store.get(key) as T;
  }

  const value = await resolver();
  store.set(key, value);
  return value;
}

function consumeSlidingWindowMemory(key: string, windowMs: number, limit: number, nowMs: number): boolean {
  const list = slidingWindowMemory.get(key) ?? [];
  const threshold = nowMs - windowMs;
  const next = list.filter((ts) => ts > threshold);
  next.push(nowMs);
  slidingWindowMemory.set(key, next);
  return next.length <= limit;
}

export async function consumeSlidingWindowRateLimit(
  event: H3Event,
  key: string,
  windowMs: number,
  limit: number,
): Promise<boolean> {
  const nowMs = Date.now();
  const cacheKey = prefixedKey(`rl:${key}`);
  const client = await getRedisClient(event);
  if (!client) {
    return consumeSlidingWindowMemory(cacheKey, windowMs, limit, nowMs);
  }

  const minScore = nowMs - windowMs;
  const member = `${nowMs}:${randomUUID()}`;
  try {
    const tx = client.multi();
    tx.zremrangebyscore(cacheKey, 0, minScore);
    tx.zadd(cacheKey, nowMs, member);
    tx.zcount(cacheKey, minScore + 1, '+inf');
    tx.pexpire(cacheKey, windowMs);
    const result = await tx.exec();
    const count = Number(result?.[2]?.[1] ?? 0);
    return count <= limit;
  } catch {
    return consumeSlidingWindowMemory(cacheKey, windowMs, limit, nowMs);
  }
}
