<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Badge } from '~/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '~/components/ui/dialog';
import SellerProductCreateForm from '~~/app/features/catalog/ui/SellerProductCreateForm.vue';
import SellerProductsList from '~~/app/features/catalog/ui/SellerProductsList.vue';

const core = useCore();
const sessionStore = core.stores.session();
const sellerCatalogStore = core.stores.sellerCatalog();

const accessReady = ref(false);
const title = ref('');
const priceMinor = ref(100);
const wbQuery = ref('');
const wbDialogOpen = ref(false);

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

async function searchWb() {
  if (wbQuery.value.trim().length < 2) {
    return;
  }
  await sellerCatalogStore.searchWb(wbQuery.value);
}

async function addFromWb(wbProductId: string) {
  await sellerCatalogStore.addFromWb(wbProductId);
  if (!sellerCatalogStore.errorText) {
    wbDialogOpen.value = false;
    wbQuery.value = '';
  }
}

async function syncWb() {
  await sellerCatalogStore.syncWb();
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
        <div class="flex flex-wrap items-center gap-2">
          <Dialog v-model:open="wbDialogOpen">
            <DialogTrigger as-child>
              <Button type="button" variant="outline" data-testid="seller-wb-open-search">Добавить с WB</Button>
            </DialogTrigger>
            <DialogContent class="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Поиск товаров WB</DialogTitle>
                <DialogDescription>
                  Найдите товар по WB каталогу и добавьте его в свой список.
                </DialogDescription>
              </DialogHeader>
              <div class="space-y-3">
                <div class="flex gap-2">
                  <Input
                    v-model="wbQuery"
                    data-testid="seller-wb-query"
                    placeholder="Например, наушники"
                    @keydown.enter.prevent="searchWb"
                  />
                  <Button type="button" data-testid="seller-wb-search" :disabled="sellerCatalogStore.busy" @click="searchWb">
                    Найти
                  </Button>
                </div>
                <ul class="space-y-2">
                  <li
                    v-for="item in sellerCatalogStore.wbSearchItems"
                    :key="item.id"
                    class="flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-sm"
                  >
                    <div class="space-y-1">
                      <p class="font-medium">{{ item.title }}</p>
                      <div class="flex items-center gap-2 text-xs text-neutral-600">
                        <Badge variant="secondary">WB</Badge>
                        <span>{{ item.priceMinor }} ₽</span>
                        <span v-if="item.category">{{ item.category }}</span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      :data-testid="`seller-wb-add-${item.sourceRef ?? item.id}`"
                      :disabled="sellerCatalogStore.busy || !item.sourceRef"
                      @click="addFromWb(item.sourceRef ?? '')"
                    >
                      Добавить
                    </Button>
                  </li>
                </ul>
                <p v-if="sellerCatalogStore.wbSearchItems.length === 0" class="text-sm text-neutral-600">
                  Выполните поиск, чтобы увидеть результаты.
                </p>
              </div>
            </DialogContent>
          </Dialog>
          <Button type="button" variant="outline" data-testid="seller-wb-sync" :disabled="sellerCatalogStore.busy" @click="syncWb">
            Синхронизировать WB
          </Button>
        </div>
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
