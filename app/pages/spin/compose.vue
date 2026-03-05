<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue';
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue';

const core = useCore();
const sessionStore = core.stores.session();
const spinStore = core.stores.spinComposer();
const abStore = core.stores.abFlags();

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();
await abStore.load(['spin_button_variant']);
await spinStore.loadProducts();
</script>

<template>
  <main class="mx-auto max-w-4xl p-6 space-y-6">
    <Card>
      <CardHeader>
        <CardTitle>Spin Compose</CardTitle>
      </CardHeader>
      <CardContent class="space-y-6">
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
      </CardContent>
    </Card>
  </main>
</template>
