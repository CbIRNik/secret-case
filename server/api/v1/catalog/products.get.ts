import { listCatalogProducts } from '~~/server/lib/m1-catalog';
import { getOrSetCacheValue } from '~~/server/lib/cache';

export default defineEventHandler(async (event) => {
  return getOrSetCacheValue(event, 'catalog:products:active', 60, async () => {
    return {
      items: listCatalogProducts(),
    };
  });
});
