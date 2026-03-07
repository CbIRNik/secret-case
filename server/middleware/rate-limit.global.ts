import { createError, defineEventHandler } from 'h3';
import type { H3Event } from 'h3';
import { getCurrentUser } from '~~/server/lib/m1-auth';
import { consumeSlidingWindowRateLimit } from '~~/server/lib/cache';

const oneMinuteMs = 60_000;
const mutationMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getRequestIp(event: H3Event) {
  const forwarded = event.node.req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }

  return event.node.req.socket.remoteAddress ?? 'unknown';
}

export default defineEventHandler(async (event) => {
  const path = event.node.req.url ?? '/';
  if (!path.startsWith('/api/')) {
    return;
  }

  const config = useRuntimeConfig(event);
  const globalLimit = Number(config.mvp.globalRateLimit ?? 100);
  const mutationLimit = Number(config.mvp.mutationRateLimit ?? 20);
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
