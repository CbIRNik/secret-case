<script setup lang="ts">
import { useAbFlagsStore, useSessionStore, useSpinComposerStore } from '~~/core/stores';
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue';
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue';

const sessionStore = useSessionStore();
const spinStore = useSpinComposerStore();
const abStore = useAbFlagsStore();

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();
await abStore.load(['spin_button_variant']);
await spinStore.loadProducts();
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">Spin Compose</h1>

    <SpinProductsList :products="spinStore.products" @add="spinStore.addToSpin" />

    <SpinControls
      :selected-count="spinStore.selectedCount"
      :promo-code="spinStore.promoCode"
      :gift-code="spinStore.giftCode"
      :spinning="spinStore.spinning"
      :error-text="spinStore.errorText"
      :quote="spinStore.quote"
      :spin-result="spinStore.spinResult"
      :cta-variant="abStore.getStringFlag('spin_button_variant', 'primary') as 'primary' | 'secondary'"
      @quote="spinStore.fetchQuote"
      @spin="spinStore.submitSpin"
      @update:promo-code="spinStore.promoCode = $event"
      @update:gift-code="spinStore.giftCode = $event"
    />
  </main>
</template>
