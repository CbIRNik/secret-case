<script setup lang="ts">
defineProps<{
  maxUses: number;
  discountBerries: number;
  ttlHours: number;
  creating: boolean;
  errorText: string | null;
  createdCode: string | null;
  createdDiscount: number | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:maxUses': [value: number];
  'update:discountBerries': [value: number];
  'update:ttlHours': [value: number];
}>();
</script>

<template>
  <section class="rounded border p-4 space-y-3">
    <label class="block space-y-1">
      <span class="text-sm">Max uses</span>
      <input
        data-testid="gift-max-uses"
        type="number"
        min="1"
        class="w-full rounded border px-2 py-1"
        :value="maxUses"
        @input="emit('update:maxUses', Number(($event.target as HTMLInputElement).value))"
      >
    </label>

    <label class="block space-y-1">
      <span class="text-sm">Discount (berries)</span>
      <input
        data-testid="gift-discount"
        type="number"
        min="1"
        class="w-full rounded border px-2 py-1"
        :value="discountBerries"
        @input="emit('update:discountBerries', Number(($event.target as HTMLInputElement).value))"
      >
    </label>

    <label class="block space-y-1">
      <span class="text-sm">TTL hours (optional)</span>
      <input
        data-testid="gift-ttl"
        type="number"
        min="0"
        class="w-full rounded border px-2 py-1"
        :value="ttlHours"
        @input="emit('update:ttlHours', Number(($event.target as HTMLInputElement).value))"
      >
    </label>

    <button type="button" data-testid="gift-create" class="rounded border px-3 py-2" :disabled="creating" @click="emit('submit')">
      Create gift code
    </button>

    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

    <div v-if="createdCode" class="rounded bg-neutral-100 p-3 space-y-1">
      <p data-testid="gift-created-code">{{ createdCode }}</p>
      <p data-testid="gift-created-discount">{{ createdDiscount }} berries</p>
    </div>
  </section>
</template>
