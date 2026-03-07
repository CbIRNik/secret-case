<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import SellerProductCreateForm from '~~/app/features/catalog/ui/SellerProductCreateForm.vue';
import SellerProductsList from '~~/app/features/catalog/ui/SellerProductsList.vue';

const core = useCore();
const sessionStore = core.stores.session();
const sellerCatalogStore = core.stores.sellerCatalog();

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

async function updateProduct(payload: { id: string; title: string; priceMinor: number }) {
  await sellerCatalogStore.updateProduct(payload.id, {
    title: payload.title,
    priceMinor: payload.priceMinor,
  });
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
    <Card>
      <CardHeader>
        <CardTitle>Seller catalog</CardTitle>
      </CardHeader>
      <CardContent class="space-y-6">
        <SellerProductCreateForm
          :title="title"
          :price-minor="priceMinor"
          :busy="sellerCatalogStore.busy"
          :error-text="sellerCatalogStore.errorText"
          @submit="createProduct"
          @update:title="title = $event"
          @update:price-minor="priceMinor = $event"
        />
        <SellerProductsList
          :items="sellerCatalogStore.items"
          :busy="sellerCatalogStore.busy"
          @update="updateProduct"
        />
      </CardContent>
    </Card>
  </main>
  <main v-else class="mx-auto max-w-2xl p-6">
    <p>Loading...</p>
  </main>
</template>
