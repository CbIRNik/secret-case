<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import IssueGiftForm from '~~/app/features/gifts/ui/IssueGiftForm.vue';

const core = useCore();
const sessionStore = core.stores.session();
const giftStore = core.stores.giftCodes();
const accessReady = ref(false);

const canIssue = computed(() => {
  const roles = sessionStore.user?.roles ?? [];
  return roles.includes('SELLER') || roles.includes('ADMIN');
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

onMounted(async () => {
  const isAuthenticated = await sessionStore.refreshMe();
  if (!isAuthenticated) {
    await navigateTo('/');
    return;
  }

  if (!canIssue.value) {
    await navigateTo('/');
    return;
  }

  accessReady.value = true;
});
</script>

<template>
  <main v-if="accessReady" class="mx-auto max-w-2xl p-6 space-y-6">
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
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
