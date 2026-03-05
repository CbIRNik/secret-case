<script setup lang="ts">
import { useGiftCodesStore, useSessionStore } from '~~/core/stores';

const sessionStore = useSessionStore();
const giftStore = useGiftCodesStore();
const accessReady = ref(false);

const code = ref('');

async function onRedeem() {
  if (!code.value) {
    return;
  }
  await giftStore.redeemGift(code.value);
}

onMounted(async () => {
  const isAuthenticated = await sessionStore.refreshMe();
  if (!isAuthenticated) {
    await navigateTo('/');
    return;
  }

  accessReady.value = true;
});
</script>

<template>
  <main v-if="accessReady" class="mx-auto max-w-2xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">Redeem Gift Code</h1>

    <section class="rounded border p-4 space-y-3">
      <input
        v-model="code"
        data-testid="gift-redeem-code"
        type="text"
        placeholder="Enter gift code"
        class="w-full rounded border px-2 py-1"
      >

      <button
        type="button"
        data-testid="gift-redeem-submit"
        class="rounded border px-3 py-2"
        :disabled="giftStore.redeeming"
        @click="onRedeem"
      >
        Redeem
      </button>

      <p v-if="giftStore.giftError" class="text-sm text-red-600">{{ giftStore.giftError }}</p>

      <div v-if="giftStore.redeemedGift" class="rounded bg-neutral-100 p-3 space-y-1">
        <p data-testid="gift-redeem-result-code">{{ giftStore.redeemedGift.code }}</p>
        <p data-testid="gift-redeem-result-discount">{{ giftStore.redeemedGift.discountBerries }} berries</p>
      </div>
    </section>
  </main>
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
