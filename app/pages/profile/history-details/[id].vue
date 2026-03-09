<script setup lang="ts">
import { ArrowLeft, Cherry, Percent, Ticket, Trophy } from 'lucide-vue-next';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '~/components/ui/pagination';

definePageMeta({
  middleware: ['auth'],
});

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const core = useCore();
const { formatBerries: formatDisplayBerries, formatDualPriceMinor } = usePriceDisplay();
const spinId = computed(() => String(route.params.id ?? ''));

const { data, pending, error, refresh } = await useAsyncData(
  () => `spin-history-${spinId.value}`,
  () => core.api.spins.historyById(spinId.value),
);

const spin = computed(() => data.value?.spin ?? null);
const composition = computed(() => spin.value?.items ?? []);
const currentPage = ref(1);
const pageSize = 10;
const totalPages = computed(() => Math.max(1, Math.ceil(composition.value.length / pageSize)));
const pagedComposition = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return composition.value.slice(start, start + pageSize);
});
const basePriceBerries = computed(() => {
  if (!spin.value) return 0;
  return Math.max(0, spin.value.finalPriceBerries + spin.value.discountBerries - spin.value.commissionBerries);
});
const oddsPercent = computed(() => {
  if (!spin.value?.oddsN) return 0;
  return Math.floor(100 / spin.value.oddsN);
});

function formatDate(dateString?: string | null) {
  if (!dateString) return '—';
  return new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(dateString));
}

function formatBerries(value: number) {
  return `${formatDisplayBerries(value, 2, 0)} ${t('history.berries')}`;
}

watch(composition, () => {
  currentPage.value = 1;
});

watch(totalPages, (value) => {
  if (currentPage.value > value) {
    currentPage.value = value;
  }
});

</script>

<template>
  <main class="min-h-screen pb-12">
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:px-6">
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
          <h1 class="text-lg font-semibold">{{ t('profile.history.details.title') }}</h1>
          <p class="text-xs text-muted-foreground">{{ spinId }}</p>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <Card v-if="pending" class="surface-panel">
        <CardContent class="py-8 text-center text-muted-foreground">
          {{ t('common.loading') }}
        </CardContent>
      </Card>

      <Card v-else-if="error || !spin" class="surface-panel">
        <CardContent class="space-y-3 py-8 text-center">
          <p class="text-sm text-muted-foreground">{{ t('profile.history.details.notFound') }}</p>
          <Button variant="outline" data-testid="history-detail-retry" @click="refresh()">
            {{ t('common.retry') }}
          </Button>
        </CardContent>
      </Card>

      <template v-else>
        <Card class="surface-panel">
          <CardHeader>
            <CardTitle class="flex items-center gap-2">
              <Trophy class="size-5 text-success" />
              <span data-testid="history-detail-winning-title">{{ spin.winningItem.title }}</span>
            </CardTitle>
          </CardHeader>
          <CardContent class="grid gap-3 text-sm sm:grid-cols-2">
            <div class="flex items-center gap-2">
              <Cherry class="size-4 text-primary" />
              <span>{{ t('profile.history.details.finalPrice') }}:</span>
              <span data-testid="history-detail-final-price" class="font-medium tabular-nums">{{ formatBerries(spin.finalPriceBerries) }}</span>
            </div>
            <div class="flex items-center gap-2">
              <Percent class="size-4 text-primary" />
              <span>{{ t('profile.history.details.odds') }}:</span>
              <span data-testid="history-detail-odds" class="font-medium">1/{{ spin.oddsN }} ({{ oddsPercent }}%)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-muted-foreground">{{ t('profile.history.details.basePrice') }}:</span>
              <span data-testid="history-detail-base-price" class="tabular-nums">{{ formatBerries(basePriceBerries) }}</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-muted-foreground">{{ t('profile.history.details.commission') }}:</span>
              <span data-testid="history-detail-commission" class="tabular-nums">{{ formatBerries(spin.commissionBerries) }}</span>
            </div>
            <div>
              <span class="text-muted-foreground">{{ t('profile.history.details.createdAt') }}:</span>
              <span class="ml-1" data-testid="history-detail-created-at">{{ formatDate(spin.createdAt) }}</span>
            </div>
            <div>
              <span class="text-muted-foreground">{{ t('profile.history.details.committedAt') }}:</span>
              <span class="ml-1">{{ formatDate(spin.committedAt) }}</span>
            </div>
          </CardContent>
        </Card>

        <Card class="surface-panel">
          <CardHeader>
            <CardTitle>{{ t('profile.history.details.discountTitle') }}</CardTitle>
          </CardHeader>
          <CardContent class="space-y-2 text-sm">
            <div class="flex items-center gap-2">
              <Ticket class="size-4 text-primary" />
              <span>{{ t('profile.history.details.discountAmount') }}:</span>
              <span data-testid="history-detail-discount" class="tabular-nums">{{ formatBerries(spin.discountBerries) }}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              <Badge v-if="spin.appliedPromoCode" data-testid="history-detail-promo-code" variant="secondary">
                Promo: {{ spin.appliedPromoCode }}
              </Badge>
              <Badge v-if="spin.appliedGiftCode" data-testid="history-detail-gift-code" variant="secondary">
                Gift: {{ spin.appliedGiftCode }}
              </Badge>
              <p v-if="!spin.appliedPromoCode && !spin.appliedGiftCode" class="text-muted-foreground">
                {{ t('profile.history.details.noCode') }}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card class="surface-panel">
          <CardHeader>
            <CardTitle>{{ t('profile.history.details.compositionTitle') }}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul class="space-y-2">
              <li
                v-for="item in pagedComposition"
                :key="item.id"
                class="flex items-center justify-between rounded-md border p-3 text-sm"
                :data-testid="`history-detail-item-${item.orderIndex}`"
              >
                <div class="min-w-0">
                  <p class="truncate font-medium">{{ item.title }}</p>
                  <p class="text-xs text-muted-foreground">#{{ item.productId }}</p>
                </div>
                <div class="ml-3 flex items-center gap-2">
                  <Badge v-if="item.isWinner" variant="default">{{ t('profile.history.details.winner') }}</Badge>
                  <span
                    class="tabular-nums text-muted-foreground"
                    :data-testid="`history-detail-item-price-${item.orderIndex}`"
                  >
                    {{ formatDualPriceMinor(item.priceMinor) }}
                  </span>
                </div>
              </li>
            </ul>

            <Pagination
              v-if="totalPages > 1"
              v-model:page="currentPage"
              :items-per-page="pageSize"
              :total="composition.length"
              :sibling-count="1"
              show-edges
              class="mt-4"
              data-testid="history-detail-pagination"
            >
              <PaginationContent v-slot="{ items }">
                <PaginationPrevious />
                <template v-for="(item, index) in items" :key="index">
                  <PaginationItem
                    v-if="item.type === 'page'"
                    :value="item.value"
                    :is-active="item.value === currentPage"
                  >
                    {{ item.value }}
                  </PaginationItem>
                  <PaginationEllipsis v-else :index="index" />
                </template>
                <PaginationNext />
              </PaginationContent>
            </Pagination>
          </CardContent>
        </Card>
      </template>
    </div>
  </main>
</template>
