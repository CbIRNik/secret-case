<script setup lang="ts">
import { Cherry, Plus, X } from "lucide-vue-next";
import { Button } from "~/components/ui/button";

const props = defineProps<{
  excluded: boolean;
  index: number;
  product: {
    id: string;
    priceMinor: number;
    title: string;
  };
  selectionId: string;
}>();

const emit = defineEmits<{
  remove: [selectionId: string];
  toggleExclusion: [selectionId: string];
}>();

const { t } = useI18n();
const { formatRubFromMinor, formatBerriesFromMinor } = usePriceDisplay();
</script>

<template>
  <article
    :data-testid="`selected-product-card-${index}`"
    class="spin-card spin-card-selected flex min-w-0 flex-col gap-3"
    :class="{ 'spin-card-excluded': excluded }"
  >
    <div class="min-w-0 space-y-1.5">
      <p class="line-clamp-2 text-sm font-medium leading-snug">{{ product.title }}</p>
      <p class="truncate text-xs text-muted-foreground">{{ product.id }}</p>
    </div>

    <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
      <div class="min-w-0 flex items-start gap-1.5">
        <Cherry class="mt-0.5 size-3.5 shrink-0 text-primary" />
        <div class="min-w-0">
          <p class="truncate tabular-nums text-sm font-semibold">
            {{ formatRubFromMinor(product.priceMinor) }}
          </p>
          <p class="truncate text-xs text-muted-foreground">
            {{ formatBerriesFromMinor(product.priceMinor) }}
          </p>
        </div>
      </div>

      <div class="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center md:justify-end">
        <Button
          type="button"
          size="sm"
          :variant="excluded ? 'default' : 'outline'"
          class="h-8 w-full justify-center gap-1 text-xs sm:min-w-[8.75rem] sm:w-auto"
          :data-testid="`selected-product-${index}-toggle-exclusion`"
          :aria-pressed="excluded"
          :aria-label="excluded
            ? t('spin.products.includeAria', { item: product.title })
            : t('spin.products.excludeAria', { item: product.title })"
          @click="emit('toggleExclusion', selectionId)"
        >
          <X v-if="!excluded" class="size-3" />
          <Plus v-else class="size-3" />
          {{ excluded ? t("spin.products.include") : t("spin.products.exclude") }}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          class="h-8 justify-center px-2"
          :data-testid="`selected-product-${index}-remove`"
          @click="emit('remove', selectionId)"
        >
          <X class="size-3.5" />
        </Button>
      </div>
    </div>
  </article>
</template>
