<script setup lang="ts">
import { Plus } from "lucide-vue-next";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";

const { t } = useI18n();
</script>

<template>
  <div
    data-testid="spin-products-panel-skeleton"
    class="surface-panel-elevated grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden gap-5 bg-muted/20 p-4"
    aria-hidden="true"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2">
        <h3 class="truncate text-lg font-semibold">{{ t("spin.products.selectedTitle") }}</h3>
        <Skeleton class="h-6 w-10 rounded-full" />
      </div>

      <Button type="button" size="sm" variant="outline" class="shrink-0" disabled>
        <Plus class="mr-1 size-3.5" />
        {{ t("spin.products.openCatalog") }}
      </Button>
    </div>

    <p class="max-w-xl text-sm text-muted-foreground">
      {{ t("spin.products.selectedHint") }}
    </p>

    <div
      data-testid="spin-products-shell-skeleton"
      class="selected-products-shell h-full min-h-0 overflow-hidden rounded-xl border border-border/60 bg-background/60"
    >
      <div class="selected-products-skeleton grid h-full min-h-0 content-start gap-3 overflow-y-auto p-3">
        <div
          v-for="n in 4"
          :key="`selected-skeleton-${n}`"
          class="rounded-xl border border-border/50 bg-background/90 p-3"
        >
          <div class="space-y-1.5">
            <Skeleton class="h-4 w-4/5" />
            <Skeleton class="h-3 w-2/5" />
          </div>

          <div class="mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div class="space-y-1.5">
              <Skeleton class="h-4 w-20" />
              <Skeleton class="h-3 w-24" />
            </div>

            <div class="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center md:justify-end">
              <Skeleton class="h-8 w-full sm:min-w-[8.75rem]" />
              <Skeleton class="h-8 w-10" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.selected-products-skeleton {
  scrollbar-gutter: stable both-edges;
}
</style>
