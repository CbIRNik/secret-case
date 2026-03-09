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
const { t, locale } = useI18n();
const { formatBerries } = usePriceDisplay();

const statusConfig: Record<string, { icon: typeof CheckCircle2; class: string; label: string }> = {
  COMMITTED: { icon: CheckCircle2, class: 'text-success', label: 'history.status.completed' },
  PENDING: { icon: Clock, class: 'text-warning', label: 'history.status.pending' },
  FAILED: { icon: XCircle, class: 'text-destructive', label: 'history.status.failed' },
};
const defaultStatusConfig = { icon: CheckCircle2, class: 'text-success', label: 'history.status.completed' } as const;

function getStatusConfig(status: string) {
  return statusConfig[status] ?? defaultStatusConfig;
}

function formatDate(dateString?: string) {
  if (!dateString) return '';
  return new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(dateString));
}

</script>

<template>
  <section v-if="rows.length" class="space-y-3">
    <NuxtLink
      v-for="(row, index) in rows"
      :key="row.id"
      :to="`/profile/history-details/${row.id}`"
      :data-testid="`history-spin-row-${index}`"
      class="block"
    >
      <Card class="surface-panel overflow-hidden transition-shadow hover:shadow-md">
        <CardContent class="p-0">
          <div class="flex items-stretch">
            <!-- Icon Column -->
            <div class="flex w-14 shrink-0 items-center justify-center bg-success/10">
              <Trophy class="size-6 text-success" />
            </div>

            <!-- Content -->
            <div class="flex flex-1 flex-col gap-2 p-4">
              <div class="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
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
                  class="max-w-full shrink-0 gap-1 text-left"
                >
                  <component :is="getStatusConfig(row.status).icon" class="size-3" />
                  {{ t(getStatusConfig(row.status).label) }}
                </Badge>
              </div>

              <div class="flex flex-wrap items-center gap-3 text-sm">
                <div class="flex items-center gap-1.5">
                  <Cherry class="size-4 text-primary" />
                  <span :data-testid="`history-spin-row-${index}-price`" class="font-medium tabular-nums">
                    {{ formatBerries(row.finalPriceBerries, 2, 0) }}
                  </span>
                  <span class="text-muted-foreground">{{ t('history.berries') }}</span>
                </div>

                <span v-if="row.oddsN" class="text-muted-foreground">
                  {{ t('history.odds', { odds: row.oddsN }) }}
                </span>
              </div>

              <div class="pt-1 text-xs text-primary">
                {{ t('history.details.open') }}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </NuxtLink>
  </section>

  <div v-else class="py-12 text-center">
    <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
      <Trophy class="size-8 text-muted-foreground" />
    </div>
    <p class="text-muted-foreground">{{ t('history.empty.title') }}</p>
    <p class="mt-1 text-sm text-muted-foreground">{{ t('history.empty.subtitle') }}</p>
  </div>
</template>
