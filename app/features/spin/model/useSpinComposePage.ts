import { computed, onBeforeUnmount, ref, watch } from "vue";

type SpinToastResult = {
  itemTitle: string;
  oddsN: number;
};

type SpinButtonVariant = "primary" | "secondary";
type SpinAnimationVariant = "wheel" | "cards";

export async function useSpinComposePage() {
  const core = useCore();
  const spinStore = core.stores.spinComposer();
  const abStore = core.stores.abFlags();
  const isOnline = useOnline();
  const { t } = useI18n();
  const { pushToast } = useAppToast();

  let mobileSpinScrollTimeout: ReturnType<typeof setTimeout> | null = null;
  const lastAction = ref<"quote" | "spin" | null>(null);

  if (import.meta.client) {
    spinStore.restorePersistedState();
  }

  const spinTips = computed(() => [
    t("spin.tips.equalOdds"),
    t("spin.tips.moreItems"),
    t("spin.tips.codes"),
    t("spin.tips.exclude"),
    t("spin.tips.quote"),
  ]);

  const ctaVariant = computed(
    () =>
      abStore.getStringFlag(
        "spin_button_variant",
        "primary",
      ) as SpinButtonVariant,
  );
  const animationVariant = computed(
    () =>
      abStore.getStringFlag(
        "spin_animation_variant",
        "wheel",
      ) as SpinAnimationVariant,
  );

  function stabilizeMobileSpinScroll(anchorY: number) {
    if (!import.meta.client || window.innerWidth >= 1024) {
      return;
    }

    window.scrollTo({ top: anchorY, behavior: "auto" });
    requestAnimationFrame(() => {
      window.scrollTo({ top: anchorY, behavior: "auto" });
    });

    if (mobileSpinScrollTimeout) {
      clearTimeout(mobileSpinScrollTimeout);
    }

    mobileSpinScrollTimeout = setTimeout(() => {
      window.scrollTo({ top: anchorY, behavior: "auto" });
      mobileSpinScrollTimeout = null;
    }, 450);
  }

  async function handleRemove(selectionId: string) {
    await spinStore.removeFromSpin(selectionId);
  }

  async function handleExclude(selectionId: string) {
    await spinStore.excludeItem(selectionId);
  }

  async function handleInclude(selectionId: string) {
    await spinStore.includeItem(selectionId);
  }

  async function handleQuote() {
    if (!isOnline.value) {
      return;
    }

    lastAction.value = "quote";
    await spinStore.fetchQuote();
  }

  async function handleSpin(anchorY?: number) {
    if (!isOnline.value) {
      return;
    }

    const mobileScrollAnchor =
      typeof anchorY === "number"
        ? anchorY
        : import.meta.client
          ? window.scrollY
          : 0;

    lastAction.value = "spin";

    const spinToastPromise: Promise<SpinToastResult> = (async () => {
      await spinStore.submitSpin();
      if (!spinStore.spinResult) {
        throw new Error("spin-result-missing");
      }
      await new Promise((resolve) => setTimeout(resolve, 420));
      return spinStore.spinResult;
    })();

    pushToast({
      promise: spinToastPromise,
      loading: t("spin.spinning"),
      success: (result) => `${t("spin.resultTitle")} ${result.itemTitle}`,
      error: false,
    });

    stabilizeMobileSpinScroll(mobileScrollAnchor);
    await spinToastPromise.catch(() => undefined);
  }

  watch(
    () => spinStore.errorKey,
    (value) => {
      if (!value) {
        return;
      }

      if (
        value === "spin.errors.invalidPromo" ||
        value === "spin.errors.invalidGift" ||
        value === "spin.errors.invalidCode"
      ) {
        pushToast({
          title: t("spin.invalidCodeToast"),
          variant: "destructive",
        });
        spinStore.code = "";
        spinStore.errorKey = null;
        return;
      }

      pushToast({
        title: t("toast.requestFailed"),
        description: t(value),
        variant: "destructive",
      });
    },
  );

  watch(
    isOnline,
    (online, previousOnline) => {
      if (previousOnline === undefined || online === previousOnline) {
        return;
      }

      if (online) {
        pushToast({ title: t("toast.online") });
        if (lastAction.value === "quote") {
          void handleQuote();
        }
        return;
      }

      pushToast({
        title: t("toast.offline"),
        description: t("toast.offlineDesc"),
        variant: "destructive",
      });
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    if (mobileSpinScrollTimeout) {
      clearTimeout(mobileSpinScrollTimeout);
      mobileSpinScrollTimeout = null;
    }
  });

  await callOnce("spin-compose-bootstrap", async () => {
    await Promise.all([
      abStore.load(["spin_button_variant", "spin_animation_variant"]),
      spinStore.loadProducts(),
    ]);
  });

  return {
    animationVariant,
    ctaVariant,
    handleExclude,
    handleInclude,
    handleQuote,
    handleRemove,
    handleSpin,
    isOnline,
    spinStore,
    spinTips,
  };
}
