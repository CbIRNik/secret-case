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

const makeIdempotencyKey = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100_000)}`
const resolveApiFetcher = () =>
  import.meta.server ? useRequestFetch() : $fetch

export const useSessionStore = defineStore("session", () => {
  const api = createMvpApi(resolveApiFetcher())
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
    topupState.value = "done"
    topupError.value = null
    lastLoadedAt.value = Date.now()
    return response
  }

  async function startTopupFlow(amountMoneyMinor: number) {
    if (!wallet.value) {
      throw new Error("User is not authenticated")
    }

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
          await confirmTopupFlow(topupId)
          return { action: "confirmed" as const, topupId, provider }
        }
        topupState.value = "processing"
        return { action: "pending" as const, topupId, provider }
      }

      if (paymentStatus === "succeeded") {
        topupState.value = "done"
        await refreshMe(true)
        return { action: "completed" as const, topupId, provider }
      }

      if (paymentStatus === "failed") {
        topupState.value = "failed"
        return { action: "failed" as const, topupId, provider }
      }

      if (paymentStatus === "canceled") {
        topupState.value = "canceled"
        return { action: "canceled" as const, topupId, provider }
      }

      topupState.value = "processing"
      return { action: "pending" as const, topupId, provider }
    } catch (error) {
      topupState.value = "failed"
      topupError.value = (error as Error).message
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
      return true
    }

    if (paymentStatus === "canceled") {
      topupState.value = "canceled"
      return true
    }

    if (paymentStatus === "succeeded") {
      topupState.value = "done"
      await refreshMe(true)
      return true
    }

    if ((params.provider ?? topupProvider.value) === "mock") {
      await confirmTopupFlow(topupId)
      return true
    }

    topupState.value = "processing"
    return true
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

  async function mockTopup(amountMoneyMinor: number) {
    return startTopupFlow(amountMoneyMinor)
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
    refreshMe,
    ensureSessionLoaded,
    ensureAuthenticated,
    startTopupFlow,
    handleTopupReturn,
    markTopupRedirecting,
    mockTopup,
  }
})

export const useSpinComposerStore = defineStore("spinComposer", () => {
  const api = createMvpApi(resolveApiFetcher())

  const products = ref<ProductDto[]>([])
  const selectedIds = ref<string[]>([])
  const excludedIds = ref<string[]>([])
  const promoCode = ref("")
  const giftCode = ref("")
  const quote = ref<SpinQuoteResponse | null>(null)
  const quoteLoading = ref(false)
  const spinning = ref(false)
  const errorText = ref<string | null>(null)
  const spinResult = ref<{ itemTitle: string; oddsN: number } | null>(null)
  const loading = ref(false)

  const selectedCount = computed(() => selectedIds.value.length)
  const activeIds = computed(() => 
    selectedIds.value.filter(id => !excludedIds.value.includes(id))
  )
  const activeCount = computed(() => activeIds.value.length)

  async function loadProducts() {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.catalog.products()
      products.value = response.items
    } catch (error) {
      // bubble up? keep products empty and set errorText for store consumer
      errorText.value = (error as Error).message
    } finally {
      loading.value = false
    }
  }

  function addToSpin(productId: string) {
    if (selectedIds.value.includes(productId)) {
      return
    }
    selectedIds.value.push(productId)
  }

  function removeFromSpin(productId: string) {
    selectedIds.value = selectedIds.value.filter(id => id !== productId)
    excludedIds.value = excludedIds.value.filter(id => id !== productId)
  }

  function excludeItem(productId: string) {
    if (!excludedIds.value.includes(productId)) {
      excludedIds.value.push(productId)
    }
  }

  function includeItem(productId: string) {
    excludedIds.value = excludedIds.value.filter(id => id !== productId)
  }

  async function fetchQuote() {
    errorText.value = null
    spinResult.value = null
    quote.value = null
    quoteLoading.value = true

    try {
      quote.value = await api.spins.quote({
        productIds: activeIds.value,
        promoCode: promoCode.value || undefined,
        giftCode: giftCode.value || undefined,
      })
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      quoteLoading.value = false
    }
  }

  async function submitSpin() {
    errorText.value = null
    spinResult.value = null

    if (!quote.value) {
      errorText.value = "Quote is required before spin"
      return
    }

    spinning.value = true
    try {
      const response = await api.spins.execute(
        {
          productIds: activeIds.value,
          promoCode: promoCode.value || undefined,
          giftCode: giftCode.value || undefined,
          quoteToken: quote.value.quoteToken,
        },
        makeIdempotencyKey("spin"),
      )
      spinResult.value = {
        itemTitle: response.spin.winningItem.title,
        oddsN: response.spin.oddsN,
      }
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      spinning.value = false
    }
  }

  return {
    products,
    selectedIds,
    excludedIds,
    promoCode,
    giftCode,
    quote,
    quoteLoading,
    spinning,
    errorText,
    spinResult,
    loading,
    selectedCount,
    activeIds,
    activeCount,
    loadProducts,
    addToSpin,
    removeFromSpin,
    excludeItem,
    includeItem,
    fetchQuote,
    submitSpin,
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
      giftError.value = (error as Error).message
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
      return redeemedGift.value
    } catch (error) {
      giftError.value = (error as Error).message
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
      errorText.value = (error as Error).message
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
      errorText.value = (error as Error).message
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
      errorText.value = (error as Error).message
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
      errorText.value = (error as Error).message
      throw error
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
  const unreadCount = ref(0)
  const loading = ref(false)
  const errorText = ref<string | null>(null)

  async function refresh(options?: { unreadOnly?: boolean; limit?: number }) {
    loading.value = true
    errorText.value = null
    try {
      const response = await api.notifications.list({
        unreadOnly: options?.unreadOnly,
        limit: options?.limit ?? 20,
      })
      items.value = response.items
      unreadCount.value = response.unreadCount
    } catch (error) {
      errorText.value = (error as Error).message
    } finally {
      loading.value = false
    }
  }

  async function markRead(id: string) {
    await api.notifications.markRead(id)
    items.value = items.value.map((item) =>
      item.id === id ? { ...item, read: true, readAt: new Date().toISOString() } : item,
    )
    unreadCount.value = Math.max(0, unreadCount.value - 1)
  }

  function reset() {
    items.value = []
    unreadCount.value = 0
    errorText.value = null
  }

  return {
    items,
    unreadCount,
    loading,
    errorText,
    refresh,
    markRead,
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
