import { requireUser } from '~~/server/lib/m1-auth';
import { getUserSpinHistory } from '~~/server/lib/m1-spin';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler((event) => {
  const repository = getPersistenceRepository(event);
  const user = requireUser(event);

  return {
    items: getUserSpinHistory(repository, user.id),
  };
});
