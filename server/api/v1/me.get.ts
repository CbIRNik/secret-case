import { requireUser } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event);
  const user = await requireUser(event);
  const wallet = await repository.getWallet(user.id);

  return {
    user,
    wallet: {
      balanceBerries: wallet.balanceBerries,
      holdBerries: wallet.holdBerries,
      updatedAt: wallet.updatedAt,
    },
  };
});
