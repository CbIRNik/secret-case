<script setup lang="ts">
import { useSessionStore, useSpinHistoryStore } from '~~/core/stores';
import HistoryList from '~~/app/features/history/ui/HistoryList.vue';

const sessionStore = useSessionStore();
const historyStore = useSpinHistoryStore();

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();

if (import.meta.client) {
  await historyStore.refresh();
}

onMounted(async () => {
  await historyStore.refresh();
});
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-4">
    <h1 class="text-3xl font-semibold">Spin History</h1>
    <HistoryList :rows="historyStore.rows" />
  </main>
</template>
