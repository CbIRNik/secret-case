import { requireUser } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler((event) => {
  const repository = getPersistenceRepository(event);
  const user = requireUser(event);
  const wallet = repository.getWallet(user.id);

  return {
    user,
    wallet: {
      balanceBerries: wallet.balanceBerries,
      holdBerries: wallet.holdBerries,
      updatedAt: wallet.updatedAt,
    },
  };
});
