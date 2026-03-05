<script setup lang="ts">
import { useSessionStore, useSpinComposerStore } from '~~/core/stores';

const sessionStore = useSessionStore();
const spinStore = useSpinComposerStore();

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();
await spinStore.loadProducts();
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">Spin Compose</h1>

    <section class="grid gap-3">
      <article v-for="(product, index) in spinStore.products" :key="product.id" class="rounded border p-3">
        <h2 class="font-medium">{{ product.title }}</h2>
        <p class="text-sm">{{ product.priceMinor / 100 }} RUB</p>
        <button
          type="button"
          :data-testid="`product-card-${index}-add-to-spin`"
          class="mt-2 rounded border px-3 py-1"
          @click="spinStore.addToSpin(product.id)"
        >
          Add to spin
        </button>
      </article>
    </section>

    <section class="rounded border p-4 space-y-3">
      <p data-testid="selected-count">Selected: {{ spinStore.selectedCount }}</p>
      <div class="flex gap-2">
        <input
          v-model="spinStore.promoCode"
          data-testid="promo-code-input"
          type="text"
          placeholder="Promo code"
          class="rounded border px-2 py-1"
        >
        <input
          v-model="spinStore.giftCode"
          data-testid="gift-code-input"
          type="text"
          placeholder="Gift code"
          class="rounded border px-2 py-1"
        >
      </div>
      <button type="button" data-testid="spin-quote-button" class="rounded border px-3 py-2" @click="spinStore.fetchQuote">
        Get quote
      </button>
      <button
        type="button"
        data-testid="spin-submit-button"
        class="rounded border px-3 py-2"
        :disabled="spinStore.spinning"
        @click="spinStore.submitSpin"
      >
        Spin now
      </button>

      <p v-if="spinStore.errorText" class="text-sm text-red-600">{{ spinStore.errorText }}</p>

      <div v-if="spinStore.quote" class="space-y-1">
        <p data-testid="spin-quote-odds">1/{{ spinStore.quote.oddsN }}</p>
        <p data-testid="spin-quote-discount">Discount: {{ spinStore.quote.discountBerries }} berries</p>
        <p v-if="spinStore.quote.appliedPromoCode">Promo: {{ spinStore.quote.appliedPromoCode }}</p>
        <p v-if="spinStore.quote.appliedGiftCode">Gift: {{ spinStore.quote.appliedGiftCode }}</p>
        <p data-testid="spin-quote-final-price">{{ spinStore.quote.finalPriceBerries }} berries</p>
      </div>
      <p v-if="spinStore.spinning" data-testid="spin-animation" class="text-sm">Spinning...</p>
      <div v-if="spinStore.spinResult" class="space-y-1">
        <p data-testid="spin-result-item">{{ spinStore.spinResult.itemTitle }}</p>
        <p data-testid="spin-result-odds">1/{{ spinStore.spinResult.oddsN }}</p>
      </div>
    </section>
  </main>
</template>
