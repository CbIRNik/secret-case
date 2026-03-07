<script setup lang="ts">
import { computed } from 'vue';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Separator } from '~/components/ui/separator';
import { AlertCircle, Cherry, Gift, Loader2, PartyPopper, Receipt, Sparkles, Tag, Ticket } from 'lucide-vue-next';

const props = defineProps<{
  selectedCount: number;
  excludedCount?: number;
  promoCode: string;
  giftCode: string;
  spinning: boolean;
  errorText: string | null;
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
  ctaVariant?: 'primary' | 'secondary';
}>();

const emit = defineEmits<{
  quote: [];
  spin: [];
  'update:promo-code': [value: string];
  'update:gift-code': [value: string];
  'update:promoCode': [value: string];
  'update:giftCode': [value: string];
  'clear-result': [];
}>();

const activeCount = computed(() => {
  return props.selectedCount - (props.excludedCount ?? 0);
});

const canQuote = computed(() => activeCount.value > 0 && !props.spinning);
const canSpin = computed(() => props.quote && activeCount.value > 0 && !props.spinning);

function onPromoInput(value: string) {
  emit('update:promo-code', value);
  emit('update:promoCode', value);
}

function onGiftInput(value: string) {
  emit('update:gift-code', value);
  emit('update:giftCode', value);
}
</script>

<template>
  <Card class="surface-panel-elevated sticky top-20">
    <CardHeader class="pb-4">
      <div class="flex items-center justify-between">
        <CardTitle class="flex items-center gap-2">
          <Receipt class="size-5 text-primary" />
          Spin Summary
        </CardTitle>
        <Badge variant="secondary" class="gap-1">
          <Sparkles class="size-3" />
          Equal Odds
        </Badge>
      </div>
    </CardHeader>

    <CardContent class="space-y-5">
      <!-- Item Count Stats -->
      <div class="grid grid-cols-2 gap-3">
        <div class="stat-card">
          <span data-testid="selected-count" class="stat-value text-primary">{{ selectedCount }}</span>
          <span class="stat-label">Selected</span>
        </div>
        <div class="stat-card">
          <span class="stat-value text-success">{{ activeCount }}</span>
          <span class="stat-label">Active Items</span>
        </div>
      </div>

      <!-- Promo & Gift Codes -->
      <div class="space-y-3">
        <div class="space-y-2">
          <Label for="promo-code" class="flex items-center gap-1.5 text-sm">
            <Tag class="size-3.5" />
            Promo Code
          </Label>
          <Input
            id="promo-code"
            data-testid="promo-code-input"
            type="text"
            placeholder="Enter promo code"
            :value="promoCode"
            :disabled="spinning"
            @input="onPromoInput(($event.target as HTMLInputElement).value)"
          />
        </div>

        <div class="space-y-2">
          <Label for="gift-code" class="flex items-center gap-1.5 text-sm">
            <Ticket class="size-3.5" />
            Gift Code
          </Label>
          <Input
            id="gift-code"
            data-testid="gift-code-input"
            type="text"
            placeholder="Enter gift code"
            :value="giftCode"
            :disabled="spinning"
            @input="onGiftInput(($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>

      <!-- Quote Button -->
      <Button
        type="button"
        data-testid="spin-quote-button"
        variant="outline"
        class="w-full"
        :disabled="!canQuote"
        @click="emit('quote')"
      >
        <Receipt class="mr-2 size-4" />
        Calculate Price
      </Button>

      <!-- Quote Results -->
      <div v-if="quote" class="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
        <div class="flex items-center justify-between text-sm">
          <span class="text-muted-foreground">Probability</span>
          <span data-testid="spin-quote-odds" class="font-semibold">1 / {{ quote.oddsN }}</span>
        </div>

        <Separator />

        <div v-if="quote.basePriceBerries" class="flex items-center justify-between text-sm">
          <span class="text-muted-foreground">Avg Item Price</span>
          <span class="tabular-nums">{{ quote.basePriceBerries - (quote.commissionBerries ?? 0) }}</span>
        </div>

        <div v-if="quote.commissionBerries" class="flex items-center justify-between text-sm">
          <span class="text-muted-foreground">Commission</span>
          <span class="tabular-nums">+{{ quote.commissionBerries }}</span>
        </div>

        <div v-if="quote.discountBerries > 0" class="flex items-center justify-between text-sm">
          <span class="flex items-center gap-1 text-success">
            <Gift class="size-3.5" />
            Discount
          </span>
          <span data-testid="spin-quote-discount" class="tabular-nums text-success">-{{ quote.discountBerries }}</span>
        </div>

        <div v-if="quote.appliedPromoCode" class="flex items-center gap-2 text-xs">
          <Badge variant="secondary" class="gap-1">
            <Tag class="size-3" />
            {{ quote.appliedPromoCode }}
          </Badge>
        </div>

        <div v-if="quote.appliedGiftCode" class="flex items-center gap-2 text-xs">
          <Badge variant="secondary" class="gap-1">
            <Ticket class="size-3" />
            {{ quote.appliedGiftCode }}
          </Badge>
        </div>

        <Separator />

        <div class="flex items-center justify-between">
          <span class="font-medium">Total</span>
          <span data-testid="spin-quote-final-price" class="flex items-center gap-1.5 text-lg font-bold">
            <Cherry class="size-4 text-primary" />
            {{ quote.finalPriceBerries }}
          </span>
        </div>
      </div>

      <!-- Error Alert -->
      <Alert v-if="errorText" variant="destructive">
        <AlertCircle class="size-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{{ errorText }}</AlertDescription>
      </Alert>

      <!-- Empty State -->
      <Alert v-else-if="selectedCount === 0" class="border-border/60 bg-muted/30">
        <AlertCircle class="size-4" />
        <AlertTitle>No items selected</AlertTitle>
        <AlertDescription>Add at least one item to your case to get started.</AlertDescription>
      </Alert>

      <!-- Spin Button -->
      <Button
        type="button"
        data-testid="spin-submit-button"
        size="lg"
        :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
        class="w-full gap-2 shadow-lg"
        :class="{ 'animate-pulse-berry': canSpin && !spinning }"
        :disabled="!canSpin"
        @click="emit('spin')"
      >
        <Loader2 v-if="spinning" class="size-5 animate-spin" />
        <Sparkles v-else class="size-5" />
        {{ spinning ? 'Spinning...' : 'Spin Now' }}
      </Button>

      <!-- Spin Animation Placeholder -->
      <div v-if="spinning" data-testid="spin-animation" class="flex flex-col items-center gap-3 py-6">
        <div class="relative">
          <div class="h-16 w-16 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <Cherry class="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-primary" />
        </div>
        <p class="text-sm text-muted-foreground">Finding your prize...</p>
      </div>

      <!-- Result -->
      <div 
        v-if="spinResult" 
        class="relative overflow-hidden rounded-xl border-2 border-success bg-success/10 p-5 text-center"
      >
        <div class="absolute inset-0 bg-gradient-to-br from-success/5 to-transparent" />
        <div class="relative space-y-3">
          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success text-success-foreground">
            <PartyPopper class="size-6" />
          </div>
          <div>
            <p class="text-sm text-muted-foreground">You won:</p>
            <p data-testid="spin-result-item" class="mt-1 text-lg font-bold">{{ spinResult.itemTitle }}</p>
          </div>
          <Badge data-testid="spin-result-odds" variant="secondary" class="mx-auto">
            Odds: 1 / {{ spinResult.oddsN }}
          </Badge>
        </div>
      </div>
    </CardContent>

    <CardFooter class="text-xs text-muted-foreground">
      <p>Results are recorded with an idempotency key for verification.</p>
    </CardFooter>
  </Card>
</template>
