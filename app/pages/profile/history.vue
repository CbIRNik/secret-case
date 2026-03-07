<script setup lang="ts">
import { ArrowLeft, RefreshCw } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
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
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/profile">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">Spin History</h1>
            <p class="text-xs text-muted-foreground">All your past spins and results</p>
          </div>
        </div>

        <Button 
          variant="ghost" 
          size="sm" 
          class="gap-2"
          :disabled="historyStore.loading"
          @click="historyStore.refresh"
        >
          <RefreshCw :class="['size-4', historyStore.loading && 'animate-spin']" />
          Refresh
        </Button>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div class="mb-4 flex items-center justify-between">
        <Badge variant="secondary" class="tabular-nums">
          {{ historyStore.total }} total spins
        </Badge>
      </div>

      <HistoryList :rows="historyStore.rows" />

      <div v-if="historyStore.hasMore" class="mt-6 text-center">
        <Button
          data-testid="history-load-more"
          variant="outline"
          :disabled="historyStore.loading"
          @click="historyStore.loadMore"
        >
          {{ historyStore.loading ? 'Loading...' : 'Load More' }}
        </Button>
      </div>
    </div>
  </main>
</template>
