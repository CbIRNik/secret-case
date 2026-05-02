<script setup lang="ts">
import { ArrowLeft, Cherry, ImagePlus, Loader2, Package, Pencil, Plus, UploadCloud } from 'lucide-vue-next';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { useSellerCatalogPage } from '~~/app/features/catalog/model/useSellerCatalogPage';

const {
  isHydrated,
  title,
  priceMinor,
  createImages,
  editingId,
  editTitle,
  editPrice,
  editImages,
  isBusy,
  sellerItems,
  sellerCatalogStore,
  dragIndexCreate,
  dragIndexEdit,
  formatDualPriceMinor,
  reorderUrls,
  removeImage,
  onInputFiles,
  onDropFiles,
  createProduct,
  startEdit,
  cancelEdit,
  saveEdit,
} = useSellerCatalogPage();

const wbQuery = ref('');
const wbSearchOpen = ref(false);

function updateTitle(value: string | number) {
  title.value = String(value);
}

function updatePriceMinor(value: string | number) {
  const normalized = Number(value);
  priceMinor.value = Number.isFinite(normalized) ? normalized : 0;
}

function updateEditTitle(value: string | number) {
  editTitle.value = String(value);
}

function updateEditPrice(value: string | number) {
  const normalized = Number(value);
  editPrice.value = Number.isFinite(normalized) ? normalized : 0;
}

function updateWbQuery(value: string | number) {
  wbQuery.value = String(value);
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
    wbSearchOpen.value = false;
    wbQuery.value = '';
  }
}

async function syncWb() {
  await sellerCatalogStore.syncWb();
}
</script>

<template>
  <main class="min-h-screen pb-12">
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:px-6">
        <Button as-child variant="ghost" size="icon" class="h-8 w-8">
          <NuxtLink to="/">
            <ArrowLeft class="size-4" />
          </NuxtLink>
        </Button>
        <div>
          <h1 class="text-lg font-semibold">Seller catalog</h1>
          <p class="text-xs text-muted-foreground">Manage your product listings</p>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <Card class="surface-panel-elevated">
        <CardHeader>
          <div class="flex items-center gap-2">
            <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Plus class="size-5 text-primary" />
            </div>
            <div>
              <CardTitle>Add Product</CardTitle>
              <CardDescription>Create a new product for the catalog</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent class="space-y-4">
          <div v-if="!isHydrated" class="space-y-4">
            <div class="h-10 animate-pulse rounded bg-muted" />
            <div class="h-10 animate-pulse rounded bg-muted" />
            <div class="h-24 animate-pulse rounded bg-muted" />
          </div>

          <div v-else class="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div class="flex-1 space-y-2">
              <Label for="seller-product-title-input">Product Title</Label>
              <Input
                id="seller-product-title-input"
                :model-value="title"
                data-testid="seller-product-title"
                placeholder="Enter product title"
                @update:model-value="updateTitle"
              />
            </div>
            <div class="w-full space-y-2 sm:w-40">
              <Label for="seller-product-price-input">Price (RUB minor)</Label>
              <Input
                id="seller-product-price-input"
                :model-value="priceMinor"
                data-testid="seller-product-price"
                type="number"
                min="100"
                step="100"
                @update:model-value="updatePriceMinor"
              />
            </div>
            <Button
              data-testid="seller-product-create"
              :disabled="isBusy || !title.trim() || priceMinor < 100"
              class="gap-2"
              @click="createProduct"
            >
              <Loader2 v-if="isBusy" class="size-4 animate-spin" />
              <Plus v-else class="size-4" />
              Add
            </Button>
          </div>

          <div
            v-if="isHydrated"
            class="rounded-lg border border-dashed p-4"
            @dragover.prevent
            @drop="onDropFiles($event, 'create')"
          >
            <div class="flex items-center gap-2 text-sm text-muted-foreground">
              <UploadCloud class="size-4" />
              Drag and drop images here or upload manually
            </div>
            <div class="mt-3">
              <input type="file" accept="image/*" multiple @change="onInputFiles($event, 'create')" />
            </div>
          </div>

          <ul v-if="createImages.length" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <li
              v-for="(url, index) in createImages"
              :key="url"
              draggable="true"
              class="space-y-2 rounded-md border p-2"
              @dragstart="dragIndexCreate = index"
              @dragover.prevent
              @drop="reorderUrls('create', dragIndexCreate ?? -1, index)"
            >
              <img :src="url" alt="" class="h-24 w-full rounded object-cover" />
              <div class="flex justify-between text-xs text-muted-foreground">
                <span>#{{ index + 1 }}</span>
                <button type="button" @click="removeImage('create', index)">Remove</button>
              </div>
            </li>
          </ul>

          <Alert v-if="sellerCatalogStore.errorText" variant="destructive">
            <AlertTitle>Upload error</AlertTitle>
            <AlertDescription>{{ sellerCatalogStore.errorText }}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Card class="surface-panel">
        <CardHeader>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <Package class="size-5 text-muted-foreground" />
              <CardTitle>Your Products</CardTitle>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{{ sellerCatalogStore.items.length }} items</Badge>
              <Button
                v-if="isHydrated"
                type="button"
                variant="outline"
                data-testid="seller-wb-open-search"
                @click="wbSearchOpen = !wbSearchOpen"
              >
                {{ wbSearchOpen ? 'Скрыть WB поиск' : 'Добавить с WB' }}
              </Button>
              <Button
                v-if="isHydrated"
                type="button"
                variant="outline"
                data-testid="seller-wb-sync"
                :disabled="sellerCatalogStore.busy"
                @click="syncWb"
              >
                Синхронизировать WB
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div v-if="isHydrated && wbSearchOpen" class="mb-4 space-y-3 rounded-lg border bg-muted/20 p-4">
            <div>
              <p class="font-medium">Поиск товаров WB</p>
              <p class="text-sm text-muted-foreground">
                Найдите товар по WB каталогу и добавьте его в свой список.
              </p>
            </div>
            <div class="flex gap-2">
              <Input
                :model-value="wbQuery"
                data-testid="seller-wb-query"
                placeholder="Например, наушники"
                @update:model-value="updateWbQuery"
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

          <div
            v-if="sellerCatalogStore.busy && sellerCatalogStore.items.length === 0"
            class="space-y-3"
          >
            <div class="h-20 animate-pulse rounded bg-muted" />
            <div class="h-20 animate-pulse rounded bg-muted" />
          </div>

          <div v-else-if="sellerCatalogStore.items.length === 0" class="py-8 text-center text-muted-foreground">
            <Package class="mx-auto mb-2 size-8" />
            <p>No products yet. Create your first product above.</p>
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="(item, index) in sellerItems"
              :key="item.id"
              class="space-y-3 rounded-lg border p-4"
            >
              <template v-if="editingId === item.id">
                <div class="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    :model-value="editTitle"
                    :data-testid="`seller-edit-title-${index}`"
                    class="flex-1"
                    placeholder="Title"
                    @update:model-value="updateEditTitle"
                  />
                  <Input
                    :model-value="editPrice"
                    :data-testid="`seller-edit-price-${index}`"
                    type="number"
                    class="w-32"
                    min="100"
                    @update:model-value="updateEditPrice"
                  />
                  <Button :data-testid="`seller-edit-save-${index}`" size="sm" @click="saveEdit">Save</Button>
                  <Button size="sm" variant="ghost" @click="cancelEdit">Cancel</Button>
                </div>

                <div class="rounded-lg border border-dashed p-3" @dragover.prevent @drop="onDropFiles($event, 'edit')">
                  <div class="flex items-center gap-2 text-sm text-muted-foreground">
                    <ImagePlus class="size-4" />
                    Add / reorder product images
                  </div>
                  <input class="mt-2" type="file" accept="image/*" multiple @change="onInputFiles($event, 'edit')" />
                </div>
                <ul v-if="editImages.length" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <li
                    v-for="(url, editIndex) in editImages"
                    :key="url"
                    draggable="true"
                    class="space-y-2 rounded-md border p-2"
                    @dragstart="dragIndexEdit = editIndex"
                    @dragover.prevent
                    @drop="reorderUrls('edit', dragIndexEdit ?? -1, editIndex)"
                  >
                    <img :src="url" alt="" class="h-24 w-full rounded object-cover" />
                    <div class="flex justify-between text-xs text-muted-foreground">
                      <span>#{{ editIndex + 1 }}</span>
                      <button type="button" @click="removeImage('edit', editIndex)">Remove</button>
                    </div>
                  </li>
                </ul>
              </template>

              <template v-else>
                <div class="flex items-center justify-between gap-4">
                  <div class="min-w-0 flex-1">
                    <p data-testid="seller-product-row" class="truncate font-medium">{{ item.title }}</p>
                    <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{{ item.id }}</span>
                      <Badge :data-testid="`seller-product-source-${index}`" variant="secondary">{{ item.source ?? 'LOCAL' }}</Badge>
                    </div>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="flex items-center gap-1.5">
                      <Cherry class="size-4 text-primary" />
                      <span class="tabular-nums font-semibold">{{ formatDualPriceMinor(item.priceMinor) }}</span>
                    </div>
                    <Button variant="ghost" size="icon" class="h-8 w-8" @click="startEdit(item)">
                      <Pencil class="size-4" />
                    </Button>
                  </div>
                </div>
                <div v-if="(item.imageUrls ?? []).length" class="grid grid-cols-4 gap-2">
                  <img
                    v-for="url in item.imageUrls ?? []"
                    :key="url"
                    :src="url"
                    alt=""
                    class="h-16 w-full rounded object-cover"
                  />
                </div>
              </template>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </main>
</template>
