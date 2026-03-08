import { createError, defineEventHandler } from 'h3';
import type { H3Event } from 'h3';
import { getCurrentUser } from '~~/server/lib/m1-auth';
import { consumeSlidingWindowRateLimit } from '~~/server/lib/cache';

const oneMinuteMs = 60_000;
const minimumGlobalLimitPerMinute = 300;
const minimumMutationLimitPerMinute = 80;
const mutationMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getRequestIp(event: H3Event) {
  const forwarded = event.node.req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() ?? 'unknown';
  }

  return event.node.req.socket.remoteAddress ?? 'unknown';
}

export default defineEventHandler(async (event) => {
  const path = event.node.req.url ?? '/';
  if (!path.startsWith('/api/')) {
    return;
  }

  const config = useRuntimeConfig(event);
  if (
    config.public.authProvider === 'mock'
    && path.startsWith('/api/v1/auth/mock-login')
  ) {
    return;
  }
  const configuredGlobalLimit = Number(config.mvp.globalRateLimit ?? 100);
  const configuredMutationLimit = Number(config.mvp.mutationRateLimit ?? 20);
  const globalLimit = Math.max(
    minimumGlobalLimitPerMinute,
    Number.isFinite(configuredGlobalLimit) ? configuredGlobalLimit : minimumGlobalLimitPerMinute,
  );
  const mutationLimit = Math.max(
    minimumMutationLimitPerMinute,
    Number.isFinite(configuredMutationLimit) ? configuredMutationLimit : minimumMutationLimitPerMinute,
  );
  const method = (event.node.req.method ?? 'GET').toUpperCase();

  const ipAllowed = await consumeSlidingWindowRateLimit(event, `api:ip:${getRequestIp(event)}`, oneMinuteMs, globalLimit);
  if (!ipAllowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many requests from this IP',
    });
  }

  if (!mutationMethods.has(method)) {
    return;
  }

  const user = await getCurrentUser(event);
  if (!user) {
    return;
  }

  const userAllowed = await consumeSlidingWindowRateLimit(
    event,
    `api:user:${user.id}:mutation`,
    oneMinuteMs,
    mutationLimit,
  );

  if (!userAllowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many mutation requests',
    });
  }
});
