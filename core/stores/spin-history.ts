import { defineStore } from "pinia"
import type { SpinHistoryRowDto } from "~~/core/contracts/api"
import { getCoreApi } from "./shared"

export const useSpinHistoryStore = defineStore("spinHistory", () => {
  const api = getCoreApi()
  const rows = ref<SpinHistoryRowDto[]>([])
  const page = ref(1)
  const pageSize = ref(10)
  const total = ref(0)
  const hasMore = ref(false)
  const loading = ref(false)

  function prepend(row: SpinHistoryRowDto) {
    const existingIndex = rows.value.findIndex((current) => current.id === row.id)
    if (existingIndex >= 0) {
      rows.value.splice(existingIndex, 1)
    } else {
      total.value += 1
    }

    rows.value = [row, ...rows.value]

    const maxVisibleRows = Math.max(page.value, 1) * pageSize.value
    if (rows.value.length > maxVisibleRows) {
      rows.value = rows.value.slice(0, maxVisibleRows)
    }

    hasMore.value = rows.value.length < total.value
  }

  async function refresh() {
    loading.value = true
    page.value = 1
    const response = await api.spins.history({
      page: page.value,
      pageSize: pageSize.value,
    })
    rows.value = response.items
    total.value = response.meta.total
    hasMore.value = response.meta.hasMore
    loading.value = false
  }

  async function loadMore() {
    if (!hasMore.value || loading.value) {
      return
    }

    loading.value = true
    const nextPage = page.value + 1
    const response = await api.spins.history({
      page: nextPage,
      pageSize: pageSize.value,
    })
    rows.value = [...rows.value, ...response.items]
    page.value = nextPage
    total.value = response.meta.total
    hasMore.value = response.meta.hasMore
    loading.value = false
  }

  return {
    rows,
    page,
    pageSize,
    total,
    hasMore,
    loading,
    prepend,
    refresh,
    loadMore,
  }
})
