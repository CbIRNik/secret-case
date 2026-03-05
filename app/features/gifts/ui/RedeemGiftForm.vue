<script setup lang="ts">
defineProps<{
  code: string;
  redeeming: boolean;
  errorText: string | null;
  redeemedCode: string | null;
  redeemedDiscount: number | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:code': [value: string];
}>();
</script>

<template>
  <section class="rounded border p-4 space-y-3">
    <input
      data-testid="gift-redeem-code"
      type="text"
      placeholder="Enter gift code"
      class="w-full rounded border px-2 py-1"
      :value="code"
      @input="emit('update:code', ($event.target as HTMLInputElement).value)"
    >

    <button type="button" data-testid="gift-redeem-submit" class="rounded border px-3 py-2" :disabled="redeeming" @click="emit('submit')">
      Redeem
    </button>

    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

    <div v-if="redeemedCode" class="rounded bg-neutral-100 p-3 space-y-1">
      <p data-testid="gift-redeem-result-code">{{ redeemedCode }}</p>
      <p data-testid="gift-redeem-result-discount">{{ redeemedDiscount }} berries</p>
    </div>
  </section>
</template>
