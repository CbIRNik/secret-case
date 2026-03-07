import {
  findCatalogProductsByIds,
  listCatalogProducts,
  listSellerCatalogProducts,
  type CatalogProduct,
  type ProductSource,
} from "./m1-catalog"
import { mapWbToCatalog } from "./wb-mapper"
import { searchWbProducts } from "./wb-client"

export interface CatalogProvider {
  listAll(): Promise<CatalogProduct[]>
  findByIds(ids: string[]): Promise<CatalogProduct[]>
  listSeller(sellerId: string): Promise<CatalogProduct[]>
  search(query: string, sellerId: string): Promise<CatalogProduct[]>
}

class LocalCatalogProvider implements CatalogProvider {
  async listAll(): Promise<CatalogProduct[]> {
    return listCatalogProducts()
  }

  async findByIds(ids: string[]): Promise<CatalogProduct[]> {
    return findCatalogProductsByIds(ids)
  }

  async listSeller(sellerId: string): Promise<CatalogProduct[]> {
    return listSellerCatalogProducts(sellerId)
  }

  async search(query: string, sellerId: string): Promise<CatalogProduct[]> {
    const normalized = query.trim().toLowerCase()
    return listSellerCatalogProducts(sellerId).filter((item) =>
      item.title.toLowerCase().includes(normalized),
    )
  }
}

class WbCatalogProvider implements CatalogProvider {
  async listAll(): Promise<CatalogProduct[]> {
    return []
  }

  async findByIds(): Promise<CatalogProduct[]> {
    return []
  }

  async listSeller(): Promise<CatalogProduct[]> {
    return []
  }

  async search(query: string, sellerId: string): Promise<CatalogProduct[]> {
    const wbResults = await searchWbProducts(query)
    return wbResults.map((wbItem) =>
      mapWbToCatalog({
        wb: wbItem,
        sellerId,
      }),
    )
  }
}

class CatalogProviderDispatcher {
  private readonly providers: Record<ProductSource, CatalogProvider> = {
    LOCAL: new LocalCatalogProvider(),
    WB: new WbCatalogProvider(),
  }

  getProvider(source: ProductSource): CatalogProvider {
    return this.providers[source]
  }
}

export const catalogProviderDispatcher = new CatalogProviderDispatcher()
