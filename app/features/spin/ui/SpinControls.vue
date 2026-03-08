<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Cherry,
  Gift,
  Loader2,
  PartyPopper,
  Receipt,
  Sparkles,
  Tag,
  Ticket,
  WifiOff,
} from "lucide-vue-next";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip";

const props = defineProps<{
  selectedCount: number;
  excludedCount?: number;
  code: string;
  spinning: boolean;
  quoteLoading?: boolean;
  loading?: boolean;
  offline?: boolean;
  animationVariant?: "wheel" | "cards";
  quote: {
    oddsN: number;
    discountBerries: number;
    appliedPromoCode: string | null;
    appliedGiftCode: string | null;
    finalPriceBerries: number;
    basePriceBerries?: number;
    commissionBerries?: number;
  } | null;
  spinResult: {
    itemTitle: string;
    oddsN: number;
  } | null;
  ctaVariant?: "primary" | "secondary";
}>();

const emit = defineEmits<{
  quote: [];
  spin: [anchorY?: number];
  "update:code": [value: string];
}>();
const spinPointerAnchorY = ref<number | null>(null);

const { t } = useI18n();
const runtimeConfig = useRuntimeConfig();

const activeCount = computed(
  () => props.selectedCount - (props.excludedCount ?? 0),
);
const canQuote = computed(
  () =>
    activeCount.value > 0 &&
    !props.spinning &&
    !props.quoteLoading &&
    !props.offline,
);
const canSpin = computed(
  () =>
    props.quote &&
    activeCount.value > 0 &&
    !props.spinning &&
    !props.quoteLoading &&
    !props.offline,
);
const canActivateCode = computed(() => canQuote.value);
const displayOdds = computed(() =>
  props.quote ? `1 / ${props.quote.oddsN}` : "0 / 0",
);
const displayCommission = computed(() => props.quote?.commissionBerries ?? 15);
const displayTotal = computed(() => props.quote?.finalPriceBerries ?? 0);
const walletBerriesRate = computed(() => {
  const parsedRate = Number(runtimeConfig.public.walletBerriesRate);
  return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10;
});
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
  if (props.quote) {
    return "ready";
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

function onCodeInput(value: string) {
  emit("update:code", value);
}

function onSpinClick(event: Event) {
  const anchorY = spinPointerAnchorY.value ?? (import.meta.client ? window.scrollY : undefined);
  spinPointerAnchorY.value = null;
  const target = event.currentTarget;
  if (target instanceof HTMLElement) {
    target.blur();
  }
  emit("spin", anchorY);
}

function onSpinPointerDown() {
  if (!import.meta.client) {
    return;
  }
  spinPointerAnchorY.value = window.scrollY;
}

watch(
  () => [props.spinning, props.spinResult] as const,
  ([spinning, result], [wasSpinning, previousResult]) => {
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
  <Card
    data-testid="spin-controls-panel"
    class="surface-panel-elevated min-h-0 w-full min-w-0 bg-muted/20 lg:flex lg:flex-col"
    aria-live="polite"
    :aria-busy="spinning || quoteLoading || loading"
  >
    <CardHeader class="pb-3">
      <div class="flex items-center justify-between">
        <CardTitle class="flex items-center gap-2">
          <Receipt class="size-5 text-primary" />
          {{ t("spin.summary") }}
        </CardTitle>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger as-child>
              <Badge variant="secondary" class="cursor-help gap-1">
                <Sparkles class="size-3" />
                {{ t("spin.equalOdds") }}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="bottom" class="max-w-64 text-xs leading-snug">
              {{ t("spin.equalOddsHint") }}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </CardHeader>

    <CardContent class="flex flex-col gap-4 lg:flex-1 lg:min-h-0">
      <div
        class="grid gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,calc((100%-1rem)/2))_minmax(0,calc((100%-1rem)/2))] lg:items-stretch"
      >
        <div
          data-testid="spin-case-section"
          class="spin-case-section min-w-0 space-y-2.5 overflow-hidden rounded-xl border border-border/60 bg-muted/20 p-4 lg:flex lg:min-h-[21rem] lg:h-full lg:flex-col"
        >
          <div class="flex items-center justify-between gap-2">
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
              <span
                data-testid="selected-count"
                class="stat-value text-xl text-primary"
                >{{ selectedCount }}</span
              >
              <span class="stat-label truncate text-xs">{{ t("spin.selected") }}</span>
            </div>
            <div
              data-testid="spin-active-stat"
              class="stat-card min-h-20 justify-between p-2.5"
            >
              <span class="stat-value text-xl text-success">{{
                activeCount
              }}</span>
              <span class="stat-label truncate text-xs">{{
                t("spin.activeItems")
              }}</span>
            </div>
          </div>

          <div class="spin-case-dynamic relative h-[10.5rem] lg:flex-1">
            <div
              v-if="spinning || isRevealingResult"
              data-testid="spin-animation"
              class="spin-animation-shell flex h-full w-full flex-col items-center justify-center gap-2.5"
              role="status"
              aria-live="polite"
              :data-state="spinUiState"
            >
              <div
                v-if="animationVariant === 'cards'"
                class="spin-reel"
                aria-hidden="true"
              >
                <div class="spin-reel-window">
                  <div
                    class="spin-reel-track"
                    :class="{
                      'spin-reel-track-running': spinning,
                      'spin-reel-track-finish': !spinning,
                    }"
                  >
                    <span
                      v-for="(item, idx) in reelItems"
                      :key="`${item}-${idx}`"
                      class="spin-reel-item"
                      >{{ item }}</span
                    >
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
                <div
                  class="absolute inset-0 bg-linear-to-br from-success/5 to-transparent"
                />
                <div
                  class="relative flex h-full flex-col items-center justify-center space-y-3"
                >
                  <div
                    class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success text-success-foreground"
                  >
                    <PartyPopper class="size-6" />
                  </div>
                  <div>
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
                  <Badge
                    data-testid="spin-result-odds"
                    variant="secondary"
                    class="mx-auto"
                  >
                    {{ t("spin.odds") }}: 1 / {{ spinResult.oddsN }}
                  </Badge>
                </div>
              </div>
            </Transition>

            <div
              v-if="
                !spinning &&
                !isRevealingResult &&
                !spinResult &&
                selectedCount === 0
              "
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

        <div
          data-testid="spin-controls-section"
          class="min-w-0 space-y-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 px-4 pt-4 pb-4 lg:flex lg:min-h-[21rem] lg:h-full lg:flex-col"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="truncate text-sm font-semibold">
              {{ t("spin.controlsSectionTitle") }}
            </p>
          </div>

          <Alert
            v-if="offline"
            variant="destructive"
            class="border-warning/50 bg-warning/10 text-foreground"
          >
            <WifiOff class="size-4" />
            <AlertTitle>{{ t("spin.offlineTitle") }}</AlertTitle>
            <AlertDescription>{{
              t("spin.offlineDescription")
            }}</AlertDescription>
          </Alert>

          <template v-if="loading">
            <div class="space-y-3">
              <Skeleton class="h-10 w-full" />
              <Skeleton class="h-10 w-full" />
              <Skeleton class="h-10 w-full" />
            </div>
          </template>

          <template v-else>
            <div class="space-y-2">
              <Label for="spin-code" class="flex items-center gap-1.5 text-sm">
                <Ticket class="size-3.5" />
                {{ t("spin.code") }}
              </Label>
              <Input
                id="spin-code"
                data-testid="spin-code-input"
                type="text"
                :placeholder="t('spin.codePlaceholder')"
                :model-value="code"
                class="h-10 text-sm placeholder:text-muted-foreground/80"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                :disabled="spinning || quoteLoading"
                @update:model-value="onCodeInput(String($event ?? ''))"
              />
            </div>

          <Button
            type="button"
            data-testid="spin-activate-codes-button"
            variant="outline"
            size="lg"
            class="w-full"
            :disabled="!canActivateCode"
            @click="emit('quote')"
            >
              <Loader2 v-if="quoteLoading" class="mr-2 size-4 animate-spin" />
              <Ticket v-else class="mr-2 size-4" />
              {{ t("spin.activateCode") }}
            </Button>

            <Transition name="quote-fade" mode="out-in">
              <div
                data-testid="spin-quote-panel"
                class="space-y-2.5 rounded-xl border border-border/60 bg-muted/30 p-3"
              >
                <div class="flex items-center justify-between text-sm">
                  <span class="min-w-0 truncate pr-2 text-muted-foreground">{{
                    t("spin.probability")
                  }}</span>
                  <span data-testid="spin-quote-odds" class="font-semibold">{{
                    displayOdds
                  }}</span>
                </div>

                <Separator />

                <div
                  v-if="quote?.basePriceBerries"
                  class="flex items-center justify-between text-sm"
                >
                  <span class="min-w-0 truncate pr-2 text-muted-foreground">{{
                    t("spin.avgPrice")
                  }}</span>
                  <span class="tabular-nums">{{
                    quote.basePriceBerries - (quote.commissionBerries ?? 0)
                  }}</span>
                </div>

                <div class="flex items-center justify-between text-sm">
                  <span class="min-w-0 truncate pr-2 text-muted-foreground">{{
                    t("spin.commission")
                  }}</span>
                  <span data-testid="spin-quote-commission" class="tabular-nums"
                    >+{{ displayCommission }}</span
                  >
                </div>

                <div
                  v-if="quote && quote.discountBerries > 0"
                  class="flex items-center justify-between text-sm"
                >
                  <span class="flex items-center gap-1 text-success">
                    <Gift class="size-3.5" />
                    {{ t("spin.discount") }}
                  </span>
                  <span
                    data-testid="spin-quote-discount"
                    class="tabular-nums text-success"
                    >-{{ quote.discountBerries }}</span
                  >
                </div>

                <div
                  v-if="quote?.appliedPromoCode"
                  class="flex items-center gap-2 text-xs"
                >
                  <Badge variant="secondary" class="gap-1">
                    <Tag class="size-3" />
                    {{ quote.appliedPromoCode }}
                  </Badge>
                </div>

                <div
                  v-if="quote?.appliedGiftCode"
                  class="flex items-center gap-2 text-xs"
                >
                  <Badge variant="secondary" class="gap-1">
                    <Ticket class="size-3" />
                    {{ quote.appliedGiftCode }}
                  </Badge>
                </div>

                <Separator />

                <div class="flex items-center justify-between">
                  <span class="min-w-0 truncate pr-2 font-medium">{{ t("spin.total") }}</span>
                  <span
                    data-testid="spin-quote-final-price"
                    class="flex items-center gap-1.5 text-lg font-bold"
                  >
                    <Cherry class="size-4 text-primary" />
                    {{ displayTotal }}
                  </span>
                </div>
                <p class="text-xs text-muted-foreground">
                  {{ t("spin.rateHint", { rate: walletBerriesRate }) }}
                </p>
              </div>
            </Transition>
          </template>

          <Button
            type="button"
            data-testid="spin-submit-button"
            size="lg"
            :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
            class="mt-auto w-full gap-2 shadow-lg"
            :class="{ 'animate-pulse-berry': canSpin && !spinning }"
            :disabled="!canSpin"
            @pointerdown="onSpinPointerDown"
            @click="onSpinClick"
          >
            <Loader2 v-if="spinning" class="size-5 animate-spin" />
            <Sparkles v-else class="size-5" />
            {{ spinning ? t("spin.spinning") : t("spin.spinNow") }}
          </Button>
        </div>
      </div>

    </CardContent>

    <CardFooter class="pb-0 text-xs text-muted-foreground">
      <p>{{ t("spin.recorded") }}</p>
    </CardFooter>
  </Card>
</template>

<style scoped>
.quote-fade-enter-active,
.quote-fade-leave-active {
  transition: opacity 220ms ease;
}

.quote-fade-enter-from,
.quote-fade-leave-to {
  opacity: 0;
}

.spin-animation-shell {
  min-height: 10.5rem;
  contain: layout paint;
}

.spin-case-section {
  overflow-anchor: none;
}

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
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  transition: opacity 160ms ease;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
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

  .spin-result-reveal-enter-active {
    transition-duration: 1ms;
  }

  .spin-result-reveal-leave-active {
    transition-duration: 1ms;
  }
}
</style>
