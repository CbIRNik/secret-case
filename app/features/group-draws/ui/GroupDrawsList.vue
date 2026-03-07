<script setup lang="ts">
defineProps<{
  items: Array<{
    id: string;
    title: string;
    status: string;
    minParticipants: number;
    counts: {
      entries: number;
    };
  }>;
  loading?: boolean;
}>();
</script>

<template>
  <div class="space-y-3">
    <p v-if="loading" class="text-sm text-muted-foreground">Loading…</p>
    <p v-else-if="items.length === 0" class="text-sm text-muted-foreground">No draws yet.</p>
    <article
      v-for="item in items"
      :key="item.id"
      class="rounded-lg border p-4"
      :data-testid="`group-draw-row-${item.id}`"
    >
      <NuxtLink :to="`/group-draws/${item.id}`" class="text-base font-semibold hover:underline">
        {{ item.title }}
      </NuxtLink>
      <p class="text-sm text-muted-foreground">
        Status: {{ item.status }} · entries: {{ item.counts.entries }} · min: {{ item.minParticipants }}
      </p>
    </article>
  </div>
</template>
