<script setup lang="ts">
defineProps<{
  joining?: boolean;
  canJoin: boolean;
}>();

const emit = defineEmits<{
  join: [];
}>();
</script>

<template>
  <button
    class="rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
    :disabled="!canJoin || joining"
    data-testid="group-draw-join-submit"
    @click="emit('join')"
  >
    {{ joining ? 'Joining…' : 'Join draw' }}
  </button>
</template>
