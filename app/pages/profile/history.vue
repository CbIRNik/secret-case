<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import HistoryList from '~~/app/features/history/ui/HistoryList.vue';

const core = useCore();
const historyStore = core.stores.spinHistory();

definePageMeta({
  middleware: ['auth'],
});

onMounted(() => {
  if (!historyStore.rows.length && !historyStore.loading) {
    void historyStore.refresh();
  }
});
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-4">
    <Card>
      <CardHeader>
        <CardTitle>Spin History</CardTitle>
      </CardHeader>
      <CardContent class="space-y-4">
        <p class="text-sm text-muted-foreground">Total spins: {{ historyStore.total }}</p>
        <HistoryList :rows="historyStore.rows" />
        <Button
          v-if="historyStore.hasMore"
          data-testid="history-load-more"
          variant="outline"
          :disabled="historyStore.loading"
          @click="historyStore.loadMore"
        >
          Load more
        </Button>
      </CardContent>
    </Card>
  </main>
</template>
