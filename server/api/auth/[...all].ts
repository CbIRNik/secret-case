import { createError, defineEventHandler } from 'h3';
import { toNodeHandler } from 'better-auth/node';
import { getBetterAuth } from '~~/server/lib/better-auth';

export default defineEventHandler(async (event) => {
  const auth = getBetterAuth();
  if (!auth) {
    throw createError({ statusCode: 404, statusMessage: 'Auth provider is disabled' });
  }

  const handler = toNodeHandler(auth);
  await handler(event.node.req, event.node.res);
});
