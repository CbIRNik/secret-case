<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Search, LayoutGrid, List } from "lucide-vue-next";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";

const core = useCore();
const catalogStore = core.stores.catalog();
const spinStore = core.stores.spinComposer();
const { t } = useI18n();
const { pushToast } = useAppToast();
const { formatDualPriceMinor } = usePriceDisplay();
const maxSpinItems = 20;

const selectedCategory = ref("all");
const rawSearchQuery = ref("");
const debouncedSearchQuery = ref("");
const sortBy = ref<"popular" | "price_asc" | "price_desc">("popular");
const viewMode = ref<"grid" | "list">("grid");
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const allItems = computed(() => catalogStore.items);
const searchableItems = computed(() =>
  allItems.value.map((item) => ({
    item,
    normalizedTitle: item.title.toLowerCase(),
    normalizedId: item.id.toLowerCase(),
  })),
);

watch(
  rawSearchQuery,
  (value) => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }
    searchDebounceTimer = setTimeout(() => {
      debouncedSearchQuery.value = value.trim().toLowerCase();
    }, 120);
  },
  { immediate: true },
);

const categories = computed(() => {
  const result = [{ id: "all", name: t("catalog.category.all") }];
  const has = (matcher: RegExp) =>
    searchableItems.value.some(({ normalizedTitle }) =>
      matcher.test(normalizedTitle),
    );

  if (has(/iphone|samsung|xiaomi|mac|laptop|smart|phone|camera|electronic/i)) {
    result.push({ id: "tech", name: t("catalog.category.tech") });
  }
  if (has(/shirt|jeans|jacket|dress|shoes|fashion/i)) {
    result.push({ id: "fashion", name: t("catalog.category.fashion") });
  }
  if (has(/home|kitchen|furniture|decor/i)) {
    result.push({ id: "home", name: t("catalog.category.home") });
  }

  return result;
});

const filteredItems = computed(() => {
  let result = searchableItems.value;

  if (debouncedSearchQuery.value) {
    const query = debouncedSearchQuery.value;
    result = result.filter(
      ({ normalizedTitle, normalizedId }) =>
        normalizedTitle.includes(query) || normalizedId.includes(query),
    );
  }

  if (selectedCategory.value !== "all") {
    const map: Record<string, RegExp> = {
      tech: /iphone|samsung|xiaomi|mac|laptop|smart|phone|camera|electronic/i,
      fashion: /shirt|jeans|jacket|dress|shoes|fashion/i,
      home: /home|kitchen|furniture|decor/i,
    };
    const matcher = map[selectedCategory.value];
    if (matcher) {
      result = result.filter(({ normalizedTitle }) =>
        matcher.test(normalizedTitle),
      );
    }
  }

  const sorted = result.map(({ item }) => item);

  if (sortBy.value === "price_asc") {
    sorted.sort((a, b) => a.priceMinor - b.priceMinor);
  } else if (sortBy.value === "price_desc") {
    sorted.sort((a, b) => b.priceMinor - a.priceMinor);
  }

  return sorted;
});

const selectedCountsByProductId = computed(() =>
  spinStore.selectedIds.reduce<Record<string, number>>((acc, productId) => {
    acc[productId] = (acc[productId] ?? 0) + 1;
    return acc;
  }, {}),
);
const canAddMoreToSpin = computed(() => spinStore.selectedIds.length < maxSpinItems);

async function handleAddToSpin(itemId: string, itemTitle: string) {
  if (!canAddMoreToSpin.value) {
    return;
  }

  const added = await spinStore.addToSpin(itemId);
  if (!added) {
    pushToast({
      title: t("toast.requestFailed"),
      description: t(spinStore.errorKey ?? "spin.errors.generic"),
      variant: "destructive",
    });
    return;
  }

  pushToast({
    title: t("toast.spinItemAdded"),
    description: itemTitle,
  });
}

onMounted(() => {
  if (!catalogStore.items.length && !catalogStore.loading) {
    void catalogStore.refresh();
  }
});

onBeforeUnmount(() => {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
});
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
    <section class="space-y-6">
      <div
        class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 class="text-2xl font-semibold">{{ t("catalog.title") }}</h1>
          <p class="text-sm text-muted-foreground">
            {{ t("catalog.subtitle", { count: filteredItems.length }) }}
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div class="relative w-full flex-1 sm:max-w-md">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            v-model="rawSearchQuery"
            class="pl-9"
            :placeholder="t('catalog.searchPlaceholder')"
          />
        </div>

        <Tabs v-model="selectedCategory" class="w-full sm:w-auto">
          <TabsList
            class="h-auto flex-wrap items-center gap-2 bg-transparent p-0"
          >
            <TabsTrigger
              v-for="category in categories"
              :key="category.id"
              :value="category.id"
              class="inline-flex h-auto flex-none items-center rounded-full border-0 px-3 py-1.5 text-sm font-medium shadow-none transition-colors data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=inactive]:bg-secondary data-[state=inactive]:text-secondary-foreground data-[state=inactive]:hover:bg-secondary/80"
            >
              {{ category.name }}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div
          class="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:flex-nowrap"
        >
          <Select v-model="sortBy">
            <SelectTrigger class="h-9 w-full sm:w-40">
              <SelectValue :placeholder="t('catalog.sort.default')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="popular">{{
                t("catalog.sort.default")
              }}</SelectItem>
              <SelectItem value="price_asc">{{
                t("catalog.sort.priceAsc")
              }}</SelectItem>
              <SelectItem value="price_desc">{{
                t("catalog.sort.priceDesc")
              }}</SelectItem>
            </SelectContent>
          </Select>

          <Tabs v-model="viewMode" class="w-full sm:w-auto">
            <TabsList class="h-9 w-full sm:w-auto">
              <TabsTrigger
                value="grid"
                class="h-9 w-full px-3 sm:w-9 sm:px-0"
                :aria-label="t('catalog.view.grid')"
              >
                <LayoutGrid class="size-4" />
              </TabsTrigger>
              <TabsTrigger
                value="list"
                class="h-9 w-full px-3 sm:w-9 sm:px-0"
                :aria-label="t('catalog.view.list')"
              >
                <List class="size-4" />
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div
        v-if="viewMode === 'grid'"
        class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <Card
          v-for="item in filteredItems"
          :key="item.id"
          class="shop-card group"
        >
          <div
            class="mb-3 flex h-24 items-center justify-center rounded-lg bg-muted/40"
          />
          <CardTitle
            class="line-clamp-2 text-base group-hover:text-primary transition-colors"
            >{{ item.title }}</CardTitle
          >
          <p class="text-xs text-muted-foreground">
            {{ t("catalog.itemId", { id: item.id }) }}
          </p>
          <div class="mt-auto flex items-center justify-between pt-3">
            <span class="font-semibold">{{ formatDualPriceMinor(item.priceMinor) }}</span>
            <Button
              size="sm"
              variant="outline"
              :disabled="!canAddMoreToSpin"
              :data-testid="`catalog-item-${item.id}-add-to-spin`"
              :data-selected="selectedCountsByProductId[item.id] ? 'true' : 'false'"
              @click="handleAddToSpin(item.id, item.title)"
            >
              {{ t("catalog.add") }}
            </Button>
          </div>
        </Card>
      </div>

      <div v-else class="space-y-2">
        <Card
          v-for="item in filteredItems"
          :key="item.id"
          class="surface-panel"
        >
          <CardContent
            class="flex flex-col items-stretch gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="min-w-0 space-y-0.5">
              <p class="break-words font-medium sm:truncate">
                {{ item.title }}
              </p>
              <p class="text-xs text-muted-foreground">
                {{ t("catalog.itemId", { id: item.id }) }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-3 sm:gap-4">
              <span class="font-semibold">{{ formatDualPriceMinor(item.priceMinor) }}</span>
              <Button
                size="sm"
                variant="outline"
                :disabled="!canAddMoreToSpin"
                :data-testid="`catalog-item-${item.id}-add-to-spin`"
                :data-selected="selectedCountsByProductId[item.id] ? 'true' : 'false'"
                @click="handleAddToSpin(item.id, item.title)"
              >
                {{ t("catalog.add") }}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  </main>
</template>
