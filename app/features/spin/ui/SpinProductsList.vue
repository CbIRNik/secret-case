<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, Plus, X, Search, Cherry } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Badge } from '~/components/ui/badge';

const props = defineProps<{
  products: Array<{ id: string; title: string; priceMinor: number }>;
  selectedIds?: string[];
  excludedIds?: string[];
  maxItems?: number;
}>();

const emit = defineEmits<{
  add: [productId: string];
  remove: [productId: string];
  exclude: [productId: string];
  include: [productId: string];
}>();

const searchQuery = ref('');

const maxItemsLimit = computed(() => props.maxItems ?? 20);
const selectedCount = computed(() => props.selectedIds?.length ?? 0);
const canAddMore = computed(() => selectedCount.value < maxItemsLimit.value);

const filteredProducts = computed(() => {
  if (!searchQuery.value.trim()) return props.products;
  const query = searchQuery.value.toLowerCase();
  return props.products.filter(p => 
    p.title.toLowerCase().includes(query) || 
    p.id.toLowerCase().includes(query)
  );
});

const isSelected = (id: string) => props.selectedIds?.includes(id) ?? false;
const isExcluded = (id: string) => props.excludedIds?.includes(id) ?? false;

function toggleItem(product: { id: string }) {
  if (isSelected(product.id)) {
    emit('remove', product.id);
  } else if (canAddMore.value) {
    emit('add', product.id);
  }
}

function toggleExclusion(product: { id: string }) {
  if (isExcluded(product.id)) {
    emit('include', product.id);
  } else {
    emit('exclude', product.id);
  }
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header with search and count -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3">
        <h3 class="text-lg font-semibold">Select Items</h3>
        <Badge 
          :variant="selectedCount >= maxItemsLimit ? 'destructive' : 'secondary'"
          class="tabular-nums"
        >
          {{ selectedCount }} / {{ maxItemsLimit }}
        </Badge>
      </div>
      
      <div class="relative w-full sm:w-64">
        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input 
          v-model="searchQuery" 
          class="pl-9" 
          placeholder="Search items..." 
        />
      </div>
    </div>

    <!-- Products Grid -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <button
        v-for="(product, index) in filteredProducts"
        :key="product.id"
        type="button"
        class="spin-card text-left transition-all"
        :class="{
          'spin-card-selected': isSelected(product.id) && !isExcluded(product.id),
          'spin-card-excluded': isExcluded(product.id),
          'hover:border-primary/50 cursor-pointer': !isSelected(product.id) && canAddMore,
          'cursor-not-allowed opacity-50': !isSelected(product.id) && !canAddMore,
        }"
        :data-testid="`product-card-${index}`"
        :disabled="!isSelected(product.id) && !canAddMore"
        @click="toggleItem(product)"
      >
        <!-- Selection indicator -->
        <div 
          class="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full transition-all"
          :class="isSelected(product.id) ? 'bg-primary text-primary-foreground' : 'bg-muted'"
        >
          <Check v-if="isSelected(product.id)" class="size-3.5" />
          <Plus v-else class="size-3.5 text-muted-foreground" />
        </div>

        <!-- Product info -->
        <div class="pr-8">
          <p class="line-clamp-2 text-sm font-medium leading-snug">{{ product.title }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ product.id }}</p>
        </div>

        <!-- Price and exclude toggle -->
        <div class="mt-3 flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <Cherry class="size-3.5 text-primary" />
            <span class="text-sm font-semibold tabular-nums">{{ (product.priceMinor / 100).toLocaleString() }}</span>
            <span class="text-xs text-muted-foreground">RUB</span>
          </div>

          <Button
            v-if="isSelected(product.id)"
            type="button"
            size="sm"
            :variant="isExcluded(product.id) ? 'default' : 'ghost'"
            class="h-7 gap-1 text-xs"
            :class="isExcluded(product.id) ? '' : 'text-muted-foreground hover:text-destructive'"
            @click.stop="toggleExclusion(product)"
          >
            <X v-if="!isExcluded(product.id)" class="size-3" />
            <Plus v-else class="size-3" />
            {{ isExcluded(product.id) ? 'Include' : 'Exclude' }}
          </Button>
        </div>
      </button>
    </div>

    <!-- Empty state -->
    <div v-if="filteredProducts.length === 0" class="py-12 text-center">
      <p class="text-muted-foreground">No items match your search.</p>
    </div>
  </div>
</template>
