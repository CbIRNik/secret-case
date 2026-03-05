<script setup lang="ts">
import { useGiftCodesStore, useSessionStore } from '~~/core/stores';

const sessionStore = useSessionStore();
const giftStore = useGiftCodesStore();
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
    <h1 class="text-3xl font-semibold">Issue Gift Codes</h1>

    <section class="rounded border p-4 space-y-3">
      <label class="block space-y-1">
        <span class="text-sm">Max uses</span>
        <input v-model.number="maxUses" data-testid="gift-max-uses" type="number" min="1" class="w-full rounded border px-2 py-1">
      </label>

      <label class="block space-y-1">
        <span class="text-sm">Discount (berries)</span>
        <input v-model.number="discountBerries" data-testid="gift-discount" type="number" min="1" class="w-full rounded border px-2 py-1">
      </label>

      <label class="block space-y-1">
        <span class="text-sm">TTL hours (optional)</span>
        <input v-model.number="ttlHours" data-testid="gift-ttl" type="number" min="0" class="w-full rounded border px-2 py-1">
      </label>

      <button
        type="button"
        data-testid="gift-create"
        class="rounded border px-3 py-2"
        :disabled="giftStore.creating"
        @click="onCreateGift"
      >
        Create gift code
      </button>

      <p v-if="giftStore.giftError" class="text-sm text-red-600">{{ giftStore.giftError }}</p>

      <div v-if="giftStore.createdGift" class="rounded bg-neutral-100 p-3 space-y-1">
        <p data-testid="gift-created-code">{{ giftStore.createdGift.code }}</p>
        <p data-testid="gift-created-discount">{{ giftStore.createdGift.discountBerries }} berries</p>
      </div>
    </section>
  </main>
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
