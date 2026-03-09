<script setup lang="ts">
import { computed } from "vue";
import { Plus } from "lucide-vue-next";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import SpinSelectedProductCard from "~~/app/features/spin/ui/SpinSelectedProductCard.vue";

const props = defineProps<{
  products: Array<{ id: string; title: string; priceMinor: number }>;
  selectedItems?: Array<{ id: string; productId: string }>;
  excludedSelectionIds?: string[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  remove: [selectionId: string];
  exclude: [selectionId: string];
  include: [selectionId: string];
}>();

const { t } = useI18n();

const selectedCount = computed(() => props.selectedItems?.length ?? 0);
const excludedIdSet = computed(() => new Set(props.excludedSelectionIds ?? []));
const productById = computed(
  () => new Map(props.products.map((product) => [product.id, product])),
);
const selectedProducts = computed(() =>
  (props.selectedItems ?? [])
    .map((selection) => {
      const product = productById.value.get(selection.productId);
      if (!product) {
        return null;
      }

      return {
        selectionId: selection.id,
        product,
      };
    })
    .filter(
      (
        item,
      ): item is {
        selectionId: string;
        product: { id: string; title: string; priceMinor: number };
      } => Boolean(item),
    ),
);
const isEmptyState = computed(
  () => !props.loading && selectedProducts.value.length === 0,
);

function isExcluded(selectionId: string) {
  return excludedIdSet.value.has(selectionId);
}

function toggleExclusion(selectionId: string) {
  if (isExcluded(selectionId)) {
    emit("include", selectionId);
    return;
  }

  emit("exclude", selectionId);
}
</script>

<template>
  <div
    data-testid="spin-products-panel"
    class="surface-panel-elevated grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-5 overflow-hidden bg-muted/20 p-4"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2">
        <h3 class="truncate text-lg font-semibold">{{ t("spin.products.selectedTitle") }}</h3>
        <Badge variant="secondary" class="tabular-nums">
          {{ selectedCount }}
        </Badge>
      </div>

      <Button as-child type="button" size="sm" variant="outline" class="shrink-0">
        <NuxtLink to="/catalog" data-testid="spin-open-catalog-button">
          <Plus class="mr-1 size-3.5" />
          {{ t("spin.products.openCatalog") }}
        </NuxtLink>
      </Button>
    </div>

    <p class="max-w-xl text-sm text-muted-foreground">
      {{ t("spin.products.selectedHint") }}
    </p>

    <div
      data-testid="selected-products-shell"
      class="selected-products-shell min-h-0 overflow-hidden rounded-xl border border-border/60 bg-background/60"
      :class="isEmptyState ? 'h-auto self-start' : 'h-full'"
    >
      <div
        v-if="loading"
        key="selected-loading"
        class="selected-products-skeleton grid h-full min-h-0 grid-cols-1 content-start gap-3 overflow-y-auto p-3"
      >
        <Skeleton v-for="n in 4" :key="`selected-${n}`" class="h-28 rounded-lg" />
      </div>

      <div
        v-else-if="selectedProducts.length === 0"
        class="flex flex-wrap items-center rounded-lg border border-dashed border-border/60 bg-background/40 p-4 text-sm text-muted-foreground"
      >
        {{ t("spin.products.selectedEmpty") }}
        <NuxtLink
          to="/catalog"
          data-testid="spin-empty-open-catalog-link"
          class="ml-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {{ t("spin.products.selectedEmptyAction") }}
        </NuxtLink>
      </div>

      <div
        v-else
        data-testid="selected-products-grid"
        class="selected-products-grid h-full min-h-0 overflow-x-hidden overflow-y-auto p-3"
      >
        <div class="grid grid-cols-1 gap-3">
          <SpinSelectedProductCard
            v-for="(selection, index) in selectedProducts"
            :key="selection.selectionId"
            :excluded="isExcluded(selection.selectionId)"
            :index="index"
            :product="selection.product"
            :selection-id="selection.selectionId"
            @remove="emit('remove', $event)"
            @toggle-exclusion="toggleExclusion"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.selected-products-skeleton,
.selected-products-grid {
  scrollbar-gutter: stable both-edges;
}
</style>
