import { createError, defineEventHandler } from 'h3';
import { getBetterAuth } from '~~/server/lib/better-auth';

export default defineEventHandler(async (event) => {
  const auth = await getBetterAuth();
  if (!auth) {
    throw createError({ statusCode: 404, statusMessage: 'Auth provider is disabled' });
  }

  const { toNodeHandler } = await import('better-auth/node');
  const handler = toNodeHandler(auth.handler);
  await handler(event.node.req, event.node.res);
});
