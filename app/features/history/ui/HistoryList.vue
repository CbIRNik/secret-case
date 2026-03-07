<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Card, CardContent } from '~/components/ui/card';
import { Cherry, CheckCircle2, Clock, XCircle, Trophy } from 'lucide-vue-next';

defineProps<{
  rows: Array<{
    id: string;
    status: string;
    winningItem: { title: string; priceMinor?: number };
    finalPriceBerries: number;
    oddsN?: number;
    createdAt?: string;
  }>;
}>();

const statusConfig: Record<string, { icon: typeof CheckCircle2; class: string; label: string }> = {
  COMMITTED: { icon: CheckCircle2, class: 'text-success', label: 'Completed' },
  PENDING: { icon: Clock, class: 'text-warning', label: 'Pending' },
  FAILED: { icon: XCircle, class: 'text-destructive', label: 'Failed' },
};

function getStatusConfig(status: string) {
  return statusConfig[status] || statusConfig.COMMITTED;
}

function formatDate(dateString?: string) {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
</script>

<template>
  <section v-if="rows.length" class="space-y-3">
    <Card
      v-for="(row, index) in rows"
      :key="row.id"
      :data-testid="`history-spin-row-${index}`"
      class="surface-panel overflow-hidden transition-shadow hover:shadow-md"
    >
      <CardContent class="p-0">
        <div class="flex items-stretch">
          <!-- Icon Column -->
          <div class="flex w-14 shrink-0 items-center justify-center bg-success/10">
            <Trophy class="size-6 text-success" />
          </div>

          <!-- Content -->
          <div class="flex flex-1 flex-col gap-2 p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <p 
                  :data-testid="`history-spin-row-${index}-winning-item`"
                  class="font-semibold leading-snug"
                >
                  {{ row.winningItem.title }}
                </p>
                <p v-if="row.createdAt" class="mt-0.5 text-xs text-muted-foreground">
                  {{ formatDate(row.createdAt) }}
                </p>
              </div>

              <Badge 
                :data-testid="`history-spin-row-${index}-status`"
                variant="secondary"
                :class="getStatusConfig(row.status).class"
                class="shrink-0 gap-1"
              >
                <component :is="getStatusConfig(row.status).icon" class="size-3" />
                {{ getStatusConfig(row.status).label }}
              </Badge>
            </div>

            <div class="flex flex-wrap items-center gap-3 text-sm">
              <div class="flex items-center gap-1.5">
                <Cherry class="size-4 text-primary" />
                <span :data-testid="`history-spin-row-${index}-price`" class="font-medium tabular-nums">
                  {{ row.finalPriceBerries }}
                </span>
                <span class="text-muted-foreground">berries</span>
              </div>

              <span v-if="row.oddsN" class="text-muted-foreground">
                Odds: 1/{{ row.oddsN }}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  </section>

  <div v-else class="py-12 text-center">
    <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
      <Trophy class="size-8 text-muted-foreground" />
    </div>
    <p class="text-muted-foreground">No spins yet</p>
    <p class="mt-1 text-sm text-muted-foreground">Your spin history will appear here.</p>
  </div>
</template>
