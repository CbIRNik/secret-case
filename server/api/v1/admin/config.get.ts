import { getAdminConfig } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);
  const config = await getAdminConfig(event);
  return { config };
});
