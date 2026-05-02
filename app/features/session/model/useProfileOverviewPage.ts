import { computed } from "vue";

function readQueryParam(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

export async function useProfileOverviewPage() {
  const core = useCore();
  const sessionStore = core.stores.session();
  const amount = ref(0);
  const route = useRoute();
  const router = useRouter();
  const runtimeConfig = useRuntimeConfig();
  const { t, te } = useI18n();
  const { pushToast } = useAppToast();
  const { formatBerries } = usePriceDisplay();

  const walletBerriesRate = computed(() => {
    const parsedRate = Number(runtimeConfig.public.walletBerriesRate);
    return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10;
  });
  const profileHighlights = computed(() => [
    {
      value: sessionStore.wallet ? formatBerries(sessionStore.wallet.balanceBerries, 2, 0) : "0",
      label: t("profile.overview.cards.balance"),
    },
    {
      value: sessionStore.wallet?.holdBerries ? formatBerries(sessionStore.wallet.holdBerries, 2, 0) : "0",
      label: t("profile.overview.cards.onHold"),
    },
    {
      value: amount.value > 0 ? amount.value.toLocaleString("ru-RU") : "0",
      label: t("profile.panel.topup.title"),
    },
  ]);

  function resetTopupAmount() {
    amount.value = 0;
  }

  function formatCreditedBerries(value?: number) {
    return formatBerries(value ?? 0, 2, 0);
  }

  function getTopupErrorToast(error: unknown) {
    if (error instanceof Error && te(error.message)) {
      return t(error.message);
    }

    if (sessionStore.topupError && te(sessionStore.topupError)) {
      return t(sessionStore.topupError);
    }

    return t("profile.panel.topup.errors.generic");
  }

  async function startTopup() {
    if (!sessionStore.wallet) {
      await sessionStore.ensureSessionLoaded(true);
    }

    if (!sessionStore.wallet) {
      return;
    }

    const roundedAmount = Number.isFinite(amount.value) ? Math.round(amount.value) : 0;
    const normalizedAmount = Math.max(0, roundedAmount);
    if (normalizedAmount < 1000) {
      return;
    }

    try {
      const estimatedCreditedBerries = normalizedAmount / walletBerriesRate.value;
      const topupPromise = sessionStore.startTopupFlow(normalizedAmount).then((result) => {
        if (result.action === "failed") {
          throw new Error("toast.topupFailed");
        }
        if (result.action === "canceled") {
          throw new Error("toast.topupCanceled");
        }
        return result;
      });

      pushToast({
        promise: topupPromise,
        loading: t("toast.topupLoading"),
        success: (result) => {
          if (result.action === "redirect") {
            return t("toast.topupRedirect");
          }
          if (result.action === "pending") {
            return t("toast.topupPending");
          }
          return t("toast.topupSuccess", {
            berries: formatCreditedBerries(result.creditedBerries ?? estimatedCreditedBerries),
          });
        },
        error: (error) => getTopupErrorToast(error),
      });

      const result = await topupPromise;
      if (result.action === "confirmed" || result.action === "completed") {
        resetTopupAmount();
      }

      if (result.action !== "redirect" || !result.redirectUrl || !import.meta.client) {
        return;
      }

      const callbackUrl = new URL("/profile", window.location.origin);
      callbackUrl.searchParams.set("topupId", result.topupId);
      if (result.provider) {
        callbackUrl.searchParams.set("provider", result.provider);
      }

      const redirectUrl = new URL(result.redirectUrl, window.location.origin);
      if (!redirectUrl.searchParams.has("returnTo")) {
        redirectUrl.searchParams.set("returnTo", callbackUrl.toString());
      }

      sessionStore.markTopupRedirecting();
      await navigateTo(redirectUrl.toString(), { external: true });
    } catch {
      // Error is already normalized and stored in sessionStore.topupError.
    }
  }

  async function processTopupReturnFromRoute() {
    const handled = await sessionStore.handleTopupReturn({
      topupId: readQueryParam(route.query.topupId),
      paymentStatus: readQueryParam(route.query.paymentStatus),
      provider: readQueryParam(route.query.provider),
    });
    if (!handled) {
      return;
    }

    if (handled.status === "done") {
      resetTopupAmount();
      pushToast({
        title: t("toast.topupSuccess", {
          berries: formatCreditedBerries(handled.creditedBerries),
        }),
      });
    } else if (handled.status === "failed") {
      pushToast({
        title: t("toast.topupFailed"),
        variant: "destructive",
      });
    } else if (handled.status === "canceled") {
      pushToast({
        title: t("toast.topupCanceled"),
        variant: "destructive",
      });
    }

    const query = { ...route.query };
    delete query.topupId;
    delete query.paymentStatus;
    delete query.provider;
    await router.replace({ query });
  }

  await callOnce("profile-session-bootstrap", async () => {
    await sessionStore.ensureSessionLoaded(true);
  });

  await callOnce("profile-topup-return", async () => {
    await processTopupReturnFromRoute();
  });

  return {
    amount,
    profileHighlights,
    router,
    sessionStore,
    startTopup,
    t,
  };
}
