import { defineStore } from "pinia"
import type { GroupDrawDetailDto, GroupDrawListItemDto } from "~~/core/contracts/api"
import { mapNotificationApiError } from "~~/core/errors/user-facing"
import { getCoreApi, makeIdempotencyKey } from "./shared"

export const useGroupDrawStore = defineStore("groupDraws", () => {
  const api = getCoreApi()

  const items = ref<GroupDrawListItemDto[]>([])
  const current = ref<GroupDrawDetailDto | null>(null)
  const loading = ref(false)
  const joining = ref(false)
  const creating = ref(false)
  const errorText = ref<string | null>(null)

  async function refreshList(status?: GroupDrawListItemDto["status"]) {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.groupDraws.list({
        status,
        limit: 50,
      })
      items.value = response.items
    } catch (error) {
      errorText.value = mapNotificationApiError(error)
    } finally {
      loading.value = false
    }
  }

  async function loadById(id: string) {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.groupDraws.get(id)
      current.value = response.groupDraw
      return response.groupDraw
    } catch (error) {
      errorText.value = mapNotificationApiError(error)
      throw error
    } finally {
      loading.value = false
    }
  }

  async function create(payload: {
    title: string
    minParticipants: number
    maxParticipants?: number | null
    scheduledAt?: string | null
    underfillAction?: "EXTEND" | "CANCEL"
    items: Array<{ productId: string }>
  }) {
    creating.value = true
    errorText.value = null
    try {
      const response = await api.groupDraws.create(payload)
      current.value = response.groupDraw
      await refreshList()
      return response.groupDraw
    } catch (error) {
      errorText.value = mapNotificationApiError(error)
      throw error
    } finally {
      creating.value = false
    }
  }

  async function join(drawId: string) {
    joining.value = true
    errorText.value = null
    try {
      const response = await api.groupDraws.join(
        drawId,
        makeIdempotencyKey("group_draw_join"),
      )
      await loadById(drawId)
      return response.entry
    } catch (error) {
      const errorKey = mapNotificationApiError(error)
      errorText.value = errorKey
      throw new Error(errorKey)
    } finally {
      joining.value = false
    }
  }

  async function finalize(drawId: string) {
    errorText.value = null
    const response = await api.groupDraws.finalize(drawId)
    current.value = response.groupDraw
    await refreshList()
    return response.groupDraw
  }

  return {
    items,
    current,
    loading,
    joining,
    creating,
    errorText,
    refreshList,
    loadById,
    create,
    join,
    finalize,
  }
})
