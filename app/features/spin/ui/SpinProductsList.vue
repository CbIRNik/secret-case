<script setup lang="ts">
import { computed } from 'vue'
import { Plus, X, Cherry } from 'lucide-vue-next'
import { Button } from '~/components/ui/button'
import { Badge } from '~/components/ui/badge'
import { Skeleton } from '~/components/ui/skeleton'

const props = defineProps<{
  products: Array<{ id: string; title: string; priceMinor: number }>
  selectedItems?: Array<{ id: string; productId: string }>
  excludedSelectionIds?: string[]
  loading?: boolean
}>()

const emit = defineEmits<{
  remove: [selectionId: string]
  exclude: [selectionId: string]
  include: [selectionId: string]
}>()

const { t } = useI18n()
const { formatRubFromMinor, formatBerriesFromMinor } = usePriceDisplay()

const selectedCount = computed(() => props.selectedItems?.length ?? 0)
const excludedIdSet = computed(() => new Set(props.excludedSelectionIds ?? []))
const productById = computed(() => new Map(props.products.map((product) => [product.id, product])))
const selectedProducts = computed(() => (props.selectedItems ?? [])
  .map((selection) => {
    const product = productById.value.get(selection.productId)
    if (!product) {
      return null
    }
    return {
      selectionId: selection.id,
      product,
    }
  })
  .filter((item): item is { selectionId: string; product: { id: string; title: string; priceMinor: number } } => Boolean(item)))

const isExcluded = (selectionId: string) => excludedIdSet.value.has(selectionId)

function toggleExclusion(selectionId: string) {
  if (isExcluded(selectionId)) {
    emit('include', selectionId)
  } else {
    emit('exclude', selectionId)
  }
}

</script>

<template>
  <div
    data-testid="spin-products-panel"
    class="flex h-full min-h-0 flex-col space-y-5 overflow-hidden rounded-xl bg-muted/20 p-4"
    :class="selectedCount > 0 ? 'border border-border/60' : ''"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h3 class="text-lg font-semibold">{{ t('spin.products.selectedTitle') }}</h3>
        <Badge variant="secondary" class="tabular-nums">
          {{ selectedCount }}
        </Badge>
      </div>
      <Button as-child type="button" size="sm" variant="outline">
        <NuxtLink to="/catalog" data-testid="spin-open-catalog-button">
          <Plus class="mr-1 size-3.5" />
          {{ t('spin.products.openCatalog') }}
        </NuxtLink>
      </Button>
    </div>

    <p class="text-sm text-muted-foreground">
      {{ t('spin.products.selectedHint') }}
    </p>

    <div v-if="props.loading" key="selected-loading" class="selected-products-skeleton grid grid-cols-1 gap-3">
      <Skeleton v-for="n in 4" :key="`selected-${n}`" class="h-24 rounded-lg" />
    </div>
    <template v-else>
      <div
        v-show="selectedProducts.length === 0"
        class="rounded-lg border border-dashed border-border/60 p-4 text-sm text-muted-foreground"
      >
        {{ t('spin.products.selectedEmpty') }}
        <NuxtLink
          to="/catalog"
          data-testid="spin-empty-open-catalog-link"
          class="ml-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {{ t('spin.products.selectedEmptyAction') }}
        </NuxtLink>
      </div>
      <div
        v-show="selectedProducts.length > 0"
        data-testid="selected-products-grid"
        class="selected-products-grid min-h-0 flex-1 overflow-x-hidden overflow-y-scroll pr-1"
      >
        <div class="grid grid-cols-1 gap-3">
          <div
            v-for="(selection, index) in selectedProducts"
            :key="selection.selectionId"
            :data-testid="`selected-product-card-${index}`"
            class="spin-card spin-card-selected"
            :class="{ 'spin-card-excluded': isExcluded(selection.selectionId) }"
          >
            <div class="space-y-1.5">
              <p class="line-clamp-2 text-sm font-medium leading-snug">{{ selection.product.title }}</p>
              <p class="text-xs text-muted-foreground">{{ selection.product.id }}</p>
            </div>
            <div class="mt-3 flex items-center justify-between gap-2">
              <div class="min-w-0 flex items-start gap-1.5">
                <Cherry class="size-3.5 text-primary" />
                <div class="min-w-0">
                  <p class="truncate tabular-nums text-sm font-semibold">{{ formatRubFromMinor(selection.product.priceMinor) }}</p>
                  <p class="truncate text-xs text-muted-foreground">{{ formatBerriesFromMinor(selection.product.priceMinor) }}</p>
                </div>
              </div>
              <div class="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  :variant="isExcluded(selection.selectionId) ? 'default' : 'outline'"
                  class="h-7 gap-1 text-xs"
                  :data-testid="`selected-product-${index}-toggle-exclusion`"
                  :aria-pressed="isExcluded(selection.selectionId)"
                  :aria-label="isExcluded(selection.selectionId) ? t('spin.products.includeAria', { item: selection.product.title }) : t('spin.products.excludeAria', { item: selection.product.title })"
                  @click="toggleExclusion(selection.selectionId)"
                >
                  <X v-if="!isExcluded(selection.selectionId)" class="size-3" />
                  <Plus v-else class="size-3" />
                  {{ isExcluded(selection.selectionId) ? t('spin.products.include') : t('spin.products.exclude') }}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  class="h-7 px-2"
                  :data-testid="`selected-product-${index}-remove`"
                  @click="emit('remove', selection.selectionId)"
                >
                  <X class="size-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.selected-products-grid {
  scrollbar-gutter: stable;
}
</style>
