import { requireUser } from '~~/server/lib/m1-auth';
import { getUserSpinHistory } from '~~/server/lib/m1-spin';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);

  return {
    items: await getUserSpinHistory(repository, user.id),
  };
});
