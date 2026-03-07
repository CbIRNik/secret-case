<script setup lang="ts">
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Separator } from '~/components/ui/separator';
import { CircleAlert, LoaderCircle } from 'lucide-vue-next';

defineProps<{
  selectedCount: number;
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
}>();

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
  <Card class="border-border/70 bg-background/40">
    <CardHeader>
      <div class="flex items-center justify-between gap-2">
        <p data-testid="selected-count" class="text-sm font-medium">Selected: {{ selectedCount }}</p>
        <Badge variant="secondary">Equal odds</Badge>
      </div>
    </CardHeader>

    <CardContent class="space-y-4">
      <div class="grid gap-2 sm:grid-cols-2">
        <Input
          data-testid="promo-code-input"
          type="text"
          placeholder="Promo code"
          :value="promoCode"
          @input="onPromoInput(($event.target as HTMLInputElement).value)"
        />
        <Input
          data-testid="gift-code-input"
          type="text"
          placeholder="Gift code"
          :value="giftCode"
          @input="onGiftInput(($event.target as HTMLInputElement).value)"
        />
      </div>

      <div class="flex flex-wrap gap-2">
        <Button
          type="button"
          data-testid="spin-quote-button"
          variant="outline"
          :disabled="selectedCount === 0 || spinning"
          @click="emit('quote')"
        >
          Get quote
        </Button>
        <Button
          type="button"
          data-testid="spin-submit-button"
          :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
          :disabled="spinning || selectedCount === 0"
          @click="emit('spin')"
        >
          <LoaderCircle v-if="spinning" class="size-4 animate-spin" />
          Spin now
        </Button>
      </div>

      <Alert v-if="errorText" variant="destructive">
        <CircleAlert class="size-4" />
        <AlertTitle>Ошибка операции</AlertTitle>
        <AlertDescription>{{ errorText }}</AlertDescription>
      </Alert>

      <Alert v-else-if="selectedCount === 0" class="border-border/70 bg-background/60">
        <AlertTitle>Добавьте товары</AlertTitle>
        <AlertDescription>Для расчёта quote нужен минимум один товар в кейсе.</AlertDescription>
      </Alert>

      <div v-if="quote" class="space-y-2 rounded-lg border border-border/70 bg-background/60 p-3 text-sm">
        <Separator />
        <p data-testid="spin-quote-odds">Odds: 1/{{ quote.oddsN }}</p>
        <p data-testid="spin-quote-discount">Discount: {{ quote.discountBerries }} berries</p>
        <p v-if="quote.appliedPromoCode">Promo: {{ quote.appliedPromoCode }}</p>
        <p v-if="quote.appliedGiftCode">Gift: {{ quote.appliedGiftCode }}</p>
        <p data-testid="spin-quote-final-price" class="font-semibold">Total: {{ quote.finalPriceBerries }} berries</p>
      </div>

      <p v-if="spinning" data-testid="spin-animation" class="text-sm text-muted-foreground">Spinning...</p>

      <div v-if="spinResult" class="space-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
        <p data-testid="spin-result-item" class="font-medium">{{ spinResult.itemTitle }}</p>
        <p data-testid="spin-result-odds">1/{{ spinResult.oddsN }}</p>
      </div>
    </CardContent>

    <CardFooter class="text-xs text-muted-foreground">
      Результат фиксируется в истории и защищён idempotency-ключом.
    </CardFooter>
  </Card>
</template>
