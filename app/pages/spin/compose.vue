<script setup lang="ts">
interface Product {
  id: string;
  title: string;
  priceMinor: number;
}

interface QuoteResponse {
  items: Product[];
  oddsN: number;
  discountBerries: number;
  appliedPromoCode: string | null;
  appliedGiftCode: string | null;
  finalPriceBerries: number;
}

const products = ref<Product[]>([]);
const selectedIds = ref<string[]>([]);
const quote = ref<QuoteResponse | null>(null);
const errorText = ref<string | null>(null);
const promoCode = ref('');
const giftCode = ref('');
const spinning = ref(false);
const spinResult = ref<{
  itemTitle: string;
  oddsN: number;
} | null>(null);

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

const { data } = await useFetch<{ items: Product[] }>('/api/v1/catalog/products');
products.value = data.value?.items ?? [];

function addToSpin(id: string) {
  if (selectedIds.value.includes(id)) {
    return;
  }
  selectedIds.value.push(id);
}

async function fetchQuote() {
  errorText.value = null;
  quote.value = null;
  spinResult.value = null;

  try {
    quote.value = await $fetch<QuoteResponse>('/api/v1/spins/quote', {
      method: 'POST',
      body: {
        productIds: selectedIds.value,
        promoCode: promoCode.value || undefined,
        giftCode: giftCode.value || undefined,
      },
    });
  } catch (error) {
    errorText.value = (error as Error).message;
  }
}

async function submitSpin() {
  errorText.value = null;
  spinResult.value = null;

  if (!quote.value) {
    errorText.value = 'Quote is required before spin';
    return;
  }

  spinning.value = true;
  try {
    const response = await $fetch<{
      spin: {
        oddsN: number;
        winningItem: { title: string };
      };
    }>('/api/v1/spins', {
      method: 'POST',
      headers: {
        'Idempotency-Key': `spin_${Date.now()}`,
      },
      body: {
        productIds: selectedIds.value,
        promoCode: promoCode.value || undefined,
        giftCode: giftCode.value || undefined,
      },
    });

    spinResult.value = {
      itemTitle: response.spin.winningItem.title,
      oddsN: response.spin.oddsN,
    };
  } catch (error) {
    errorText.value = (error as Error).message;
  } finally {
    spinning.value = false;
  }
}
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">Spin Compose</h1>

    <section class="grid gap-3">
      <article v-for="(product, index) in products" :key="product.id" class="rounded border p-3">
        <h2 class="font-medium">{{ product.title }}</h2>
        <p class="text-sm">{{ product.priceMinor / 100 }} RUB</p>
        <button
          type="button"
          :data-testid="`product-card-${index}-add-to-spin`"
          class="mt-2 rounded border px-3 py-1"
          @click="addToSpin(product.id)"
        >
          Add to spin
        </button>
      </article>
    </section>

    <section class="rounded border p-4 space-y-3">
      <p data-testid="selected-count">Selected: {{ selectedIds.length }}</p>
      <div class="flex gap-2">
        <input
          v-model="promoCode"
          data-testid="promo-code-input"
          type="text"
          placeholder="Promo code"
          class="rounded border px-2 py-1"
        >
        <input
          v-model="giftCode"
          data-testid="gift-code-input"
          type="text"
          placeholder="Gift code"
          class="rounded border px-2 py-1"
        >
      </div>
      <button type="button" data-testid="spin-quote-button" class="rounded border px-3 py-2" @click="fetchQuote">
        Get quote
      </button>
      <button
        type="button"
        data-testid="spin-submit-button"
        class="rounded border px-3 py-2"
        :disabled="spinning"
        @click="submitSpin"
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
  </main>
</template>
