const LIVE_SYNC_INTERVAL_MS = 12_000

export function useRealtimeUiEvents() {
  const core = useCore()
  const route = useRoute()
  const sessionStore = core.stores.session()
  const notificationsStore = core.stores.notifications()
  const spinHistoryStore = core.stores.spinHistory()

  let syncTimerId: number | undefined
  const syncInFlight = ref(false)

  async function syncNow() {
    if (syncInFlight.value) {
      return
    }

    if (import.meta.client && document.visibilityState === "hidden") {
      return
    }

    syncInFlight.value = true
    try {
      const authenticated = await sessionStore.refreshMe(true)
      if (!authenticated) {
        notificationsStore.reset()
        stopSyncTimer()
        return
      }

      const tasks: Array<Promise<unknown>> = [
        notificationsStore.refresh({ unreadOnly: true, page: 1, pageSize: 20, updateItems: false }),
      ]

      if (route.path.startsWith("/profile/history") && !spinHistoryStore.loading) {
        tasks.push(spinHistoryStore.refresh())
      }

      await Promise.allSettled(tasks)
    } finally {
      syncInFlight.value = false
    }
  }

  function startSyncTimer() {
    if (!import.meta.client || syncTimerId || !sessionStore.user) {
      return
    }

    syncTimerId = window.setInterval(() => {
      void syncNow()
    }, LIVE_SYNC_INTERVAL_MS)
  }

  function stopSyncTimer() {
    if (!import.meta.client || syncTimerId === undefined) {
      return
    }

    window.clearInterval(syncTimerId)
    syncTimerId = undefined
  }

  function handleVisibilityOrFocus() {
    if (!import.meta.client) {
      return
    }

    if (document.visibilityState === "visible") {
      void syncNow()
    }
  }

  watch(
    () => sessionStore.user?.id,
    (userId) => {
      if (!import.meta.client) {
        return
      }

      if (!userId) {
        stopSyncTimer()
        notificationsStore.reset()
        return
      }

      startSyncTimer()
      void syncNow()
    },
    { immediate: true },
  )

  onMounted(() => {
    if (!import.meta.client) {
      return
    }

    document.addEventListener("visibilitychange", handleVisibilityOrFocus)
    window.addEventListener("focus", handleVisibilityOrFocus)

    startSyncTimer()
    void syncNow()
  })

  onBeforeUnmount(() => {
    if (!import.meta.client) {
      return
    }

    stopSyncTimer()
    document.removeEventListener("visibilitychange", handleVisibilityOrFocus)
    window.removeEventListener("focus", handleVisibilityOrFocus)
  })
}
