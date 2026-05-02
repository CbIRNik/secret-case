import { defineStore } from "pinia"
import type { ProductDto, SpinQuoteResponse } from "~~/core/contracts/api"
import { mapSpinApiError, type SpinUserErrorKey } from "~~/core/errors/user-facing"
import { refreshNotificationsAfterAction } from "./notifications-actions"
import { useSessionStore } from "./session"
import {
  createSpinSelectionItem,
  parseSpinComposerSessionState,
  readSpinComposerSessionState,
  SPIN_COMPOSER_MAX_ITEMS,
  SPIN_COMPOSER_SESSION_KEY,
  type SpinComposerSessionState,
  type SpinSelectedItem,
} from "./spin-composer-session"
import { useSpinHistoryStore } from "./spin-history"
import { getCoreApi, makeIdempotencyKey } from "./shared"

export const useSpinComposerStore = defineStore("spinComposer", () => {
  const api = getCoreApi()
  const sessionStore = useSessionStore()

  type SpinSessionWin = {
    id: string
    itemTitle: string
    oddsN: number
    wonAt: string
  }

  const products = ref<ProductDto[]>([])
  const selectedItems = ref<SpinSelectedItem[]>([])
  const excludedIds = ref<string[]>([])
  const code = ref("")
  const quote = ref<SpinQuoteResponse | null>(null)
  const quoteLoading = ref(false)
  const spinning = ref(false)
  const errorKey = ref<SpinUserErrorKey | null>(null)
  const spinResult = ref<{ itemTitle: string; oddsN: number } | null>(null)
  const spinSessionHistory = ref<SpinSessionWin[]>([])
  const loading = ref(false)
  const compositionSyncInFlight = ref(false)
  const sessionStateHydrated = ref(!import.meta.client)
  let compositionMutationSeq = 0
  let quoteRequestSeq = 0
  const rollbackSnapshots = ref<Record<string, {
    selectedItems: SpinSelectedItem[]
    excludedIds: string[]
    quote: SpinQuoteResponse | null
  }>>({})

  function restoreSessionState() {
    const restoredState = readSpinComposerSessionState()
    sessionStateHydrated.value = true
    if (!restoredState) {
      return
    }
    selectedItems.value = restoredState.selectedItems
    excludedIds.value = restoredState.excludedIds
    code.value = restoredState.code
  }

  function restorePersistedState() {
    restoreSessionState()
  }

  if (import.meta.client) {
    restoreSessionState()
    queueMicrotask(restoreSessionState)
    setTimeout(restoreSessionState, 0)
    setTimeout(restoreSessionState, 60)
  }

  function persistSessionState() {
    if (!import.meta.client || !sessionStateHydrated.value) {
      return
    }

    const payload: SpinComposerSessionState = {
      selectedItems: selectedItems.value.map((item) => ({ ...item })),
      excludedIds: excludedIds.value.filter((id) => selectedItems.value.some((item) => item.id === id)),
      code: code.value,
    }

    const serialized = JSON.stringify(payload)
    window.localStorage.setItem(SPIN_COMPOSER_SESSION_KEY, serialized)
    window.sessionStorage.setItem(SPIN_COMPOSER_SESSION_KEY, serialized)
  }

  function syncSessionStateFromStorage(serialized: string | null) {
    const restoredState = parseSpinComposerSessionState(serialized)
    if (!restoredState) {
      selectedItems.value = []
      excludedIds.value = []
      code.value = ""
      quote.value = null
      return
    }
    selectedItems.value = restoredState.selectedItems
    excludedIds.value = restoredState.excludedIds
    code.value = restoredState.code
    quote.value = null
    errorKey.value = null
  }

  if (import.meta.client) {
    const handleStorageSync = (event: StorageEvent) => {
      if (event.key !== SPIN_COMPOSER_SESSION_KEY) {
        return
      }
      if (event.storageArea !== window.localStorage && event.storageArea !== window.sessionStorage) {
        return
      }
      if (compositionSyncInFlight.value || spinning.value) {
        return
      }
      syncSessionStateFromStorage(event.newValue)
    }

    window.addEventListener("storage", handleStorageSync)
    onScopeDispose(() => {
      window.removeEventListener("storage", handleStorageSync)
    })
  }

  const selectedIds = computed(() => selectedItems.value.map((item) => item.productId))
  const selectedCount = computed(() => selectedItems.value.length)
  const activeItems = computed(() =>
    selectedItems.value.filter((item) => !excludedIds.value.includes(item.id))
  )
  const activeIds = computed(() => activeItems.value.map((item) => item.productId))
  const activeCount = computed(() => activeIds.value.length)
  const latestSpinHistoryItem = computed(() => {
    if (spinSessionHistory.value.length === 0) {
      return null
    }
    return spinSessionHistory.value[spinSessionHistory.value.length - 1]
  })
  const hasAutoQuoteInputs = computed(() => activeIds.value.length > 0)

  const debouncedAutoQuote = useDebounceFn(() => {
    if (!hasAutoQuoteInputs.value || spinning.value) {
      return
    }
    void fetchQuote()
  }, 450) as ReturnType<typeof useDebounceFn> & { cancel?: () => void }

  async function loadProducts() {
    if (import.meta.client && selectedItems.value.length === 0 && code.value.length === 0) {
      restoreSessionState()
    }
    loading.value = true
    errorKey.value = null
    try {
      const response = await api.catalog.products()
      products.value = response.items
    } catch (error: unknown) {
      errorKey.value = mapSpinApiError(error)
    } finally {
      loading.value = false
    }
  }

  function createRollbackSnapshot() {
    return {
      selectedItems: selectedItems.value.map((item) => ({ ...item })),
      excludedIds: [...excludedIds.value],
      quote: quote.value ? { ...quote.value, items: [...quote.value.items] } : null,
    }
  }

  function resolveSelectionId(selectionIdOrProductId: string): string | null {
    const selectedById = selectedItems.value.find((item) => item.id === selectionIdOrProductId)
    if (selectedById) {
      return selectedById.id
    }

    const selectedByProductId = selectedItems.value.find((item) => item.productId === selectionIdOrProductId)
    return selectedByProductId?.id ?? null
  }

  async function syncCompositionQuote() {
    debouncedAutoQuote.cancel?.()

    if (activeIds.value.length === 0) {
      quoteRequestSeq += 1
      quote.value = null
      quoteLoading.value = false
      return
    }

    const requestSeq = ++quoteRequestSeq
    const payload = {
      productIds: [...activeIds.value],
      code: code.value || undefined,
    }

    quoteLoading.value = true

    try {
      const nextQuote = await api.spins.quote(payload)
      if (requestSeq !== quoteRequestSeq) {
        return
      }
      quote.value = nextQuote
    } finally {
      if (requestSeq === quoteRequestSeq) {
        quoteLoading.value = false
      }
    }
  }

  async function runOptimisticCompositionMutation(
    kind: "add" | "remove" | "exclude" | "include",
    applyMutation: () => void,
  ) {
    errorKey.value = null
    const mutationId = `${kind}:${++compositionMutationSeq}`
    rollbackSnapshots.value[mutationId] = createRollbackSnapshot()
    compositionSyncInFlight.value = true

    applyMutation()
    persistSessionState()

    try {
      await syncCompositionQuote()
      return true
    } catch (error: unknown) {
      const rollback = rollbackSnapshots.value[mutationId]
      if (rollback) {
        selectedItems.value = rollback.selectedItems.map((item) => ({ ...item }))
        excludedIds.value = [...rollback.excludedIds]
        quote.value = rollback.quote ? { ...rollback.quote, items: [...rollback.quote.items] } : null
      }
      persistSessionState()
      errorKey.value = mapSpinApiError(error)
      return false
    } finally {
      quoteLoading.value = false
      compositionSyncInFlight.value = false
      delete rollbackSnapshots.value[mutationId]
    }
  }

  async function addToSpin(productId: string) {
    if (selectedItems.value.length >= SPIN_COMPOSER_MAX_ITEMS) {
      errorKey.value = "spin.errors.tooManyItems"
      return false
    }
    return runOptimisticCompositionMutation("add", () => {
      selectedItems.value.push(createSpinSelectionItem(productId))
    })
  }

  async function removeFromSpin(selectionIdOrProductId: string) {
    const selectionId = resolveSelectionId(selectionIdOrProductId)
    if (!selectionId) {
      return false
    }

    return runOptimisticCompositionMutation("remove", () => {
      selectedItems.value = selectedItems.value.filter((item) => item.id !== selectionId)
      excludedIds.value = excludedIds.value.filter((id) => id !== selectionId)
    })
  }

  async function excludeItem(selectionIdOrProductId: string) {
    const selectionId = resolveSelectionId(selectionIdOrProductId)
    if (!selectionId || excludedIds.value.includes(selectionId)) {
      return false
    }

    return runOptimisticCompositionMutation("exclude", () => {
      excludedIds.value.push(selectionId)
    })
  }

  async function includeItem(selectionIdOrProductId: string) {
    const selectionId = resolveSelectionId(selectionIdOrProductId)
    if (!selectionId || !excludedIds.value.includes(selectionId)) {
      return false
    }

    return runOptimisticCompositionMutation("include", () => {
      excludedIds.value = excludedIds.value.filter((id) => id !== selectionId)
    })
  }

  async function fetchQuote() {
    debouncedAutoQuote.cancel?.()

    if (activeIds.value.length === 0) {
      quoteRequestSeq += 1
      quote.value = null
      quoteLoading.value = false
      errorKey.value = null
      return
    }

    errorKey.value = null
    const requestSeq = ++quoteRequestSeq
    const payload = {
      productIds: [...activeIds.value],
      code: code.value || undefined,
    }

    quoteLoading.value = true

    try {
      const nextQuote = await api.spins.quote(payload)
      if (requestSeq !== quoteRequestSeq) {
        return
      }
      quote.value = nextQuote
    } catch (error: unknown) {
      if (requestSeq !== quoteRequestSeq) {
        return
      }
      errorKey.value = mapSpinApiError(error)
    } finally {
      if (requestSeq === quoteRequestSeq) {
        quoteLoading.value = false
      }
    }
  }

  async function submitSpin() {
    errorKey.value = null
    spinResult.value = null

    if (!quote.value) {
      errorKey.value = "spin.errors.invalidQuote"
      throw new Error("spin.errors.invalidQuote")
    }

    spinning.value = true
    try {
      const response = await api.spins.execute(
        {
          productIds: activeIds.value,
          code: code.value || undefined,
          quoteToken: quote.value.quoteToken,
        },
        makeIdempotencyKey("spin"),
      )
      const nextResult = {
        itemTitle: response.spin.winningItem.title,
        oddsN: response.spin.oddsN,
      }
      spinResult.value = nextResult
      spinSessionHistory.value.push({
        id: response.spin.id,
        itemTitle: response.spin.winningItem.title,
        oddsN: response.spin.oddsN,
        wonAt: response.spin.createdAt ?? new Date().toISOString(),
      })
      useSpinHistoryStore().prepend({
        id: response.spin.id,
        status: response.spin.status,
        winningItem: response.spin.winningItem,
        finalPriceBerries: response.spin.finalPriceBerries,
        oddsN: response.spin.oddsN,
        createdAt: response.spin.createdAt ?? new Date().toISOString(),
      })
      await Promise.allSettled([
        sessionStore.refreshMe(true),
        refreshNotificationsAfterAction(),
      ])
      return nextResult
    } catch (error: unknown) {
      errorKey.value = mapSpinApiError(error)
      throw error
    } finally {
      spinning.value = false
    }
  }

  function clearSpinHistory() {
    spinSessionHistory.value = []
    spinResult.value = null
  }

  watch(activeIds, () => {
    if (compositionSyncInFlight.value) {
      return
    }

    errorKey.value = null
    quote.value = null

    if (!hasAutoQuoteInputs.value) {
      quoteRequestSeq += 1
      quoteLoading.value = false
      debouncedAutoQuote.cancel?.()
      return
    }

    debouncedAutoQuote()
  })

  watch(code, (nextCode, prevCode) => {
    if (nextCode === prevCode) {
      return
    }
    errorKey.value = null

    if (!nextCode && hasAutoQuoteInputs.value) {
      debouncedAutoQuote()
    }
  })

  watch([selectedItems, excludedIds, code], () => {
    persistSessionState()
  }, { deep: true })

  return {
    products,
    selectedItems,
    selectedIds,
    excludedIds,
    code,
    quote,
    quoteLoading,
    spinning,
    errorKey,
    spinResult,
    spinSessionHistory,
    latestSpinHistoryItem,
    loading,
    selectedCount,
    activeIds,
    activeCount,
    loadProducts,
    addToSpin,
    removeFromSpin,
    excludeItem,
    includeItem,
    restorePersistedState,
    fetchQuote,
    submitSpin,
    clearSpinHistory,
  }
})
