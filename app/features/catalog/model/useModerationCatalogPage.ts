export function useModerationCatalogPage() {
  const core = useCore();
  const moderationStore = core.stores.moderationCatalog();
  const rejectReasonById = ref<Record<string, string>>({});
  const { formatDualPriceMinor } = usePriceDisplay();
  const isHydrated = ref(false);

  async function onToggle(item: { id: string; status?: "ACTIVE" | "BLOCKED" }) {
    if (item.status === "BLOCKED") {
      await moderationStore.unblockProduct(item.id);
      return;
    }

    await moderationStore.blockProduct(item.id);
  }

  async function onApprove(requestId: string) {
    await moderationStore.approveChangeRequest(requestId);
    delete rejectReasonById.value[requestId];
  }

  async function onReject(requestId: string) {
    await moderationStore.rejectChangeRequest(
      requestId,
      rejectReasonById.value[requestId],
    );
    delete rejectReasonById.value[requestId];
  }

  function updateRejectReason(requestId: string, value: string | number) {
    rejectReasonById.value = {
      ...rejectReasonById.value,
      [requestId]: String(value),
    };
  }

  onMounted(() => {
    isHydrated.value = true;
    void moderationStore.refresh();
  });

  return {
    isHydrated,
    moderationStore,
    rejectReasonById,
    formatDualPriceMinor,
    onToggle,
    onApprove,
    onReject,
    updateRejectReason,
  };
}
