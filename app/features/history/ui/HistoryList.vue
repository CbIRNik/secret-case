<script setup lang="ts">
defineProps<{
  rows: Array<{
    id: string;
    status: string;
    winningItem: { title: string };
    finalPriceBerries: number;
  }>;
}>();
</script>

<template>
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
</template>
