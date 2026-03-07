<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import RedeemGiftForm from '~~/app/features/gifts/ui/RedeemGiftForm.vue';

const core = useCore();
const giftStore = core.stores.giftCodes();

const code = ref('');

definePageMeta({
  middleware: ['auth'],
});

async function onRedeem() {
  if (!code.value) {
    return;
  }
  await giftStore.redeemGift(code.value);
}

</script>

<template>
  <main class="mx-auto max-w-2xl p-6 space-y-6">
    <Card>
      <CardHeader>
        <CardTitle>Redeem Gift Code</CardTitle>
      </CardHeader>
      <CardContent>
        <RedeemGiftForm
          :code="code"
          :redeeming="giftStore.redeeming"
          :error-text="giftStore.giftError"
          :redeemed-code="giftStore.redeemedGift?.code ?? null"
          :redeemed-discount="giftStore.redeemedGift?.discountBerries ?? null"
          @submit="onRedeem"
          @update:code="code = $event"
        />
      </CardContent>
    </Card>
  </main>
</template>
