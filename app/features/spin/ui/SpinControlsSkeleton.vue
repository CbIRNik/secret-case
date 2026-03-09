<script setup lang="ts">
import { Receipt, Sparkles, Ticket } from "lucide-vue-next";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import SpinTipPanel from "~~/app/features/spin/ui/SpinTipPanel.vue";

defineProps<{
  tipItems?: string[];
}>();

const { t } = useI18n();
</script>

<template>
  <Card
    data-testid="spin-controls-panel-skeleton"
    class="surface-panel-elevated min-h-0 w-full min-w-0 bg-muted/20 lg:flex lg:flex-col"
    aria-hidden="true"
  >
    <CardHeader class="pb-4">
      <div class="flex min-w-0 items-center justify-between gap-3">
        <CardTitle class="flex min-w-0 items-center gap-2">
          <Receipt class="size-5 shrink-0 text-primary" />
          <span class="truncate">{{ t("spin.summary") }}</span>
        </CardTitle>

        <Badge
          variant="secondary"
          class="max-w-40 min-w-[8rem] justify-center gap-1 overflow-hidden"
        >
          <Sparkles class="size-3 shrink-0" />
          <span class="truncate">{{ t("spin.equalOdds") }}</span>
        </Badge>
      </div>
    </CardHeader>

    <CardContent class="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <div
        class="grid min-w-0 gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-stretch"
      >
        <div
          data-testid="spin-case-section-skeleton"
          class="grid min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 p-4"
        >
          <div class="flex min-w-0 items-center justify-between gap-2">
            <p class="truncate text-sm font-semibold">
              {{ t("spin.caseSectionTitle") }}
            </p>
            <Skeleton class="h-6 w-10 rounded-full" />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div class="stat-card min-h-20 justify-between p-2.5">
              <Skeleton class="h-7 w-10" />
              <span class="stat-label truncate text-xs">{{ t("spin.selected") }}</span>
            </div>

            <div class="stat-card min-h-20 justify-between p-2.5">
              <Skeleton class="h-7 w-10" />
              <span class="stat-label truncate text-xs">{{ t("spin.activeItems") }}</span>
            </div>
          </div>

          <div
            class="flex min-h-[10.5rem] items-center justify-center rounded-xl border border-dashed border-border/60 bg-background/70 p-4"
          >
            <div class="flex w-full max-w-48 flex-col items-center gap-3">
              <Skeleton class="h-12 w-12 rounded-full" />
              <Skeleton class="h-4 w-28" />
              <Skeleton class="h-4 w-36" />
            </div>
          </div>
        </div>

        <div
          data-testid="spin-controls-section-skeleton"
          class="grid min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden rounded-xl border border-border/60 bg-muted/20 px-4 pt-4 pb-4"
        >
          <div class="flex min-w-0 items-center justify-between gap-2">
            <p class="truncate text-sm font-semibold">
              {{ t("spin.controlsSectionTitle") }}
            </p>
          </div>

          <div class="flex min-h-0 flex-col gap-3">
            <div class="space-y-2">
              <div class="flex items-center gap-1.5 text-sm">
                <Ticket class="size-3.5" />
                <span>{{ t("spin.code") }}</span>
              </div>
              <div class="flex h-10 items-center rounded-md border border-input/70 bg-background px-3">
                <Skeleton class="h-4 w-28" />
              </div>
            </div>

            <Button type="button" variant="outline" size="lg" class="w-full justify-center" disabled>
              <Ticket class="mr-2 size-4" />
              {{ t("spin.activateCode") }}
            </Button>

            <div class="space-y-2.5 rounded-xl border border-border/60 bg-muted/30 p-3">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="min-w-0 truncate pr-2 text-muted-foreground">
                  {{ t("spin.probability") }}
                </span>
                <Skeleton class="h-4 w-14" />
              </div>

              <Separator />

              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="min-w-0 truncate pr-2 text-muted-foreground">
                  {{ t("spin.commission") }}
                </span>
                <Skeleton class="h-4 w-12" />
              </div>

              <Separator />

              <div class="flex items-center justify-between gap-3">
                <span class="min-w-0 truncate pr-2 font-medium">
                  {{ t("spin.total") }}
                </span>
                <Skeleton class="h-6 w-20" />
              </div>

              <Skeleton class="h-3.5 w-40" />
            </div>
          </div>

          <Button type="button" size="lg" class="mt-auto w-full justify-center gap-2 shadow-lg" disabled>
            <Sparkles class="size-5" />
            {{ t("spin.spinNow") }}
          </Button>
        </div>
      </div>

      <SpinTipPanel :items="tipItems" />
    </CardContent>

    <CardFooter class="pt-0 text-xs text-muted-foreground">
      <p>{{ t("spin.recorded") }}</p>
    </CardFooter>
  </Card>
</template>
