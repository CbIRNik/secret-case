import { requireSellerRole } from '~~/server/lib/m1-auth';
import { listSellerCatalogProducts } from '~~/server/lib/m1-catalog';

export default defineEventHandler(async (event) => {
  const seller = await requireSellerRole(event);
  return {
    items: listSellerCatalogProducts(seller.id),
  };
});
