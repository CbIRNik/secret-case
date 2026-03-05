<script setup lang="ts">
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
  <section class="rounded border p-4 space-y-3">
    <h2 class="text-lg font-medium">My products</h2>
    <ul class="space-y-2">
      <li
        v-for="item in items"
        :key="item.id"
        class="rounded border px-3 py-2 text-sm flex items-center justify-between"
      >
        <span data-testid="seller-product-row">{{ item.title }} | {{ item.priceMinor }} | {{ item.status ?? 'ACTIVE' }}</span>
      </li>
    </ul>
    <p v-if="items.length === 0" class="text-sm text-neutral-600">No products yet.</p>
  </section>
</template>
