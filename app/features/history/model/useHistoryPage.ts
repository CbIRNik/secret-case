export function useHistoryPage() {
  const core = useCore();
  const historyStore = core.stores.spinHistory();
  const router = useRouter();

  let autoRefreshIntervalId: number | undefined;

  const refreshIfIdle = () => {
    if (!historyStore.loading) {
      void historyStore.refresh();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      refreshIfIdle();
    }
  };

  onMounted(() => {
    if (!historyStore.rows.length && !historyStore.loading) {
      void historyStore.refresh();
    }

    autoRefreshIntervalId = window.setInterval(refreshIfIdle, 15_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
  });

  onBeforeUnmount(() => {
    if (autoRefreshIntervalId) {
      window.clearInterval(autoRefreshIntervalId);
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  function goBack() {
    router.back();
  }

  return {
    historyStore,
    goBack,
  };
}
