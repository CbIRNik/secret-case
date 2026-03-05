<script setup lang="ts">
defineProps<{
  products: Array<{ id: string; title: string; priceMinor: number }>;
}>();

const emit = defineEmits<{
  add: [productId: string];
}>();
</script>

<template>
  <section class="grid gap-3">
    <article v-for="(product, index) in products" :key="product.id" class="rounded border p-3">
      <h2 class="font-medium">{{ product.title }}</h2>
      <p class="text-sm">{{ product.priceMinor / 100 }} RUB</p>
      <button
        type="button"
        :data-testid="`product-card-${index}-add-to-spin`"
        class="mt-2 rounded border px-3 py-1"
        @click="emit('add', product.id)"
      >
        Add to spin
      </button>
    </article>
  </section>
</template>
