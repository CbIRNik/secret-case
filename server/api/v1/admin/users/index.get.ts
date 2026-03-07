import { requireAnyRole } from '~~/server/lib/m1-auth';
import { getPersistenceRepository } from '~~/server/lib/persistence';
import { getLatestRiskByUsers } from '~~/server/lib/anti-fraud/signals-store';

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN']);

  const repository = getPersistenceRepository(event);
  const users = await repository.listUsers();
  const config = useRuntimeConfig(event);
  const usePrisma = (config.mvp.persistenceDriver as string) === 'prisma';

  const riskMap = await getLatestRiskByUsers(users.map((user) => user.id), usePrisma);

  return users.map((user) => {
    const risk = riskMap.get(user.id);
    return {
      ...user,
      riskScore: risk?.riskScore ?? 0,
      riskReason: risk?.reason ?? null,
      riskUpdatedAt: risk?.createdAt ?? null,
    };
  });
});
