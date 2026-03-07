<script setup lang="ts">
import { ArrowLeft, Package, Plus } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Badge } from '~/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { AlertCircle, Loader2, Pencil, Cherry } from 'lucide-vue-next';

const core = useCore();
const sellerCatalogStore = core.stores.sellerCatalog();

const title = ref('');
const priceMinor = ref(10000);
const editingId = ref<string | null>(null);
const editTitle = ref('');
const editPrice = ref(0);

definePageMeta({
  middleware: ['seller'],
});

async function createProduct() {
  await sellerCatalogStore.createProduct({
    title: title.value,
    priceMinor: priceMinor.value,
  });
  if (!sellerCatalogStore.errorText) {
    title.value = '';
    priceMinor.value = 10000;
  }
}

function startEdit(item: { id: string; title: string; priceMinor: number }) {
  editingId.value = item.id;
  editTitle.value = item.title;
  editPrice.value = item.priceMinor;
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit() {
  if (!editingId.value) return;
  await sellerCatalogStore.updateProduct(editingId.value, {
    title: editTitle.value,
    priceMinor: editPrice.value,
  });
  if (!sellerCatalogStore.errorText) {
    editingId.value = null;
  }
}

await callOnce('seller-catalog-bootstrap', async () => {
  await sellerCatalogStore.refreshMine();
});
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:px-6">
        <Button as-child variant="ghost" size="icon" class="h-8 w-8">
          <NuxtLink to="/">
            <ArrowLeft class="size-4" />
          </NuxtLink>
        </Button>
        <div>
          <h1 class="text-lg font-semibold">Seller Catalog</h1>
          <p class="text-xs text-muted-foreground">Manage your product listings</p>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6 space-y-6">
      <!-- Create Form -->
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
        <CardContent>
          <div class="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div class="flex-1 space-y-2">
              <Label for="title">Product Title</Label>
              <Input
                id="title"
                v-model="title"
                placeholder="Enter product title"
              />
            </div>
            <div class="w-full sm:w-40 space-y-2">
              <Label for="price">Price (RUB minor)</Label>
              <Input
                id="price"
                type="number"
                v-model.number="priceMinor"
                min="100"
                step="100"
              />
            </div>
            <Button 
              :disabled="sellerCatalogStore.busy || !title.trim()"
              class="gap-2"
              @click="createProduct"
            >
              <Loader2 v-if="sellerCatalogStore.busy" class="size-4 animate-spin" />
              <Plus v-else class="size-4" />
              Add
            </Button>
          </div>

          <Alert v-if="sellerCatalogStore.errorText" variant="destructive" class="mt-4">
            <AlertCircle class="size-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{{ sellerCatalogStore.errorText }}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <!-- Product List -->
      <Card class="surface-panel">
        <CardHeader>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <Package class="size-5 text-muted-foreground" />
              <CardTitle>Your Products</CardTitle>
            </div>
            <Badge variant="secondary">{{ sellerCatalogStore.items.length }} items</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div v-if="sellerCatalogStore.items.length === 0" class="py-8 text-center text-muted-foreground">
            <Package class="mx-auto mb-2 size-8" />
            <p>No products yet. Create your first product above.</p>
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="item in sellerCatalogStore.items"
              :key="item.id"
              class="flex items-center justify-between gap-4 rounded-lg border p-4"
            >
              <template v-if="editingId === item.id">
                <div class="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    v-model="editTitle"
                    class="flex-1"
                    placeholder="Title"
                  />
                  <Input
                    v-model.number="editPrice"
                    type="number"
                    class="w-32"
                    min="100"
                  />
                </div>
                <div class="flex gap-2">
                  <Button size="sm" @click="saveEdit">Save</Button>
                  <Button size="sm" variant="ghost" @click="cancelEdit">Cancel</Button>
                </div>
              </template>

              <template v-else>
                <div class="min-w-0 flex-1">
                  <p class="font-medium truncate">{{ item.title }}</p>
                  <p class="text-xs text-muted-foreground">{{ item.id }}</p>
                </div>
                <div class="flex items-center gap-3">
                  <div class="flex items-center gap-1.5">
                    <Cherry class="size-4 text-primary" />
                    <span class="font-semibold tabular-nums">{{ (item.priceMinor / 100).toLocaleString() }}</span>
                    <span class="text-xs text-muted-foreground">RUB</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    class="h-8 w-8"
                    @click="startEdit(item)"
                  >
                    <Pencil class="size-4" />
                  </Button>
                </div>
              </template>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </main>
</template>
