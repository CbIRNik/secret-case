import { fetchWbProducts } from './wb-client'
import { mapWbToCatalog } from './wb-mapper'
import {
  findCatalogProductById,
  createCatalogProduct,
  updateCatalogProduct,
} from './m1-catalog'

export async function syncWbCatalog(): Promise<{ created:number, updated:number }>{
  const wbItems = await fetchWbProducts()
  let created = 0
  let updated = 0

  for (const wb of wbItems) {
    const item = mapWbToCatalog(wb)
    const existing = findCatalogProductById(item.id)
    if (!existing) {
      createCatalogProduct({
        id: item.id,
        sellerId: item.sellerId,
        title: item.title,
        priceMinor: item.priceMinor,
        currency: item.currency,
      })
      created++
    } else {
      const needUpdate = existing.title !== item.title || existing.priceMinor !== item.priceMinor
      if (needUpdate) {
        updateCatalogProduct({ id: item.id, title: item.title, priceMinor: item.priceMinor })
        updated++
      }
    }
  }

  return { created, updated }
}
