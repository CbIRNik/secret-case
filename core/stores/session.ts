import { defineStore } from "pinia"
import type { UserDto, WalletDto } from "~~/core/contracts/api"
import { mapTopupApiError } from "~~/core/errors/user-facing"
import { useNotificationsStore } from "./notifications"
import { refreshNotificationsAfterAction } from "./notifications-actions"
import { getCoreApi, makeIdempotencyKey } from "./shared"

export const useSessionStore = defineStore("session", () => {
  const api = getCoreApi()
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
      await api.auth.logout()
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
