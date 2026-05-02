import { defineStore } from "pinia"
import type { NotificationDto } from "~~/core/contracts/api"
import { mapNotificationApiError } from "~~/core/errors/user-facing"
import { getCoreApi } from "./shared"

export const useNotificationsStore = defineStore("notifications", () => {
  const api = getCoreApi()
  const items = ref<NotificationDto[]>([])
  const unreadPreviewItems = ref<NotificationDto[]>([])
  const unreadCount = ref(0)
  const total = ref(0)
  const loading = ref(false)
  const markAllLoading = ref(false)
  const errorText = ref<string | null>(null)
  const lastItemsRefreshToken = ref(0)

  async function refresh(options?: {
    unreadOnly?: boolean
    page?: number
    pageSize?: number
    limit?: number
    updateItems?: boolean
    throwOnError?: boolean
  }) {
    const updateItems = options?.updateItems ?? true
    const page = options?.page ?? 1
    const pageSize = options?.pageSize ?? options?.limit ?? 20
    const requestToken = updateItems ? ++lastItemsRefreshToken.value : null

    if (updateItems) {
      loading.value = true
      errorText.value = null
    }
    try {
      const response = await api.notifications.list({
        unreadOnly: options?.unreadOnly,
        page,
        pageSize,
      })

      unreadCount.value = response.unreadCount
      if (options?.unreadOnly) {
        unreadPreviewItems.value = response.items
      }
      if (updateItems) {
        if (requestToken !== lastItemsRefreshToken.value) {
          return
        }
        items.value = response.items
        total.value = Number.isFinite(response.total) ? response.total : response.items.length
        errorText.value = null
      }
    } catch (error) {
      if (updateItems && requestToken !== lastItemsRefreshToken.value) {
        return
      }
      errorText.value = (error as Error).message
      if (options?.throwOnError) {
        throw error
      }
    } finally {
      if (updateItems && requestToken === lastItemsRefreshToken.value) {
        loading.value = false
      }
    }
  }

  async function markRead(id: string) {
    try {
      await api.notifications.markRead(id)
      items.value = items.value.map((item) =>
        item.id === id ? { ...item, read: true, readAt: new Date().toISOString() } : item,
      )
      unreadPreviewItems.value = unreadPreviewItems.value.map((item) =>
        item.id === id ? { ...item, read: true, readAt: new Date().toISOString() } : item,
      ).filter((item) => !item.read)
      unreadCount.value = Math.max(0, unreadCount.value - 1)
      errorText.value = null
    } catch (error) {
      const errorKey = mapNotificationApiError(error)
      errorText.value = errorKey
      throw new Error(errorKey)
    }
  }

  async function markAllRead() {
    markAllLoading.value = true
    errorText.value = null
    try {
      const response = await api.notifications.markAllRead()
      if (response.updatedCount > 0) {
        const now = new Date().toISOString()
        items.value = items.value.map((item) =>
          item.read ? item : { ...item, read: true, readAt: now },
        )
        unreadPreviewItems.value = []
      }
      unreadCount.value = 0
    } catch (error) {
      errorText.value = (error as Error).message
      throw error
    } finally {
      markAllLoading.value = false
    }
  }

  function reset() {
    items.value = []
    unreadPreviewItems.value = []
    unreadCount.value = 0
    total.value = 0
    loading.value = false
    markAllLoading.value = false
    errorText.value = null
  }

  return {
    items,
    unreadPreviewItems,
    unreadCount,
    total,
    loading,
    markAllLoading,
    errorText,
    refresh,
    markRead,
    markAllRead,
    reset,
  }
})
