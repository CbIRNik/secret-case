<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';

interface ProductRow {
  id: string;
  title: string;
  priceMinor: number;
  status?: string;
  source?: 'LOCAL' | 'WB';
}

const props = defineProps<{
  items: ProductRow[];
  busy?: boolean;
}>();

const emit = defineEmits<{
  update: [payload: { id: string; title: string; priceMinor: number }];
}>();

const drafts = ref<Record<string, { title: string; priceMinor: number }>>({});

watch(
  () => props.items,
  (next) => {
    const mapped: Record<string, { title: string; priceMinor: number }> = {};
    for (const item of next) {
      mapped[item.id] = {
        title: item.title,
        priceMinor: item.priceMinor,
      };
    }
    drafts.value = mapped;
  },
  { immediate: true, deep: true },
);
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>My products</CardTitle>
    </CardHeader>
    <CardContent class="space-y-2">
    <ul class="space-y-2">
      <li
        v-for="(item, index) in items"
        :key="item.id"
        class="space-y-2 rounded-md border px-3 py-2 text-sm"
      >
        <div class="flex items-center justify-between">
          <span data-testid="seller-product-row">{{ item.title }} | {{ item.priceMinor }}</span>
          <div class="flex items-center gap-2">
            <Badge :data-testid="`seller-product-source-${index}`" variant="secondary">{{ item.source ?? 'LOCAL' }}</Badge>
            <Badge variant="outline">{{ item.status ?? 'ACTIVE' }}</Badge>
          </div>
        </div>
        <div class="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
          <Input
            :data-testid="`seller-edit-title-${index}`"
            :data-product-id="item.id"
            :model-value="drafts[item.id]?.title ?? item.title"
            @update:model-value="drafts[item.id] = { title: String($event), priceMinor: drafts[item.id]?.priceMinor ?? item.priceMinor }"
          />
          <Input
            :data-testid="`seller-edit-price-${index}`"
            :data-product-id="item.id"
            type="number"
            min="1"
            :model-value="drafts[item.id]?.priceMinor ?? item.priceMinor"
            @update:model-value="drafts[item.id] = { title: drafts[item.id]?.title ?? item.title, priceMinor: Number($event) }"
          />
          <Button
            :data-testid="`seller-edit-save-${index}`"
            :data-product-id="item.id"
            variant="outline"
            size="sm"
            :disabled="busy"
            @click="emit('update', { id: item.id, title: drafts[item.id]?.title ?? item.title, priceMinor: drafts[item.id]?.priceMinor ?? item.priceMinor })"
          >
            Save
          </Button>
        </div>
      </li>
    </ul>
    <p v-if="items.length === 0" class="text-sm text-neutral-600">No products yet.</p>
    </CardContent>
  </Card>
</template>
