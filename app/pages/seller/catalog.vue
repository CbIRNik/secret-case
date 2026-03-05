<script setup lang="ts">
import SellerProductCreateForm from '~~/app/features/catalog/ui/SellerProductCreateForm.vue';
import SellerProductsList from '~~/app/features/catalog/ui/SellerProductsList.vue';
import { useSellerCatalogStore, useSessionStore } from '~~/core/stores';

const sessionStore = useSessionStore();
const sellerCatalogStore = useSellerCatalogStore();

const accessReady = ref(false);
const title = ref('');
const priceMinor = ref(100);

const canAccess = computed(() => {
  const roles = sessionStore.user?.roles ?? [];
  return roles.includes('SELLER') || roles.includes('ADMIN');
});

async function createProduct() {
  await sellerCatalogStore.createProduct({
    title: title.value,
    priceMinor: priceMinor.value,
  });
  if (!sellerCatalogStore.errorText) {
    title.value = '';
    priceMinor.value = 100;
  }
}

onMounted(async () => {
  const authenticated = await sessionStore.refreshMe();
  if (!authenticated || !canAccess.value) {
    await navigateTo('/');
    return;
  }

  await sellerCatalogStore.refreshMine();
  accessReady.value = true;
});
</script>

<template>
  <main v-if="accessReady" class="mx-auto max-w-2xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">Seller catalog</h1>
    <SellerProductCreateForm
      :title="title"
      :price-minor="priceMinor"
      :busy="sellerCatalogStore.busy"
      :error-text="sellerCatalogStore.errorText"
      @submit="createProduct"
      @update:title="title = $event"
      @update:price-minor="priceMinor = $event"
    />
    <SellerProductsList :items="sellerCatalogStore.items" />
  </main>
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
