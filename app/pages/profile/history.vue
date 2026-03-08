<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
import HistoryList from '~~/app/features/history/ui/HistoryList.vue';

const core = useCore();
const historyStore = core.stores.spinHistory();
const router = useRouter();
const { t } = useI18n();
let autoRefreshIntervalId: number | undefined;

const refreshIfIdle = () => {
  if (!historyStore.loading) {
    void historyStore.refresh();
  }
};

const onVisibilityChange = () => {
  if (document.visibilityState === 'visible') {
    refreshIfIdle();
  }
};

definePageMeta({
  middleware: ['auth'],
});

onMounted(() => {
  if (!historyStore.rows.length && !historyStore.loading) {
    void historyStore.refresh();
  }

  autoRefreshIntervalId = window.setInterval(refreshIfIdle, 15_000);
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  if (autoRefreshIntervalId) {
    window.clearInterval(autoRefreshIntervalId);
  }
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="h-8 w-8"
            @click="router.back()"
          >
            <ArrowLeft class="size-4" />
          </Button>
          <div>
            <h1 class="text-lg font-semibold">{{ t('profile.history.title') }}</h1>
            <p class="text-xs text-muted-foreground">{{ t('profile.history.subtitle') }}</p>
          </div>
        </div>

      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div class="mb-4 flex items-center justify-between">
        <Badge variant="secondary" class="tabular-nums">
          {{ t('profile.history.totalSpins', { count: historyStore.total }) }}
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
          {{ historyStore.loading ? t('common.loading') : t('profile.history.loadMore') }}
        </Button>
      </div>
    </div>
  </main>
</template>
