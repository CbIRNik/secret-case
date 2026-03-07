<script setup lang="ts">
import { ArrowLeft, Cherry, ImagePlus, Loader2, Package, Pencil, Plus, UploadCloud } from 'lucide-vue-next';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

interface ProductRow {
  id: string;
  title: string;
  priceMinor: number;
  imageUrls?: string[];
}

const core = useCore();
const sellerCatalogStore = core.stores.sellerCatalog();

const title = ref('');
const priceMinor = ref(10000);
const createImages = ref<string[]>([]);
const editingId = ref<string | null>(null);
const editTitle = ref('');
const editPrice = ref(0);
const editImages = ref<string[]>([]);
const uploadingImages = ref(false);
const dragIndexCreate = ref<number | null>(null);
const dragIndexEdit = ref<number | null>(null);
const sellerItems = computed(() => sellerCatalogStore.items as ProductRow[]);

definePageMeta({
  middleware: ['seller'],
});

const isBusy = computed(() => sellerCatalogStore.busy || uploadingImages.value);

function reorderUrls(target: 'create' | 'edit', from: number, to: number) {
  const ref = target === 'create' ? createImages : editImages;
  if (from === to || from < 0 || to < 0 || from >= ref.value.length || to >= ref.value.length) {
    return;
  }

  const next = ref.value.slice();
  const [moved] = next.splice(from, 1);
  if (!moved) {
    return;
  }
  next.splice(to, 0, moved);
  ref.value = next;
}

function removeImage(target: 'create' | 'edit', index: number) {
  const ref = target === 'create' ? createImages : editImages;
  ref.value = ref.value.filter((_, i) => i !== index);
}

async function uploadFiles(files: File[], target: 'create' | 'edit') {
  if (!files.length) {
    return;
  }

  const ref = target === 'create' ? createImages : editImages;
  uploadingImages.value = true;
  try {
    const uploaded = await Promise.all(files.map((file) => core.api.files.uploadImage(file)));
    ref.value = [...ref.value, ...uploaded.map((entry) => entry.file.url)];
  } catch (error) {
    sellerCatalogStore.errorText = (error as Error).message;
  } finally {
    uploadingImages.value = false;
  }
}

async function onInputFiles(event: Event, target: 'create' | 'edit') {
  const input = event.target as HTMLInputElement;
  if (!input.files?.length) {
    return;
  }

  await uploadFiles(Array.from(input.files), target);
  input.value = '';
}

async function onDropFiles(event: DragEvent, target: 'create' | 'edit') {
  event.preventDefault();
  const files = Array.from(event.dataTransfer?.files ?? []);
  const onlyImages = files.filter((file) => file.type.startsWith('image/'));
  await uploadFiles(onlyImages, target);
}

async function createProduct() {
  await sellerCatalogStore.createProduct({
    title: title.value,
    priceMinor: priceMinor.value,
    imageUrls: createImages.value,
  });
  if (!sellerCatalogStore.errorText) {
    title.value = '';
    priceMinor.value = 10000;
    createImages.value = [];
  }
}

function startEdit(item: ProductRow) {
  editingId.value = item.id;
  editTitle.value = item.title;
  editPrice.value = item.priceMinor;
  editImages.value = (item.imageUrls ?? []).slice();
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit() {
  if (!editingId.value) return;
  await sellerCatalogStore.updateProduct(editingId.value, {
    title: editTitle.value,
    priceMinor: editPrice.value,
    imageUrls: editImages.value,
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
          <div class="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div class="flex-1 space-y-2">
              <Label for="title">Product Title</Label>
              <Input id="title" v-model="title" placeholder="Enter product title" />
            </div>
            <div class="w-full space-y-2 sm:w-40">
              <Label for="price">Price (RUB minor)</Label>
              <Input id="price" v-model.number="priceMinor" type="number" min="100" step="100" />
            </div>
            <Button :disabled="isBusy || !title.trim()" class="gap-2" @click="createProduct">
              <Loader2 v-if="isBusy" class="size-4 animate-spin" />
              <Plus v-else class="size-4" />
              Add
            </Button>
          </div>

          <div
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
              v-for="item in sellerItems"
              :key="item.id"
              class="space-y-3 rounded-lg border p-4"
            >
              <template v-if="editingId === item.id">
                <div class="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <Input v-model="editTitle" class="flex-1" placeholder="Title" />
                  <Input v-model.number="editPrice" type="number" class="w-32" min="100" />
                  <Button size="sm" @click="saveEdit">Save</Button>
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
                    v-for="(url, index) in editImages"
                    :key="url"
                    draggable="true"
                    class="space-y-2 rounded-md border p-2"
                    @dragstart="dragIndexEdit = index"
                    @dragover.prevent
                    @drop="reorderUrls('edit', dragIndexEdit ?? -1, index)"
                  >
                    <img :src="url" alt="" class="h-24 w-full rounded object-cover" />
                    <div class="flex justify-between text-xs text-muted-foreground">
                      <span>#{{ index + 1 }}</span>
                      <button type="button" @click="removeImage('edit', index)">Remove</button>
                    </div>
                  </li>
                </ul>
              </template>

              <template v-else>
                <div class="flex items-center justify-between gap-4">
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium">{{ item.title }}</p>
                    <p class="text-xs text-muted-foreground">{{ item.id }}</p>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="flex items-center gap-1.5">
                      <Cherry class="size-4 text-primary" />
                      <span class="tabular-nums font-semibold">{{ (item.priceMinor / 100).toLocaleString() }}</span>
                      <span class="text-xs text-muted-foreground">RUB</span>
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
