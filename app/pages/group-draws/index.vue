<script setup lang="ts">
import GroupDrawCreateForm from '~~/app/features/group-draws/ui/GroupDrawCreateForm.vue';
import GroupDrawsList from '~~/app/features/group-draws/ui/GroupDrawsList.vue';

definePageMeta({
  middleware: ['auth'],
});

const core = useCore();
const sessionStore = core.stores.session();
const groupDrawStore = core.stores.groupDraws();

const canCreate = computed(() => sessionStore.user?.roles.includes('ADMIN') ?? false);

await callOnce('group-draws-list', async () => {
  await groupDrawStore.refreshList();
});

async function handleCreate(payload: {
  title: string;
  minParticipants: number;
  maxParticipants: number | null;
  scheduledAt: string | null;
  underfillAction: 'EXTEND' | 'CANCEL';
  items: Array<{ productId: string }>;
}) {
  await groupDrawStore.create(payload);
}
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-6">
    <header class="space-y-1">
      <h1 class="text-2xl font-semibold">Group Draws</h1>
      <p class="text-sm text-muted-foreground">
        Join shared draws and wait for scheduled finalization.
      </p>
      <p v-if="groupDrawStore.errorText" class="text-sm text-red-600">{{ groupDrawStore.errorText }}</p>
    </header>

    <GroupDrawCreateForm v-if="canCreate" @submit="handleCreate" />
    <GroupDrawsList :items="groupDrawStore.items" :loading="groupDrawStore.loading" />
  </main>
</template>
