import { defineStore } from "pinia"
import type { ProductDto } from "~~/core/contracts/api"
import { getCoreApi } from "./shared"

export const useSellerCatalogStore = defineStore("sellerCatalog", () => {
  const api = getCoreApi()
  const items = ref<ProductDto[]>([])
  const wbSearchItems = ref<ProductDto[]>([])
  const lastChangeRequestId = ref<string | null>(null)
  const busy = ref(false)
  const errorText = ref<string | null>(null)

  async function refreshMine() {
    busy.value = true
    errorText.value = null
    try {
      const response = await api.catalog.sellerProducts()
      items.value = response.items
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  async function createProduct(payload: {
    title: string
    priceMinor: number
    imageUrls?: string[]
  }) {
    busy.value = true
    errorText.value = null
    try {
      const response = await api.catalog.createProduct(payload)
      items.value = [response.item, ...items.value]
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  async function updateProduct(
    id: string,
    payload: { title?: string; priceMinor?: number; imageUrls?: string[] },
  ) {
    busy.value = true
    errorText.value = null
    try {
      const response = await api.catalog.updateProduct(id, payload)
      items.value = items.value.map((item) =>
        item.id === id ? response.item : item,
      )
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  async function submitChangeRequest(
    id: string,
    payload: { title?: string; priceMinor?: number },
  ) {
    busy.value = true
    errorText.value = null
    lastChangeRequestId.value = null
    try {
      const response = await api.catalog.createChangeRequest({
        productId: id,
        ...payload,
      })
      lastChangeRequestId.value = response.item.id
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  async function searchWb(query: string) {
    busy.value = true
    errorText.value = null
    try {
      const response = await api.catalog.wbSearch(query)
      wbSearchItems.value = response.items
    } catch (error) {
      errorText.value = (error as Error).message
      wbSearchItems.value = []
    } finally {
      busy.value = false
    }
  }

  async function addFromWb(wbProductId: string) {
    busy.value = true
    errorText.value = null
    try {
      const response = await api.catalog.wbAdd(wbProductId)
      const hasItem = items.value.some((item) => item.id === response.item.id)
      items.value = hasItem
        ? items.value.map((item) =>
            item.id === response.item.id ? response.item : item,
          )
        : [response.item, ...items.value]
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  async function syncWb() {
    busy.value = true
    errorText.value = null
    try {
      await api.catalog.wbSync()
      await refreshMine()
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      busy.value = false
    }
  }

  return {
    items,
    wbSearchItems,
    lastChangeRequestId,
    busy,
    errorText,
    refreshMine,
    createProduct,
    updateProduct,
    submitChangeRequest,
    searchWb,
    addFromWb,
    syncWb,
  }
})
