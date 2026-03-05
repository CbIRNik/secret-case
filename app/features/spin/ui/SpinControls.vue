<script setup lang="ts">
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
  <section class="rounded border p-4 space-y-3">
    <p data-testid="selected-count">Selected: {{ selectedCount }}</p>

    <div class="flex gap-2">
      <input
        data-testid="promo-code-input"
        type="text"
        placeholder="Promo code"
        class="rounded border px-2 py-1"
        :value="promoCode"
        @input="emit('update:promoCode', ($event.target as HTMLInputElement).value)"
      >
      <input
        data-testid="gift-code-input"
        type="text"
        placeholder="Gift code"
        class="rounded border px-2 py-1"
        :value="giftCode"
        @input="emit('update:giftCode', ($event.target as HTMLInputElement).value)"
      >
    </div>

    <button type="button" data-testid="spin-quote-button" class="rounded border px-3 py-2" @click="emit('quote')">
      Get quote
    </button>
    <button
      type="button"
      data-testid="spin-submit-button"
      :class="[
        'rounded border px-3 py-2',
        ctaVariant === 'secondary' ? 'bg-slate-100 border-slate-300' : 'bg-emerald-600 text-white border-emerald-700',
      ]"
      :disabled="spinning"
      @click="emit('spin')"
    >
      Spin now
    </button>

    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

    <div v-if="quote" class="space-y-1">
      <p data-testid="spin-quote-odds">1/{{ quote.oddsN }}</p>
      <p data-testid="spin-quote-discount">Discount: {{ quote.discountBerries }} berries</p>
      <p v-if="quote.appliedPromoCode">Promo: {{ quote.appliedPromoCode }}</p>
      <p v-if="quote.appliedGiftCode">Gift: {{ quote.appliedGiftCode }}</p>
      <p data-testid="spin-quote-final-price">{{ quote.finalPriceBerries }} berries</p>
    </div>

    <p v-if="spinning" data-testid="spin-animation" class="text-sm">Spinning...</p>

    <div v-if="spinResult" class="space-y-1">
      <p data-testid="spin-result-item">{{ spinResult.itemTitle }}</p>
      <p data-testid="spin-result-odds">1/{{ spinResult.oddsN }}</p>
    </div>
  </section>
</template>
