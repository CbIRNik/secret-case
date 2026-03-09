import { defineStore } from "pinia"
import {
  createMvpApi,
  type GiftCodeResponse,
  type GroupDrawDetailDto,
  type GroupDrawListItemDto,
  type NotificationDto,
  type ProductChangeRequestModerationDto,
  type ProductDto,
  type SpinHistoryRowDto,
  type SpinQuoteResponse,
  type UserDto,
  type WalletDto,
} from "~~/core/api"
import {
  mapGiftApiError,
  mapNotificationApiError,
  mapSpinApiError,
  mapTopupApiError,
  type SpinUserErrorKey,
} from "~~/core/errors/user-facing"
import { NOTIFICATIONS_DROPDOWN_PAGE_SIZE } from "~~/shared/config/notifications"

const makeIdempotencyKey = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100_000)}`
const resolveApiFetcher = () =>
  import.meta.server ? (useRequestFetch() as typeof $fetch) : $fetch

async function refreshNotificationsAfterAction() {
  await useNotificationsStore().refresh({
    unreadOnly: true,
    page: 1,
    pageSize: NOTIFICATIONS_DROPDOWN_PAGE_SIZE,
    updateItems: false,
    throwOnError: true,
  })
}

export const useSessionStore = defineStore("session", () => {
  const api = createMvpApi(resolveApiFetcher())
  const runtimeConfig = useRuntimeConfig()
  const SESSION_CACHE_TTL_MS = 30_000
  const UNAUTH_CACHE_TTL_MS = 2_000
  type TopupState =
    | "idle"
    | "creating"
    | "awaiting_redirect"
    | "redirecting"
    | "confirming"
    | "processing"
    | "done"
    | "failed"
    | "canceled"

  const user = ref<UserDto | null>(null)
  const wallet = ref<WalletDto | null>(null)
  const authError = ref<string | null>(null)
  const topupState = ref<TopupState>("idle")
  const topupError = ref<string | null>(null)
  const topupProvider = ref<string | null>(null)
  const activeTopupId = ref<string | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const logoutLoading = ref(false)
  const lastLoadedAt = ref(0)
  let refreshPromise: Promise<boolean> | null = null

  const isAuthenticated = computed(() => Boolean(user.value))
  const topupBusy = computed(() =>
    [
      "creating",
      "awaiting_redirect",
      "redirecting",
      "confirming",
      "processing",
    ].includes(topupState.value),
  )

  function normalizePaymentStatus(status?: string | null) {
    if (!status) {
      return "unknown"
    }

    return status.toLowerCase().replace(/[\s-]/g, "_")
  }

  async function confirmTopupFlow(topupId: string) {
    topupState.value = "confirming"
    const response = await api.wallet.confirmTopup(
      topupId,
      makeIdempotencyKey("topup_confirm"),
    )
    wallet.value = response.wallet
    topupProvider.value = response.topup.provider ?? topupProvider.value
    lastLoadedAt.value = Date.now()
    await refreshNotificationsAfterAction()
    topupState.value = "done"
    topupError.value = null
    return response
  }

  async function startTopupFlow(amountMoneyRubles: number) {
    if (!wallet.value) {
      throw new Error("User is not authenticated")
    }

    const normalizedRubles = Number.isFinite(amountMoneyRubles)
      ? Math.max(0, Math.round(amountMoneyRubles))
      : 0
    const amountMoneyMinor = normalizedRubles * 100

    topupError.value = null
    topupProvider.value = null
    topupState.value = "creating"
    const idempotencyKey = makeIdempotencyKey("topup")

    try {
      const response = await api.wallet.createTopup(
        { amountMoneyMinor, currency: "RUB" },
        idempotencyKey,
      )

      const topupId = response.topup.id
      activeTopupId.value = topupId
      const provider =
        response.paymentIntent?.provider ?? response.topup.provider ?? null
      const creditedBerries = response.topup.berriesCredited
      topupProvider.value = provider
      const paymentStatus = normalizePaymentStatus(
        response.paymentIntent?.status ?? response.topup.status,
      )

      if (response.paymentIntent?.redirectUrl) {
        topupState.value = "awaiting_redirect"
        return {
          action: "redirect" as const,
          topupId,
          provider,
          redirectUrl: response.paymentIntent.redirectUrl,
          creditedBerries,
        }
      }

      if (
        paymentStatus === "requires_confirmation" ||
        paymentStatus === "requires_action" ||
        paymentStatus === "created" ||
        paymentStatus === "pending" ||
        paymentStatus === "unknown"
      ) {
        if (provider === "mock") {
          const confirmed = await confirmTopupFlow(topupId)
          return {
            action: "confirmed" as const,
            topupId,
            provider,
            creditedBerries: confirmed.topup.berriesCredited,
          }
        }
        topupState.value = "processing"
        return { action: "pending" as const, topupId, provider, creditedBerries }
      }

      if (paymentStatus === "succeeded") {
        topupState.value = "confirming"
        await Promise.all([refreshMe(true), refreshNotificationsAfterAction()])
        topupState.value = "done"
        return { action: "completed" as const, topupId, provider, creditedBerries }
      }

      if (paymentStatus === "failed") {
        topupState.value = "failed"
        return { action: "failed" as const, topupId, provider, creditedBerries }
      }

      if (paymentStatus === "canceled") {
        topupState.value = "canceled"
        return { action: "canceled" as const, topupId, provider, creditedBerries }
      }

      topupState.value = "processing"
      return { action: "pending" as const, topupId, provider, creditedBerries }
    } catch (error) {
      topupState.value = "failed"
      topupError.value = mapTopupApiError(error)
      throw error
    }
  }

  async function handleTopupReturn(params: {
    topupId?: string
    paymentStatus?: string | null
    provider?: string | null
  }) {
    const topupId = params.topupId?.trim()
    if (!topupId) {
      return false
    }

    activeTopupId.value = topupId
    topupProvider.value = params.provider ?? topupProvider.value
    topupError.value = null

    const paymentStatus = normalizePaymentStatus(params.paymentStatus)
    if (paymentStatus === "failed") {
      topupState.value = "failed"
      return { handled: true as const, status: "failed" as const }
    }

    if (paymentStatus === "canceled") {
      topupState.value = "canceled"
      return { handled: true as const, status: "canceled" as const }
    }

    if (paymentStatus === "succeeded") {
      topupState.value = "confirming"
      const [, , topupStatus] = await Promise.all([
        refreshMe(true),
        refreshNotificationsAfterAction(),
        api.wallet.getTopup(topupId),
      ])
      topupState.value = "done"
      return {
        handled: true as const,
        status: "done" as const,
        creditedBerries: topupStatus.topup.berriesCredited,
      }
    }

    if ((params.provider ?? topupProvider.value) === "mock") {
      const confirmed = await confirmTopupFlow(topupId)
      return {
        handled: true as const,
        status: "done" as const,
        creditedBerries: confirmed.topup.berriesCredited,
      }
    }

    topupState.value = "processing"
    return { handled: true as const, status: "processing" as const }
  }

  function markTopupRedirecting() {
    topupState.value = "redirecting"
  }

  async function refreshMe(force = false) {
    if (!force && refreshPromise) {
      return refreshPromise
    }

    loading.value = true
    refreshPromise = (async () => {
      try {
        const response = await api.auth.me()
        user.value = response.user
        wallet.value = response.wallet
        authError.value = null
        initialized.value = true
        lastLoadedAt.value = Date.now()
        return true
      } catch {
        user.value = null
        wallet.value = null
        authError.value = "Not authenticated"
        initialized.value = true
        lastLoadedAt.value = Date.now()
        return false
      } finally {
        loading.value = false
        refreshPromise = null
      }
    })()

    return refreshPromise
  }

  async function ensureSessionLoaded(force = false) {
    const ttl = isAuthenticated.value
      ? SESSION_CACHE_TTL_MS
      : UNAUTH_CACHE_TTL_MS
    const isFresh = initialized.value && Date.now() - lastLoadedAt.value < ttl
    if (!force && isFresh) {
      return isAuthenticated.value
    }

    return refreshMe(force)
  }

  async function ensureAuthenticated() {
    const session = await api.auth.session()
    if (!session.authenticated) {
      user.value = null
      wallet.value = null
      return false
    }

    return refreshMe()
  }

  function clearSessionState() {
    user.value = null
    wallet.value = null
    authError.value = null
    topupState.value = "idle"
    topupError.value = null
    topupProvider.value = null
    activeTopupId.value = null
    initialized.value = true
    lastLoadedAt.value = Date.now()
    useNotificationsStore().reset()
    if (import.meta.client) {
      clearNuxtData()
    }
  }

  async function logout() {
    if (logoutLoading.value) {
      return false
    }

    logoutLoading.value = true
    try {
      const authProvider = runtimeConfig.public.authProvider
      if (authProvider === "better-auth") {
        try {
          const response = await fetch("/api/auth/sign-out", {
            method: "POST",
            credentials: "include",
          })
          if (!response.ok) {
            if (response.status === 404 || response.status === 405) {
              await $fetch("/api/auth/sign-out", { method: "GET" })
            } else {
              throw new Error(`Sign out failed with status ${response.status}`)
            }
          }
        } catch (error) {
          const status =
            (error as { status?: number; statusCode?: number }).status ??
            (error as { status?: number; statusCode?: number }).statusCode
          if (status !== 404 && status !== 405) {
            throw error
          }
          await $fetch("/api/auth/sign-out", { method: "GET" })
        }
      } else {
        await api.auth.logout()
      }
      return true
    } finally {
      clearSessionState()
      logoutLoading.value = false
    }
  }

  async function mockTopup(amountMoneyRubles: number) {
    return startTopupFlow(amountMoneyRubles)
  }

  return {
    user,
    wallet,
    authError,
    topupState,
    topupBusy,
    topupError,
    topupProvider,
    activeTopupId,
    isAuthenticated,
    initialized,
    loading,
    logoutLoading,
    refreshMe,
    ensureSessionLoaded,
    ensureAuthenticated,
    clearSessionState,
    logout,
    startTopupFlow,
    handleTopupReturn,
    markTopupRedirecting,
    mockTopup,
  }
})

const SPIN_COMPOSER_MAX_ITEMS = 20
const SPIN_COMPOSER_SESSION_KEY = "spin-composer-state:v1"

type SpinSelectedItem = {
  id: string
  productId: string
}

type SpinComposerSessionState = {
  selectedItems: SpinSelectedItem[]
  excludedIds: string[]
  code: string
}

function normalizeSpinSelection(ids: unknown): string[] {
  if (!Array.isArray(ids)) {
    return []
  }

  return ids
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .slice(0, SPIN_COMPOSER_MAX_ITEMS)
}

function normalizeSpinSelectionIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) {
    return []
  }

  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0))]
}

function createSpinSelectionItem(productId: string): SpinSelectedItem {
  return {
    id: `${productId}:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`,
    productId,
  }
}

function normalizeSpinSelectedItems(
  selectedItems: unknown,
  legacySelectedIds: unknown,
): SpinSelectedItem[] {
  if (Array.isArray(selectedItems)) {
    return selectedItems
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null
        }
        const candidate = item as Partial<SpinSelectedItem>
        if (
          typeof candidate.id !== "string" || candidate.id.trim().length === 0
          || typeof candidate.productId !== "string" || candidate.productId.trim().length === 0
        ) {
          return null
        }
        return {
          id: candidate.id,
          productId: candidate.productId,
        }
      })
      .filter((item): item is SpinSelectedItem => Boolean(item))
      .slice(0, SPIN_COMPOSER_MAX_ITEMS)
  }

  return normalizeSpinSelection(legacySelectedIds).map((productId) => createSpinSelectionItem(productId))
}

function readSpinComposerStorageValue() {
  if (!import.meta.client) {
    return null
  }

  return (
    window.localStorage.getItem(SPIN_COMPOSER_SESSION_KEY)
    ?? window.sessionStorage.getItem(SPIN_COMPOSER_SESSION_KEY)
  )
}

function readSpinComposerSessionState(): SpinComposerSessionState | null {
  if (!import.meta.client) {
    return null
  }

  const rawValue = readSpinComposerStorageValue()
  return parseSpinComposerSessionState(rawValue)
}

function parseSpinComposerSessionState(rawValue: string | null): SpinComposerSessionState | null {
  if (!rawValue) {
    return null
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<SpinComposerSessionState> & { selectedIds?: unknown }
    const hasStructuredSelections = Array.isArray(parsed.selectedItems)
    const selectedItems = normalizeSpinSelectedItems(parsed.selectedItems, parsed.selectedIds)
    const excludedRawIds = normalizeSpinSelectionIds(parsed.excludedIds)
    const excludedIds = hasStructuredSelections
      ? excludedRawIds.filter((id) => selectedItems.some((item) => item.id === id))
      : selectedItems
          .filter((item) => excludedRawIds.includes(item.productId))
          .map((item) => item.id)

    return {
      selectedItems,
      excludedIds,
      code: typeof parsed.code === "string" ? parsed.code : "",
    }
  } catch {
    return null
  }
}

export const useSpinComposerStore = defineStore("spinComposer", () => {
  const api = createMvpApi(resolveApiFetcher())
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
      return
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
      spinResult.value = {
        itemTitle: response.spin.winningItem.title,
        oddsN: response.spin.oddsN,
      }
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
    } catch (error: unknown) {
      errorKey.value = mapSpinApiError(error)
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

export const useSpinHistoryStore = defineStore("spinHistory", () => {
  const api = createMvpApi(resolveApiFetcher())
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

export const useGiftCodesStore = defineStore("giftCodes", () => {
  const api = createMvpApi(resolveApiFetcher())

  const createdGift = ref<GiftCodeResponse | null>(null)
  const redeemedGift = ref<GiftCodeResponse | null>(null)
  const giftError = ref<string | null>(null)
  const creating = ref(false)
  const redeeming = ref(false)

  async function createGift(payload: {
    maxUses: number
    discountBerries: number
    ttlHours?: number
  }) {
    creating.value = true
    giftError.value = null
    createdGift.value = null
    try {
      createdGift.value = await api.gifts.create(payload)
      return createdGift.value
    } catch (error) {
      giftError.value = mapGiftApiError(error)
      throw error
    } finally {
      creating.value = false
    }
  }

  async function redeemGift(code: string) {
    redeeming.value = true
    giftError.value = null
    redeemedGift.value = null
    try {
      redeemedGift.value = await api.gifts.redeem(
        code,
        makeIdempotencyKey("gift_redeem"),
      )
      await refreshNotificationsAfterAction()
      return redeemedGift.value
    } catch (error) {
      giftError.value = mapGiftApiError(error)
      throw error
    } finally {
      redeeming.value = false
    }
  }

  return {
    createdGift,
    redeemedGift,
    giftError,
    creating,
    redeeming,
    createGift,
    redeemGift,
  }
})

export const useAbFlagsStore = defineStore("abFlags", () => {
  const api = createMvpApi(resolveApiFetcher())
  const flags = ref<Record<string, unknown>>({})

  async function load(keys: string[]) {
    if (keys.length === 0) {
      return
    }

    const response = await api.ab.flags(keys)
    flags.value = {
      ...flags.value,
      ...response.flags,
    }
  }

  function getStringFlag(key: string, fallback: string) {
    const value = flags.value[key]
    return typeof value === "string" ? value : fallback
  }

  return {
    flags,
    load,
    getStringFlag,
  }
})

export const useGroupDrawStore = defineStore("groupDraws", () => {
  const api = createMvpApi(resolveApiFetcher())

  const items = ref<GroupDrawListItemDto[]>([])
  const current = ref<GroupDrawDetailDto | null>(null)
  const loading = ref(false)
  const joining = ref(false)
  const creating = ref(false)
  const errorText = ref<string | null>(null)

  async function refreshList(status?: string) {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.groupDraws.list({ status, limit: 50 })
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

export const useNotificationsStore = defineStore("notifications", () => {
  const api = createMvpApi(resolveApiFetcher())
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

export const useCatalogStore = defineStore("catalog", () => {
  const api = createMvpApi(resolveApiFetcher())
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

export const useSellerCatalogStore = defineStore("sellerCatalog", () => {
  const api = createMvpApi(resolveApiFetcher())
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

  async function createProduct(payload: { title: string; priceMinor: number; imageUrls?: string[] }) {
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

export const useModerationCatalogStore = defineStore(
  "moderationCatalog",
  () => {
    const api = createMvpApi(resolveApiFetcher())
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
