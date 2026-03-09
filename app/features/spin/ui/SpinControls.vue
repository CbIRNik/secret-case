<script setup lang="ts">
import { computed } from "vue";
import { Receipt, Sparkles } from "lucide-vue-next";
import { Badge } from "~/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import SpinCasePreview from "~~/app/features/spin/ui/SpinCasePreview.vue";
import SpinControlActions from "~~/app/features/spin/ui/SpinControlActions.vue";
import SpinTipPanel from "~~/app/features/spin/ui/SpinTipPanel.vue";
import { usePriceDisplay } from "~~/app/composables/use-price-display";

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
    avgPriceMinor: number;
    discountBerries: number;
    appliedPromoCode: string | null;
    appliedGiftCode: string | null;
    finalPriceBerries: number;
    commissionBerries: number;
  } | null;
  spinResult: {
    itemTitle: string;
    oddsN: number;
  } | null;
  ctaVariant?: "primary" | "secondary";
  tipItems?: string[];
}>();

const emit = defineEmits<{
  quote: [];
  spin: [anchorY?: number];
  "update:code": [value: string];
}>();

const { t } = useI18n();
const runtimeConfig = useRuntimeConfig();
const { formatBerries } = usePriceDisplay();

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
    Boolean(props.quote) &&
    activeCount.value > 0 &&
    !props.spinning &&
    !props.quoteLoading &&
    !props.offline,
);
const displayOdds = computed(() =>
  props.quote ? `1 / ${props.quote.oddsN}` : "0 / 0",
);
const walletBerriesRate = computed(() => {
  const parsedRate = Number(runtimeConfig.public.walletBerriesRate);
  return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10;
});
const basePriceBerries = computed(() =>
  props.quote
    ? props.quote.avgPriceMinor / 100 / walletBerriesRate.value
    : 0,
);
const totalPriceBerries = computed(() =>
  props.quote
    ? Math.max(
        0,
        basePriceBerries.value
          + props.quote.commissionBerries
          - props.quote.discountBerries,
      )
    : 0,
);
const displayBasePrice = computed(() => formatBerries(basePriceBerries.value, 2, 0));
const displayCommission = computed(() =>
  formatBerries(props.quote?.commissionBerries ?? 15, 2, 0),
);
const displayDiscount = computed(() =>
  formatBerries(props.quote?.discountBerries ?? 0, 2, 0),
);
const displayTotal = computed(() => formatBerries(totalPriceBerries.value, 2, 0));
</script>

<template>
  <Card
    data-testid="spin-controls-panel"
    class="surface-panel-elevated min-h-0 w-full min-w-0 bg-muted/20 lg:flex lg:flex-col"
    aria-live="polite"
    :aria-busy="spinning || quoteLoading || loading"
  >
    <CardHeader class="pb-4">
      <div class="flex min-w-0 items-center justify-between gap-3">
        <CardTitle class="flex min-w-0 items-center gap-2">
          <Receipt class="size-5 shrink-0 text-primary" />
          <span class="truncate">{{ t("spin.summary") }}</span>
        </CardTitle>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger as-child>
              <Badge
                variant="secondary"
                class="max-w-40 min-w-[8rem] cursor-help justify-center gap-1 overflow-hidden"
              >
                <Sparkles class="size-3 shrink-0" />
                <span class="truncate">{{ t("spin.equalOdds") }}</span>
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="bottom" class="max-w-64 text-xs leading-snug">
              {{ t("spin.equalOddsHint") }}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </CardHeader>

    <CardContent class="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <div
        class="grid min-w-0 gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-stretch"
      >
        <SpinCasePreview
          :active-count="activeCount"
          :animation-variant="animationVariant"
          :loading="loading"
          :selected-count="selectedCount"
          :spin-result="spinResult"
          :spinning="spinning"
        />

        <SpinControlActions
          :can-activate-code="canQuote"
          :can-spin="canSpin"
          :code="code"
          :display-base-price="displayBasePrice"
          :cta-variant="ctaVariant"
          :display-commission="displayCommission"
          :display-discount="displayDiscount"
          :display-odds="displayOdds"
          :display-total="displayTotal"
          :loading="loading"
          :offline="offline"
          :quote="quote"
          :quote-loading="quoteLoading"
          :spinning="spinning"
          :wallet-berries-rate="walletBerriesRate"
          @quote="emit('quote')"
          @spin="emit('spin', $event)"
          @update:code="emit('update:code', $event)"
        />
      </div>

      <SpinTipPanel :items="tipItems" />
    </CardContent>

    <CardFooter class="pt-0 text-xs text-muted-foreground">
      <p>{{ t("spin.recorded") }}</p>
    </CardFooter>
  </Card>
</template>
