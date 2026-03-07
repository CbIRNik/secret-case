import type { H3Event } from 'h3';
import Redis from 'ioredis';

const reconnectDelayMs = 30_000;

let redisClient: Redis | null = null;
let reconnectAfterTs = 0;

export interface RedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
}

function resolveRedisUrl(event?: H3Event): string {
  if (event) {
    const config = useRuntimeConfig(event);
    if (typeof config.mvp.redisUrl === 'string' && config.mvp.redisUrl.length > 0) {
      return config.mvp.redisUrl;
    }
  }
  return process.env.REDIS_URL ?? '';
}

function buildRedisClient(url: string): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 1_000,
    retryStrategy(times) {
      return Math.min(times * 250, 2_000);
    },
  });

  client.on('error', () => {
    reconnectAfterTs = Date.now() + reconnectDelayMs;
  });

  return client;
}

export function getRedisConnectionOptions(event?: H3Event): RedisConnectionOptions | null {
  const url = resolveRedisUrl(event);
  if (!url) {
    return null;
  }

  try {
    const parsed = new URL(url);
    const dbFromPath = parsed.pathname.replace('/', '').trim();
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 6379),
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      db: dbFromPath ? Number(dbFromPath) : undefined,
      tls: parsed.protocol === 'rediss:' ? {} : undefined,
    };
  } catch {
    return null;
  }
}

export async function getRedisClient(event?: H3Event): Promise<Redis | null> {
  if (Date.now() < reconnectAfterTs) {
    return null;
  }

  const url = resolveRedisUrl(event);
  if (!url) {
    return null;
  }

  if (!redisClient) {
    redisClient = buildRedisClient(url);
  }

  if (redisClient.status === 'wait') {
    try {
      await redisClient.connect();
    } catch {
      reconnectAfterTs = Date.now() + reconnectDelayMs;
      return null;
    }
  }

  if (redisClient.status !== 'ready' && redisClient.status !== 'connecting') {
    return null;
  }

  return redisClient;
}

export async function redisPing(event?: H3Event): Promise<boolean> {
  const client = await getRedisClient(event);
  if (!client) {
    return false;
  }

  try {
    return (await client.ping()) === 'PONG';
  } catch {
    reconnectAfterTs = Date.now() + reconnectDelayMs;
    return false;
  }
}

export function getRedis(event?: H3Event): Redis {
  const url = resolveRedisUrl(event);
  if (!url) {
    throw new Error('REDIS_URL is not configured');
  }

  if (!redisClient) {
    redisClient = buildRedisClient(url);
  }

  if (redisClient.status === 'wait') {
    redisClient.connect().catch(() => {
      reconnectAfterTs = Date.now() + reconnectDelayMs;
    });
  }

  return redisClient;
}
