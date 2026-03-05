<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';

interface ProductRow {
  id: string;
  title: string;
  priceMinor: number;
  status?: string;
}

defineProps<{
  items: ProductRow[];
}>();
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>My products</CardTitle>
    </CardHeader>
    <CardContent class="space-y-2">
    <ul class="space-y-2">
      <li
        v-for="item in items"
        :key="item.id"
        class="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
      >
        <span data-testid="seller-product-row">{{ item.title }} | {{ item.priceMinor }}</span>
        <Badge variant="outline">{{ item.status ?? 'ACTIVE' }}</Badge>
      </li>
    </ul>
    <p v-if="items.length === 0" class="text-sm text-neutral-600">No products yet.</p>
    </CardContent>
  </Card>
</template>
