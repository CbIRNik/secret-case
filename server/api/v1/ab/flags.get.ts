import { createError, getQuery } from 'h3';
import { getCurrentUser } from '~~/server/lib/m1-auth';
import { getAbFlagsAdapter } from '~~/server/lib/ab';

function parseKeys(value: unknown) {
  if (typeof value !== 'string') {
    return [];
  }

  return value
    .split(',')
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const keys = parseKeys(query.keys);
  if (keys.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'keys query parameter is required' });
  }

  const adapter = getAbFlagsAdapter(event);
  const user = await getCurrentUser(event);
  const flags = await adapter.getFlags({
    userId: user?.id ?? null,
    keys,
  });

  return {
    flags,
  };
});
