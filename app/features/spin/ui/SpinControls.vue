<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Separator } from '~/components/ui/separator';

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
  'update:promoCode': [value: string];
  'update:giftCode': [value: string];
}>();
</script>

<template>
  <Card>
    <CardHeader>
      <div class="flex items-center justify-between">
        <p data-testid="selected-count" class="text-sm">Selected: {{ selectedCount }}</p>
        <Badge variant="secondary">Equal odds</Badge>
      </div>
    </CardHeader>

    <CardContent class="space-y-3">
      <div class="flex flex-col gap-2 sm:flex-row">
      <Input
        data-testid="promo-code-input"
        type="text"
        placeholder="Promo code"
        :value="promoCode"
        @input="emit('update:promoCode', ($event.target as HTMLInputElement).value)"
      />
      <Input
        data-testid="gift-code-input"
        type="text"
        placeholder="Gift code"
        :value="giftCode"
        @input="emit('update:giftCode', ($event.target as HTMLInputElement).value)"
      />
      </div>

      <div class="flex flex-wrap gap-2">
      <Button type="button" data-testid="spin-quote-button" variant="outline" @click="emit('quote')">
        Get quote
      </Button>
      <Button
      type="button"
      data-testid="spin-submit-button"
      :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
      :disabled="spinning"
      @click="emit('spin')"
    >
      Spin now
      </Button>
      </div>

      <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

      <div v-if="quote" class="space-y-2 text-sm">
      <Separator />
      <p data-testid="spin-quote-odds">1/{{ quote.oddsN }}</p>
      <p data-testid="spin-quote-discount">Discount: {{ quote.discountBerries }} berries</p>
      <p v-if="quote.appliedPromoCode">Promo: {{ quote.appliedPromoCode }}</p>
      <p v-if="quote.appliedGiftCode">Gift: {{ quote.appliedGiftCode }}</p>
      <p data-testid="spin-quote-final-price" class="font-medium">{{ quote.finalPriceBerries }} berries</p>
      </div>

      <p v-if="spinning" data-testid="spin-animation" class="text-sm">Spinning...</p>

      <div v-if="spinResult" class="space-y-1 rounded-md border p-3 text-sm">
      <p data-testid="spin-result-item" class="font-medium">{{ spinResult.itemTitle }}</p>
      <p data-testid="spin-result-odds">1/{{ spinResult.oddsN }}</p>
      </div>
    </CardContent>

    <CardFooter class="text-xs text-muted-foreground">
      Outcome is deterministic per idempotency key in MVP mode.
    </CardFooter>
  </Card>
</template>
