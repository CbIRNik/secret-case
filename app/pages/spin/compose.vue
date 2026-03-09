<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, watch } from "vue";
import { Cherry, ArrowLeft } from "lucide-vue-next";
import { Button } from "~/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import SpinControls from "~~/app/features/spin/ui/SpinControls.vue";
import SpinProductsList from "~~/app/features/spin/ui/SpinProductsList.vue";

const core = useCore();
const spinStore = core.stores.spinComposer();
const abStore = core.stores.abFlags();
const router = useRouter();
const isOnline = useOnline();
const { t } = useI18n();
const { pushToast } = useAppToast();
const panelsRowRef = ref<HTMLElement | null>(null);
const leftPanelRef = ref<HTMLElement | null>(null);
const rightPanelHeight = ref<string | null>(null);
const desktopPanelWidth = ref<string | null>(null);
let leftPanelResizeObserver: ResizeObserver | null = null;
let syncHeightFrame: number | null = null;
let mobileSpinScrollTimeout: ReturnType<typeof setTimeout> | null = null;

function getControlsPanelElement() {
  return (
    leftPanelRef.value?.querySelector<HTMLElement>(
      '[data-testid="spin-controls-panel"]',
    ) ?? null
  );
}

if (import.meta.client) {
  spinStore.restorePersistedState();
}

definePageMeta({
  middleware: ["auth"],
});

const lastAction = ref<"quote" | "spin" | null>(null);

function syncPanelHeights() {
  if (!import.meta.client) {
    return;
  }
  if (window.innerWidth < 1024) {
    rightPanelHeight.value = null;
    return;
  }
  const controlsPanel = getControlsPanelElement();
  const leftPanel = leftPanelRef.value;
  if (!controlsPanel && !leftPanel) {
    return;
  }
  const measuredPanel = controlsPanel ?? leftPanel;
  if (!measuredPanel) {
    return;
  }
  rightPanelHeight.value = `${Math.ceil(
    measuredPanel.getBoundingClientRect().height,
  )}px`;
}

function schedulePanelHeightsSync() {
  if (!import.meta.client) {
    return;
  }
  if (syncHeightFrame !== null) {
    cancelAnimationFrame(syncHeightFrame);
  }
  syncHeightFrame = requestAnimationFrame(() => {
    syncHeightFrame = null;
    syncPanelHeights();
  });
}

function syncDesktopPanelWidth() {
  if (!import.meta.client || window.innerWidth < 1024) {
    desktopPanelWidth.value = null;
    return;
  }
  const panelsRow = panelsRowRef.value;
  if (!panelsRow) {
    return;
  }
  const rowRect = panelsRow.getBoundingClientRect();
  const gap = Number.parseFloat(window.getComputedStyle(panelsRow).columnGap) || 24;
  const nextPanelWidth = Math.floor((rowRect.width - gap) / 2);
  if (nextPanelWidth > 0) {
    desktopPanelWidth.value = `${nextPanelWidth}px`;
  }
}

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
  const spinToastPromise: Promise<{ itemTitle: string; oddsN: number }> =
    (async () => {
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
  (online, prev) => {
    if (prev === undefined || online === prev) {
      return;
    }

    if (online) {
      pushToast({ title: t("toast.online") });
      if (lastAction.value === "quote") {
        void handleQuote();
      }
    } else {
      pushToast({
        title: t("toast.offline"),
        description: t("toast.offlineDesc"),
        variant: "destructive",
      });
    }
  },
  { immediate: true },
);

await callOnce("spin-compose-bootstrap", async () => {
  await Promise.all([
    abStore.load(["spin_button_variant", "spin_animation_variant"]),
    spinStore.loadProducts(),
  ]);
});

onMounted(() => {
  spinStore.restorePersistedState();
  schedulePanelHeightsSync();
  void nextTick(() => {
    schedulePanelHeightsSync();
  });
  setTimeout(() => {
    schedulePanelHeightsSync();
  }, 0);
  setTimeout(() => {
    schedulePanelHeightsSync();
  }, 300);
  syncDesktopPanelWidth();
  leftPanelResizeObserver = new ResizeObserver(() => {
    schedulePanelHeightsSync();
  });
  if (leftPanelRef.value) {
    leftPanelResizeObserver.observe(leftPanelRef.value);
    const controlsPanel = getControlsPanelElement();
    if (controlsPanel) {
      leftPanelResizeObserver.observe(controlsPanel);
    }
  }
  window.addEventListener("resize", schedulePanelHeightsSync);
  window.addEventListener("resize", syncDesktopPanelWidth);
});

onBeforeUnmount(() => {
  if (syncHeightFrame !== null && import.meta.client) {
    cancelAnimationFrame(syncHeightFrame);
    syncHeightFrame = null;
  }
  if (mobileSpinScrollTimeout) {
    clearTimeout(mobileSpinScrollTimeout);
    mobileSpinScrollTimeout = null;
  }
  leftPanelResizeObserver?.disconnect();
  leftPanelResizeObserver = null;
  if (import.meta.client) {
    window.removeEventListener("resize", schedulePanelHeightsSync);
    window.removeEventListener("resize", syncDesktopPanelWidth);
  }
});

watch(
  () => [
    spinStore.quote,
    spinStore.spinResult,
    spinStore.spinning,
    spinStore.loading,
    spinStore.selectedCount,
    spinStore.excludedIds.length,
  ],
  async () => {
    await nextTick();
    schedulePanelHeightsSync();
  },
);
</script>

<template>
  <main
    class="spin-compose-main min-h-screen lg:flex lg:flex-col lg:overflow-hidden lg:pb-0"
  >
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div
        class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6"
      >
        <div class="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="h-8 w-8"
            @click="router.back()"
          >
            <ArrowLeft class="size-4" />
          </Button>
          <div>
            <h1 class="text-lg font-semibold">{{ t("seo.route.spin") }}</h1>
            <p class="text-xs text-muted-foreground">
              {{ t("seo.defaultDescription") }}
            </p>
          </div>
        </div>
        <div class="berry-badge">
          <Cherry class="size-4" />
          <span>{{ t("spin.equalOdds") }}</span>
        </div>
      </div>
    </div>

    <div
      class="mx-auto max-w-6xl px-4 pt-4 pb-4 sm:px-6 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:justify-center lg:pt-10 lg:pb-4"
    >
      <Alert
        v-if="!isOnline"
        variant="destructive"
        class="mb-4 border-warning/50 bg-warning/10 text-foreground"
      >
        <AlertTitle>{{ t("spin.offlineTitle") }}</AlertTitle>
        <AlertDescription>{{ t("spin.offlineDescription") }}</AlertDescription>
      </Alert>

      <div
        ref="panelsRowRef"
        class="grid grid-cols-1 gap-6 lg:flex lg:min-h-0 lg:flex-1 lg:items-stretch"
      >
        <div
          ref="leftPanelRef"
          class="min-w-0 lg:h-full lg:min-h-0 lg:flex-none lg:self-stretch"
          :style="
            desktopPanelWidth
              ? {
                  width: desktopPanelWidth,
                  minWidth: desktopPanelWidth,
                  maxWidth: desktopPanelWidth,
                }
              : undefined
          "
        >
          <SpinControls
            class="min-h-0"
            :selected-count="spinStore.selectedCount"
            :excluded-count="spinStore.excludedIds.length"
            :code="spinStore.code"
            :spinning="spinStore.spinning"
            :loading="spinStore.loading"
            :quote-loading="spinStore.quoteLoading"
            :offline="!isOnline"
            :quote="spinStore.quote"
            :spin-result="spinStore.spinResult"
            :cta-variant="
              abStore.getStringFlag('spin_button_variant', 'primary') as
                | 'primary'
                | 'secondary'
            "
            :animation-variant="
              abStore.getStringFlag('spin_animation_variant', 'wheel') as
                | 'wheel'
                | 'cards'
            "
            @quote="handleQuote"
            @spin="handleSpin"
            @update:code="spinStore.code = $event"
          />
        </div>

        <div
          class="min-w-0 lg:min-h-0 lg:flex-none lg:self-stretch"
          :style="{
            ...(rightPanelHeight ? { height: rightPanelHeight } : {}),
            ...(desktopPanelWidth
              ? {
                  width: desktopPanelWidth,
                  minWidth: desktopPanelWidth,
                  maxWidth: desktopPanelWidth,
                }
              : {}),
          }"
        >
          <SpinProductsList
            class="h-full min-h-0"
            :products="spinStore.products"
            :selected-items="spinStore.selectedItems"
            :excluded-selection-ids="spinStore.excludedIds"
            :loading="spinStore.loading"
            @remove="handleRemove"
            @exclude="handleExclude"
            @include="handleInclude"
          />
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.spin-compose-main {
  overflow-anchor: none;
}
</style>
