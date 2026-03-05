<script setup lang="ts">
import { useSessionStore, useSpinHistoryStore } from '~~/core/stores';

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

    <section v-if="historyStore.rows.length" class="space-y-3">
      <article
        v-for="(row, index) in historyStore.rows"
        :key="row.id"
        :data-testid="`history-spin-row-${index}`"
        class="rounded border p-3"
      >
        <p :data-testid="`history-spin-row-${index}-status`">{{ row.status }}</p>
        <p :data-testid="`history-spin-row-${index}-winning-item`">{{ row.winningItem.title }}</p>
        <p :data-testid="`history-spin-row-${index}-price`">{{ row.finalPriceBerries }} berries</p>
      </article>
    </section>

    <p v-else>No spins yet</p>
  </main>
</template>
