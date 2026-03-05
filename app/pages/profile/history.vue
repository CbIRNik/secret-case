<script setup lang="ts">
interface SpinRow {
  id: string;
  status: string;
  winningItem: { title: string };
  finalPriceBerries: number;
}

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

const { data, refresh } = await useFetch<{ items: SpinRow[] }>('/api/v1/me/history/spins');
const rows = computed(() => data.value?.items ?? []);

onMounted(() => {
  refresh();
});
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-4">
    <h1 class="text-3xl font-semibold">Spin History</h1>

    <section v-if="rows.length" class="space-y-3">
      <article
        v-for="(row, index) in rows"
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
