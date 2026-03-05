<script setup lang="ts">
defineProps<{
  title: string;
  priceMinor: number;
  busy: boolean;
  errorText: string | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:title': [value: string];
  'update:priceMinor': [value: number];
}>();
</script>

<template>
  <section class="rounded border p-4 space-y-3">
    <h2 class="text-lg font-medium">Create product</h2>
    <label class="block space-y-1">
      <span class="text-sm">Title</span>
      <input
        data-testid="seller-product-title"
        type="text"
        class="w-full rounded border px-2 py-1"
        :value="title"
        @input="emit('update:title', ($event.target as HTMLInputElement).value)"
      >
    </label>
    <label class="block space-y-1">
      <span class="text-sm">Price (minor units)</span>
      <input
        data-testid="seller-product-price"
        type="number"
        min="1"
        class="w-full rounded border px-2 py-1"
        :value="priceMinor"
        @input="emit('update:priceMinor', Number(($event.target as HTMLInputElement).value))"
      >
    </label>
    <button
      type="button"
      data-testid="seller-product-create"
      class="rounded border px-3 py-2"
      :disabled="busy"
      @click="emit('submit')"
    >
      Create
    </button>
    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>
  </section>
</template>
