export async function useHistoryDetailPage() {
  const route = useRoute();
  const { t, locale } = useI18n();
  const { formatBerries: formatDisplayBerries, formatDualPriceMinor } = usePriceDisplay();
  const core = useCore();

  const spinId = computed(() => String(route.params.id ?? ""));
  const currentPage = ref(1);
  const pageSize = 10;

  const { data, pending, error, refresh } = await useAsyncData(
    () => `spin-history-${spinId.value}`,
    () => core.api.spins.historyById(spinId.value),
  );

  const spin = computed(() => data.value?.spin ?? null);
  const composition = computed(() => spin.value?.items ?? []);
  const totalPages = computed(() => Math.max(1, Math.ceil(composition.value.length / pageSize)));
  const pagedComposition = computed(() => {
    const start = (currentPage.value - 1) * pageSize;
    return composition.value.slice(start, start + pageSize);
  });
  const basePriceBerries = computed(() => {
    if (!spin.value) {
      return 0;
    }

    return Math.max(
      0,
      spin.value.finalPriceBerries + spin.value.discountBerries - spin.value.commissionBerries,
    );
  });
  const oddsPercent = computed(() => {
    if (!spin.value?.oddsN) {
      return 0;
    }

    return Math.floor(100 / spin.value.oddsN);
  });

  function formatDate(dateString?: string | null) {
    if (!dateString) {
      return "—";
    }

    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(dateString));
  }

  function formatBerries(value: number) {
    return `${formatDisplayBerries(value, 2, 0)} ${t("history.berries")}`;
  }

  watch(composition, () => {
    currentPage.value = 1;
  });

  watch(totalPages, (value) => {
    if (currentPage.value > value) {
      currentPage.value = value;
    }
  });

  return {
    spinId,
    spin,
    pending,
    error,
    refresh,
    currentPage,
    pageSize,
    composition,
    pagedComposition,
    totalPages,
    basePriceBerries,
    oddsPercent,
    formatDate,
    formatBerries,
    formatDualPriceMinor,
  };
}
