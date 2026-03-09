<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Cherry, PartyPopper } from "lucide-vue-next";
import { Badge } from "~/components/ui/badge";

const props = defineProps<{
  activeCount: number;
  animationVariant?: "wheel" | "cards";
  loading?: boolean;
  selectedCount: number;
  spinResult: {
    itemTitle: string;
    oddsN: number;
  } | null;
  spinning: boolean;
}>();

const { t } = useI18n();

const isRevealingResult = ref(false);
const resultTransitionKey = ref(0);
let revealTimeout: ReturnType<typeof setTimeout> | null = null;

const spinUiState = computed(() => {
  if (props.loading) {
    return "loading";
  }
  if (props.spinning) {
    return "spinning";
  }
  if (isRevealingResult.value) {
    return "revealing";
  }
  if (props.spinResult) {
    return "success";
  }
  return "idle";
});

const reelItems = computed(() => {
  const winnerTitle = props.spinResult?.itemTitle ?? t("spin.findingPrize");
  return [
    t("spin.findingPrize"),
    t("spin.equalOdds"),
    winnerTitle,
    t("spin.spinNow"),
    winnerTitle,
  ];
});

function clearRevealTimeout() {
  if (!revealTimeout) {
    return;
  }

  clearTimeout(revealTimeout);
  revealTimeout = null;
}

function revealResultCard() {
  clearRevealTimeout();
  isRevealingResult.value = true;
  resultTransitionKey.value += 1;
  revealTimeout = setTimeout(() => {
    isRevealingResult.value = false;
  }, 420);
}

watch(
  () => [props.spinning, props.spinResult] as const,
  ([spinning, result], previousValue) => {
    const [wasSpinning, previousResult] = previousValue ?? [false, null];

    if (spinning) {
      clearRevealTimeout();
      isRevealingResult.value = false;
      return;
    }

    if (result && (wasSpinning || result !== previousResult)) {
      revealResultCard();
    }
  },
);

onBeforeUnmount(() => {
  clearRevealTimeout();
});
</script>

<template>
  <div
    data-testid="spin-case-section"
    class="spin-case-section grid h-full min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 p-4"
  >
    <div class="flex min-w-0 items-center justify-between gap-2">
      <p class="truncate text-sm font-semibold">
        {{ t("spin.caseSectionTitle") }}
      </p>
      <Badge variant="secondary" class="tabular-nums">
        {{ activeCount }}
      </Badge>
    </div>

    <div class="grid grid-cols-2 gap-2.5">
      <div
        data-testid="spin-selected-stat"
        class="stat-card min-h-20 justify-between p-2.5"
      >
        <span data-testid="selected-count" class="stat-value text-xl text-primary">
          {{ selectedCount }}
        </span>
        <span class="stat-label truncate text-xs">{{ t("spin.selected") }}</span>
      </div>

      <div
        data-testid="spin-active-stat"
        class="stat-card min-h-20 justify-between p-2.5"
      >
        <span class="stat-value text-xl text-success">{{ activeCount }}</span>
        <span class="stat-label truncate text-xs">{{ t("spin.activeItems") }}</span>
      </div>
    </div>

    <div class="spin-case-dynamic relative h-full min-h-[10.5rem] overflow-hidden rounded-xl">
      <div
        v-if="spinning || isRevealingResult"
        data-testid="spin-animation"
        class="spin-animation-shell flex h-full w-full flex-col items-center justify-center gap-2.5"
        role="status"
        aria-live="polite"
        :data-state="spinUiState"
      >
        <div v-if="animationVariant === 'cards'" class="spin-reel" aria-hidden="true">
          <div class="spin-reel-window">
            <div
              class="spin-reel-track"
              :class="{
                'spin-reel-track-running': spinning,
                'spin-reel-track-finish': !spinning,
              }"
            >
              <span
                v-for="(item, index) in reelItems"
                :key="`${item}-${index}`"
                class="spin-reel-item"
              >
                {{ item }}
              </span>
            </div>
          </div>
        </div>

        <div v-else class="relative">
          <div
            class="spin-wheel h-16 w-16 rounded-full border-4 border-primary border-t-transparent"
            :class="{
              'spin-wheel-running': spinning,
              'spin-wheel-finish': !spinning,
            }"
            aria-hidden="true"
          />
          <Cherry
            class="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-primary"
            aria-hidden="true"
          />
        </div>

        <p class="text-center text-sm text-muted-foreground">
          {{ spinning ? t("spin.findingPrize") : t("spin.resultTitle") }}
        </p>
      </div>

      <Transition name="spin-result-reveal" appear>
        <div
          v-if="spinResult && !spinning && !isRevealingResult"
          :key="resultTransitionKey"
          class="spin-result-card relative h-full overflow-hidden rounded-xl border-2 border-success bg-success/10 p-5 text-center"
        >
          <div class="absolute inset-0 bg-linear-to-br from-success/5 to-transparent" />
          <div
            class="relative flex h-full flex-col items-center justify-center space-y-3"
          >
            <div
              class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success text-success-foreground"
            >
              <PartyPopper class="size-6" />
            </div>
            <div class="min-w-0">
              <p class="text-sm text-muted-foreground">
                {{ t("spin.resultTitle") }}
              </p>
              <p
                data-testid="spin-result-item"
                class="mt-1 max-w-full truncate text-lg font-bold"
              >
                {{ spinResult.itemTitle }}
              </p>
            </div>
            <Badge data-testid="spin-result-odds" variant="secondary" class="mx-auto">
              {{ t("spin.odds") }}: 1 / {{ spinResult.oddsN }}
            </Badge>
          </div>
        </div>
      </Transition>

      <div
        v-if="!spinning && !isRevealingResult && !spinResult && selectedCount === 0"
        class="flex h-full items-center justify-center rounded-xl border border-dashed border-border/60 bg-background/70 px-4 text-center text-sm text-muted-foreground"
      >
        {{ t("spin.noItemsYet") }}
      </div>

      <div
        v-else-if="!spinning && !isRevealingResult && !spinResult"
        class="flex h-full items-center justify-center rounded-xl border border-dashed border-border/60 bg-background/70 px-4 text-center text-sm text-muted-foreground"
      >
        {{ t("spin.caseIdleMessage") }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.spin-animation-shell {
  min-height: 10.5rem;
  contain: layout paint;
}

.spin-case-section,
.spin-case-dynamic {
  overflow-anchor: none;
}

.spin-wheel {
  will-change: transform;
}

.spin-wheel-running {
  animation: spin 700ms linear infinite;
}

.spin-wheel-finish {
  animation: spin-wheel-finish 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
}

.spin-reel {
  width: min(13rem, 100%);
  max-width: 100%;
}

.spin-reel-window {
  height: 2.25rem;
  overflow: hidden;
  border-radius: 0.75rem;
  border: 1px solid color-mix(in oklch, var(--primary) 30%, transparent);
  background: color-mix(in oklch, var(--card) 88%, var(--primary));
}

.spin-reel-track {
  display: flex;
  flex-direction: column;
  will-change: transform;
}

.spin-reel-track-running {
  animation: reel-run 700ms linear infinite;
}

.spin-reel-track-finish {
  animation: reel-finish 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
}

.spin-reel-item {
  display: flex;
  min-height: 2.25rem;
  width: 100%;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid color-mix(in oklch, var(--border) 70%, transparent);
  padding: 0 0.75rem;
  overflow: hidden;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.spin-reel-item:last-child {
  border-bottom: none;
}

.spin-result-reveal-enter-active {
  transition:
    opacity 200ms ease,
    transform 200ms ease;
}

.spin-result-reveal-enter-from {
  opacity: 0;
  transform: scale(0.99);
}

.spin-result-reveal-enter-to {
  opacity: 1;
  transform: scale(1);
}

.spin-result-reveal-leave-active {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  transition: opacity 160ms ease;
  pointer-events: none;
}

.spin-result-reveal-leave-from {
  opacity: 1;
}

.spin-result-reveal-leave-to {
  opacity: 0;
}

@keyframes reel-run {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(0, -4.5rem, 0);
  }
}

@keyframes reel-finish {
  from {
    transform: translate3d(0, -2.25rem, 0);
  }

  to {
    transform: translate3d(0, 0, 0);
  }
}

@keyframes spin-wheel-finish {
  from {
    transform: rotate(0deg) scale(1);
  }

  to {
    transform: rotate(270deg) scale(1.02);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin-wheel-running,
  .spin-wheel-finish,
  .spin-reel-track-running,
  .spin-reel-track-finish {
    animation-duration: 1ms;
    animation-iteration-count: 1;
  }

  .spin-result-reveal-enter-active,
  .spin-result-reveal-leave-active {
    transition-duration: 1ms;
  }
}
</style>
