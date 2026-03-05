<script setup lang="ts">
import { useGiftCodesStore, useSessionStore } from '~~/core/stores';
import RedeemGiftForm from '~~/app/features/gifts/ui/RedeemGiftForm.vue';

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

    <RedeemGiftForm
      :code="code"
      :redeeming="giftStore.redeeming"
      :error-text="giftStore.giftError"
      :redeemed-code="giftStore.redeemedGift?.code ?? null"
      :redeemed-discount="giftStore.redeemedGift?.discountBerries ?? null"
      @submit="onRedeem"
      @update:code="code = $event"
    />
  </main>
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
