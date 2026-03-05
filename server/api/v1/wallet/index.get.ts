import { requireUser } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler((event) => {
  const repository = getPersistenceRepository(event);
  const user = requireUser(event);
  return repository.getWallet(user.id);
});
