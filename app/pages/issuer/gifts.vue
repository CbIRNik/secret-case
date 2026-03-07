<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import IssueGiftForm from '~~/app/features/gifts/ui/IssueGiftForm.vue';

const core = useCore();
const giftStore = core.stores.giftCodes();

definePageMeta({
  middleware: ['seller'],
});

const maxUses = ref(1);
const discountBerries = ref(50);
const ttlHours = ref(0);

async function onCreateGift() {
  await giftStore.createGift({
    maxUses: maxUses.value,
    discountBerries: discountBerries.value,
    ttlHours: ttlHours.value > 0 ? ttlHours.value : undefined,
  });
}

</script>

<template>
  <main class="mx-auto max-w-2xl p-6 space-y-6">
    <Card>
      <CardHeader>
        <CardTitle>Issue Gift Codes</CardTitle>
      </CardHeader>
      <CardContent>
        <IssueGiftForm
          :max-uses="maxUses"
          :discount-berries="discountBerries"
          :ttl-hours="ttlHours"
          :creating="giftStore.creating"
          :error-text="giftStore.giftError"
          :created-code="giftStore.createdGift?.code ?? null"
          :created-discount="giftStore.createdGift?.discountBerries ?? null"
          @submit="onCreateGift"
          @update:max-uses="maxUses = $event"
          @update:discount-berries="discountBerries = $event"
          @update:ttl-hours="ttlHours = $event"
        />
      </CardContent>
    </Card>
  </main>
</template>
