import { listCatalogProducts } from '~~/server/lib/m1-catalog';

export default defineEventHandler(() => {
  return {
    items: listCatalogProducts(),
  };
});
