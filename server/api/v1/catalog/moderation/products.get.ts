import { requireModeratorRole } from '~~/server/lib/m1-auth';
import { listCatalogProductsRaw } from '~~/server/lib/m1-catalog';

export default defineEventHandler(async (event) => {
  await requireModeratorRole(event);
  return {
    items: listCatalogProductsRaw(),
  };
});
