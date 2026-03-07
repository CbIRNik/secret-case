import type { CatalogProduct } from './m1-catalog'

export function mapWbToCatalog(wb: any): CatalogProduct {
  const now = new Date().toISOString()
  const priceMinor = typeof wb.priceMinor === 'number' ? wb.priceMinor : Number(wb.price) || 0
  return {
    id: `wb_${wb.id}`,
    sellerId: 'wb',
    title: String(wb.name ?? wb.title ?? 'WB product'),
    priceMinor,
    currency: 'RUB',
    status: 'ACTIVE',
    version: 1,
    createdAt: now,
    updatedAt: now,
  }
}
