import { defineStore } from "pinia"
import type { ProductChangeRequestModerationDto, ProductDto } from "~~/core/contracts/api"
import { getCoreApi } from "./shared"

export const useModerationCatalogStore = defineStore(
  "moderationCatalog",
  () => {
    const api = getCoreApi()
    const items = ref<ProductDto[]>([])
    const changeRequests = ref<ProductChangeRequestModerationDto[]>([])
    const busy = ref(false)
    const errorText = ref<string | null>(null)

    async function refresh() {
      busy.value = true
      errorText.value = null
      try {
        const [productsResponse, requestsResponse] = await Promise.all([
          api.catalog.moderationProducts(),
          api.catalog.moderationChangeRequests(),
        ])
        items.value = productsResponse.items
        changeRequests.value = requestsResponse.items
      } catch (error) {
        errorText.value = (error as Error).message
      } finally {
        busy.value = false
      }
    }

    async function blockProduct(id: string) {
      busy.value = true
      errorText.value = null
      try {
        const response = await api.catalog.blockProduct(id)
        items.value = items.value.map((item) =>
          item.id === id ? response.item : item,
        )
      } catch (error) {
        errorText.value = (error as Error).message
      } finally {
        busy.value = false
      }
    }

    async function unblockProduct(id: string) {
      busy.value = true
      errorText.value = null
      try {
        const response = await api.catalog.unblockProduct(id)
        items.value = items.value.map((item) =>
          item.id === id ? response.item : item,
        )
      } catch (error) {
        errorText.value = (error as Error).message
      } finally {
        busy.value = false
      }
    }

    async function approveChangeRequest(id: string) {
      busy.value = true
      errorText.value = null
      try {
        const response = await api.catalog.approveChangeRequest(id)
        items.value = items.value.map((item) =>
          item.id === response.product.id ? response.product : item,
        )
        changeRequests.value = changeRequests.value.filter((item) => item.id !== id)
      } catch (error) {
        errorText.value = (error as Error).message
      } finally {
        busy.value = false
      }
    }

    async function rejectChangeRequest(id: string, reason?: string) {
      busy.value = true
      errorText.value = null
      try {
        await api.catalog.rejectChangeRequest(id, { reason })
        changeRequests.value = changeRequests.value.filter((item) => item.id !== id)
      } catch (error) {
        errorText.value = (error as Error).message
      } finally {
        busy.value = false
      }
    }

    return {
      items,
      changeRequests,
      busy,
      errorText,
      refresh,
      blockProduct,
      unblockProduct,
      approveChangeRequest,
      rejectChangeRequest,
    }
  },
)
