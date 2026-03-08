import { createError, defineEventHandler, getCookie, getHeader, setCookie } from 'h3';
import type { H3Event } from 'h3';
import { randomUUID, timingSafeEqual } from 'node:crypto';

const csrfCookieName = 'sb_csrf';
const sessionCookieName = 'sb_session';
const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function sameOrigin(event: H3Event) {
  const originHeader = getHeader(event, 'origin') || getHeader(event, 'referer') || '';
  const requestHost = getHeader(event, 'host') || '';
  const requestProtocol = (getHeader(event, 'x-forwarded-proto') || 'http').toLowerCase();
  const requestOrigin = requestHost ? `${requestProtocol}://${requestHost}` : null;
  const candidateOrigin = parseOrigin(originHeader);
  if (!candidateOrigin || !requestOrigin) {
    return true;
  }
  return candidateOrigin === requestOrigin;
}

function hasBrowserOriginHeaders(event: H3Event) {
  return Boolean(getHeader(event, 'origin') || getHeader(event, 'referer'));
}

function validCsrfPair(cookieToken: string, headerToken: string) {
  const cookie = Buffer.from(cookieToken);
  const header = Buffer.from(headerToken);
  if (cookie.length !== header.length) {
    return false;
  }
  return timingSafeEqual(cookie, header);
}

export default defineEventHandler((event) => {
  const res = event.node.res;
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }

  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join('; '),
  );

  const method = (event.node.req.method || 'GET').toUpperCase();
  const csrfCookie = getCookie(event, csrfCookieName);
  const secure = process.env.NODE_ENV === 'production';

  if (!csrfCookie) {
    setCookie(event, csrfCookieName, randomUUID(), {
      httpOnly: false,
      sameSite: 'strict',
      secure,
      path: '/',
    });
  }

  if (!unsafeMethods.has(method)) {
    return;
  }

  if (!(event.node.req.url ?? '').startsWith('/api/')) {
    return;
  }

  const sessionCookie = getCookie(event, sessionCookieName);
  if (!sessionCookie) {
    return;
  }

  if (!hasBrowserOriginHeaders(event)) {
    return;
  }

  if (!sameOrigin(event)) {
    throw createError({ statusCode: 403, statusMessage: 'Cross-origin request blocked' });
  }

  const headerToken = (getHeader(event, 'x-csrf-token') || '') as string;
  if (!csrfCookie || !headerToken || !validCsrfPair(csrfCookie, headerToken)) {
    throw createError({ statusCode: 403, statusMessage: 'CSRF token validation failed' });
  }
});
