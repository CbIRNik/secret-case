<script setup lang="ts">
import { ref } from "vue";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Cherry,
  Gift,
  Loader2,
  Sparkles,
  Tag,
  Ticket,
  WifiOff,
} from "lucide-vue-next";

const props = defineProps<{
  canActivateCode: boolean;
  canSpin: boolean;
  code: string;
  ctaVariant?: "primary" | "secondary";
  displayBasePrice: string;
  displayCommission: string;
  displayDiscount: string;
  displayOdds: string;
  displayTotal: string;
  loading?: boolean;
  offline?: boolean;
  quote: {
    oddsN: number;
    avgPriceMinor: number;
    discountBerries: number;
    appliedPromoCode: string | null;
    appliedGiftCode: string | null;
    finalPriceBerries: number;
    commissionBerries: number;
  } | null;
  quoteLoading?: boolean;
  spinning: boolean;
  walletBerriesRate: number;
}>();

const emit = defineEmits<{
  quote: [];
  spin: [anchorY?: number];
  "update:code": [value: string];
}>();

const { t } = useI18n();
const spinPointerAnchorY = ref<number | null>(null);

function onCodeInput(value: string) {
  emit("update:code", value);
}

function onSpinClick(event: Event) {
  const anchorY =
    spinPointerAnchorY.value ??
    (import.meta.client ? window.scrollY : undefined);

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
</script>

<template>
  <div
    data-testid="spin-controls-section"
    class="flex h-full min-w-0 flex-col gap-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 px-4 pt-4 pb-4"
  >
    <div class="flex min-w-0 items-center justify-between gap-2">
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
      <AlertDescription>{{ t("spin.offlineDescription") }}</AlertDescription>
    </Alert>

    <div class="flex min-h-0 flex-col gap-3">
      <template v-if="loading">
        <div class="space-y-3">
          <Skeleton class="h-10 w-full" />
          <Skeleton class="h-10 w-full" />
          <Skeleton class="h-32 w-full rounded-xl" />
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
          class="w-full justify-center"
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
            <div class="flex items-center justify-between gap-3 text-sm">
              <span class="min-w-0 truncate pr-2 text-muted-foreground">
                {{ t("spin.probability") }}
              </span>
              <span data-testid="spin-quote-odds" class="shrink-0 font-semibold">
                {{ displayOdds }}
              </span>
            </div>

            <Separator />

            <div
              v-if="quote"
              class="flex items-center justify-between gap-3 text-sm"
            >
              <span class="min-w-0 truncate pr-2 text-muted-foreground">
                {{ t("spin.avgPrice") }}
              </span>
              <span class="shrink-0 tabular-nums">
                {{ displayBasePrice }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-3 text-sm">
              <span class="min-w-0 truncate pr-2 text-muted-foreground">
                {{ t("spin.commission") }}
              </span>
              <span data-testid="spin-quote-commission" class="shrink-0 tabular-nums">
                +{{ displayCommission }}
              </span>
            </div>

            <div
              v-if="quote && quote.discountBerries > 0"
              class="flex items-center justify-between gap-3 text-sm"
            >
              <span class="flex min-w-0 items-center gap-1 text-success">
                <Gift class="size-3.5 shrink-0" />
                <span class="truncate">{{ t("spin.discount") }}</span>
              </span>
              <span
                data-testid="spin-quote-discount"
                class="shrink-0 tabular-nums text-success"
              >
                -{{ displayDiscount }}
              </span>
            </div>

            <div
              v-if="quote?.appliedPromoCode"
              class="flex min-w-0 items-center gap-2 text-xs"
            >
              <Badge variant="secondary" class="max-w-full gap-1 overflow-hidden">
                <Tag class="size-3 shrink-0" />
                <span class="truncate">{{ quote.appliedPromoCode }}</span>
              </Badge>
            </div>

            <div
              v-if="quote?.appliedGiftCode"
              class="flex min-w-0 items-center gap-2 text-xs"
            >
              <Badge variant="secondary" class="max-w-full gap-1 overflow-hidden">
                <Ticket class="size-3 shrink-0" />
                <span class="truncate">{{ quote.appliedGiftCode }}</span>
              </Badge>
            </div>

            <Separator />

            <div class="flex items-center justify-between gap-3">
              <span class="min-w-0 truncate pr-2 font-medium">
                {{ t("spin.total") }}
              </span>
              <span
                data-testid="spin-quote-final-price"
                class="flex shrink-0 items-center gap-1.5 text-lg font-bold"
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
    </div>

    <div class="mt-auto pt-4">
      <Button
        type="button"
        data-testid="spin-submit-button"
        size="lg"
        :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
        class="w-full gap-2 justify-center shadow-lg"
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
</style>
