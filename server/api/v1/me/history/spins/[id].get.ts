import { createError } from 'h3';
import { requireUser } from '~~/server/lib/m1-auth';
import { getUserSpinById } from '~~/server/lib/m1-spin';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const spinId = getRouterParam(event, 'id');

  if (!spinId) {
    throw createError({ statusCode: 400, statusMessage: 'Spin id is required' });
  }

  const spin = await getUserSpinById(repository, user.id, spinId);
  if (!spin) {
    throw createError({ statusCode: 404, statusMessage: 'Spin not found' });
  }

  return { spin };
});
