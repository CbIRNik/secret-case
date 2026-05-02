import { defineStore } from "pinia"
import type { ProductDto } from "~~/core/contracts/api"
import { getCoreApi } from "./shared"

export const useCatalogStore = defineStore("catalog", () => {
  const api = getCoreApi()
  const items = ref<ProductDto[]>([])
  const loading = ref(false)
  const errorText = ref<string | null>(null)

  async function refresh() {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.catalog.products()
      items.value = response.items
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      loading.value = false
    }
  }

  return {
    items,
    loading,
    errorText,
    refresh,
  }
})
