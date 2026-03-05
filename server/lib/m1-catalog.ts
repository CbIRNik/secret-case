export interface CatalogProduct {
  id: string;
  title: string;
  priceMinor: number;
  currency: 'RUB';
  status: 'ACTIVE' | 'BLOCKED';
}

const products: CatalogProduct[] = [
  { id: 'prd_1', title: 'Наушники Blaze', priceMinor: 500, currency: 'RUB', status: 'ACTIVE' },
  { id: 'prd_2', title: 'Смарт-часы Pulse', priceMinor: 700, currency: 'RUB', status: 'ACTIVE' },
  { id: 'prd_3', title: 'Пауэрбанк Volt', priceMinor: 300, currency: 'RUB', status: 'ACTIVE' },
  { id: 'prd_4', title: 'Клавиатура Aero', priceMinor: 900, currency: 'RUB', status: 'ACTIVE' },
];

export function listCatalogProducts(): CatalogProduct[] {
  return products.filter((p) => p.status === 'ACTIVE');
}

export function listCatalogProductsRaw(): CatalogProduct[] {
  return products.slice();
}

export function findCatalogProductsByIds(productIds: string[]): CatalogProduct[] {
  const idSet = new Set(productIds);
  return listCatalogProducts().filter((p) => idSet.has(p.id));
}

export function findCatalogProductsByIdsRaw(productIds: string[]): CatalogProduct[] {
  const idSet = new Set(productIds);
  return listCatalogProductsRaw().filter((p) => idSet.has(p.id));
}
