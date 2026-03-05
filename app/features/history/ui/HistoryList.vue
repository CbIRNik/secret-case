<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';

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
    <Card
      v-for="(row, index) in rows"
      :key="row.id"
      :data-testid="`history-spin-row-${index}`"
      class="gap-3"
    >
      <CardHeader class="flex flex-row items-center justify-between">
        <CardTitle class="text-base" :data-testid="`history-spin-row-${index}-winning-item`">{{ row.winningItem.title }}</CardTitle>
        <Badge variant="outline" :data-testid="`history-spin-row-${index}-status`">{{ row.status }}</Badge>
      </CardHeader>
      <CardContent class="text-sm">
        <p :data-testid="`history-spin-row-${index}-price`">{{ row.finalPriceBerries }} berries</p>
      </CardContent>
    </Card>
  </section>

  <p v-else>No spins yet</p>
</template>
