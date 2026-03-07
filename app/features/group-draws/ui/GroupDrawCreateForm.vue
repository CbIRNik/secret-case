<script setup lang="ts">
const emit = defineEmits<{
  submit: [payload: {
    title: string;
    minParticipants: number;
    maxParticipants: number | null;
    scheduledAt: string | null;
    underfillAction: 'EXTEND' | 'CANCEL';
    items: Array<{ productId: string }>;
  }];
}>();

const title = ref('Daily Group Draw');
const minParticipants = ref(2);
const maxParticipants = ref(10);
const scheduledAt = ref('');
const underfillAction = ref<'EXTEND' | 'CANCEL'>('EXTEND');
const itemsRaw = ref('prd_1,prd_2');

function onSubmit() {
  const items = itemsRaw.value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((productId) => ({ productId }));

  emit('submit', {
    title: title.value,
    minParticipants: minParticipants.value,
    maxParticipants: Number.isFinite(maxParticipants.value) ? maxParticipants.value : null,
    scheduledAt: scheduledAt.value || null,
    underfillAction: underfillAction.value,
    items,
  });
}
</script>

<template>
  <form class="space-y-3 rounded-lg border p-4" data-testid="group-draw-create-form" @submit.prevent="onSubmit">
    <h3 class="text-sm font-semibold">Create group draw</h3>
    <input v-model="title" class="w-full rounded border px-3 py-2 text-sm" placeholder="Title" data-testid="group-draw-create-title">
    <div class="grid grid-cols-2 gap-2">
      <input v-model.number="minParticipants" type="number" min="1" class="rounded border px-3 py-2 text-sm" placeholder="Min participants">
      <input v-model.number="maxParticipants" type="number" min="1" class="rounded border px-3 py-2 text-sm" placeholder="Max participants">
    </div>
    <input v-model="scheduledAt" type="datetime-local" class="w-full rounded border px-3 py-2 text-sm">
    <select v-model="underfillAction" class="w-full rounded border px-3 py-2 text-sm">
      <option value="EXTEND">Underfill: extend</option>
      <option value="CANCEL">Underfill: cancel</option>
    </select>
    <input
      v-model="itemsRaw"
      class="w-full rounded border px-3 py-2 text-sm"
      placeholder="Product IDs, comma separated"
      data-testid="group-draw-create-items"
    >
    <button class="rounded bg-black px-3 py-2 text-sm text-white" type="submit" data-testid="group-draw-create-submit">
      Create
    </button>
  </form>
</template>
