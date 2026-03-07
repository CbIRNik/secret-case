import { defineStore } from "pinia"
import {
  createMvpApi,
  type GiftCodeResponse,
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

  const user = ref<UserDto | null>(null)
  const wallet = ref<WalletDto | null>(null)
  const authError = ref<string | null>(null)
  const topupState = ref<"idle" | "creating" | "confirming" | "done">("idle")
  const initialized = ref(false)
  const loading = ref(false)
  const lastLoadedAt = ref(0)
  let refreshPromise: Promise<boolean> | null = null

  const isAuthenticated = computed(() => Boolean(user.value))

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
    if (!wallet.value) {
      throw new Error("User is not authenticated")
    }

    topupState.value = "creating"
    const idempotencyKey = makeIdempotencyKey("topup")
    const topup = await api.wallet.createTopup(
      { amountMoneyMinor, currency: "RUB" },
      idempotencyKey,
    )

    topupState.value = "confirming"
    await api.wallet.confirmTopup(topup.topup.id, `${idempotencyKey}_confirm`)
    topupState.value = "done"
    await refreshMe()
  }

  return {
    user,
    wallet,
    authError,
    topupState,
    isAuthenticated,
    initialized,
    loading,
    refreshMe,
    ensureSessionLoaded,
    ensureAuthenticated,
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
  const spinning = ref(false)
  const errorText = ref<string | null>(null)
  const spinResult = ref<{ itemTitle: string; oddsN: number } | null>(null)

  const selectedCount = computed(() => selectedIds.value.length)
  const activeIds = computed(() => 
    selectedIds.value.filter(id => !excludedIds.value.includes(id))
  )
  const activeCount = computed(() => activeIds.value.length)

  async function loadProducts() {
    const response = await api.catalog.products()
    products.value = response.items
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

    try {
      quote.value = await api.spins.quote({
        productIds: activeIds.value,
        promoCode: promoCode.value || undefined,
        giftCode: giftCode.value || undefined,
      })
    } catch (error) {
      errorText.value = (error as Error).message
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
    spinning,
    errorText,
    spinResult,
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

  async function createProduct(payload: { title: string; priceMinor: number }) {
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
    payload: { title?: string; priceMinor?: number },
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

  return {
    items,
    busy,
    errorText,
    refreshMine,
    createProduct,
    updateProduct,
  }
})

export const useModerationCatalogStore = defineStore(
  "moderationCatalog",
  () => {
    const api = createMvpApi(resolveApiFetcher())
    const items = ref<ProductDto[]>([])
    const busy = ref(false)
    const errorText = ref<string | null>(null)

    async function refresh() {
      busy.value = true
      errorText.value = null
      try {
        const response = await api.catalog.moderationProducts()
        items.value = response.items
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

    return {
      items,
      busy,
      errorText,
      refresh,
      blockProduct,
      unblockProduct,
    }
  },
)
