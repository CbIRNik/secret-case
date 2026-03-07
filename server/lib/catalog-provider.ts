import type { CatalogProduct } from './m1-catalog'

export interface CatalogProvider {
  listAll(): Promise<CatalogProduct[]>
  findByIds(ids: string[]): Promise<CatalogProduct[]>
  listSeller(sellerId: string): Promise<CatalogProduct[]>
  syncItems(items: CatalogProduct[]): Promise<void>
}
